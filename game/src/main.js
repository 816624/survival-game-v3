// Emberfall — Survive the Wilds. Game loop and rules.
// A 2D top-down survival game: gather by day, build a campfire and a shelter,
// keep the hunger bar up, and drive the wolves off when night falls.

import { LOGICAL, CYCLE, PLAYER, WOLF, BUILD_SITES, SPAWN } from './config.js';
import { makeWorld, phaseName } from './world.js';
import { makePlayer, makeWolf, updatePlayer, updateWolves, tryGather, trySwing, tryEat, tryBuild, scoreOf } from './entities.js';
import { makeInput } from './input.js';
import { makeSound } from './sound.js';
import { render } from './render.js';
import { applyShot } from './shots.js';
import { dist } from './random.js';

const BEST_KEY = 'emberfall-best';
const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = LOGICAL.width;
canvas.height = LOGICAL.height;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const input = makeInput(canvas);
const sound = makeSound();

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private mode or blocked storage: the game still plays.
  }
}

function newState() {
  const state = {
    mode: 'title',
    paused: false,
    shot: false,
    world: makeWorld(seed),
    player: makePlayer(),
    wolves: [],
    structures: { campfire: null, shelter: null },
    cycleT: 8, // start at dawn
    day: 1,
    elapsed: 0,
    score: 0,
    best: loadBest(),
    toasts: [],
    floaters: [],
    particles: [],
    nightSpawned: false,
    lastPhase: 'DAWN',
    sound,
    toast(text, life) {
      this.toasts.push({ text, t: 0, life: life || 2.5 });
      if (this.toasts.length > 3) this.toasts.shift();
    },
  };
  return state;
}

let state = newState();

// Read-only hook for automated play-testing (Playwright): window.__emberfall.state
// exposes the live game state. It changes nothing about the game itself.
Object.defineProperty(window, '__emberfall', { value: { get state() { return state; } } });

// A staged screenshot pose skips the title screen and freezes the clock.
if (shotName) {
  if (applyShot(state, shotName)) {
    state.best = state.score;
  } else {
    state.mode = 'playing';
  }
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function spawnNightWolves() {
  const count = 2 + Math.min(state.day, 3);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.8;
    const r = 700 + Math.random() * 200;
    let x = state.player.x + Math.cos(angle) * r;
    let y = state.player.y + Math.sin(angle) * r;
    x = Math.max(60, Math.min(2340, x));
    y = Math.max(60, Math.min(1540, y));
    state.wolves.push(makeWolf(x, y));
  }
  state.toast('Night falls — wolves approach.', 3.5);
  sound.night();
  announce('Night falls. Wolves approach.');
}

function update(dt) {
  if (state.mode !== 'playing') return;

  // Keys pressed since the last frame. Pause / mute / restart work even while
  // paused; everything else waits until the game resumes.
  const pressed = input.consumePressed();
  for (const code of pressed) {
    if (code === 'KeyP') {
      state.paused = !state.paused;
      announce(state.paused ? 'Paused.' : 'Resumed.');
      continue;
    }
    if (code === 'KeyM') {
      const muted = sound.toggleMute();
      state.toast(muted ? 'Sound off.' : 'Sound on.', 1.4);
      continue;
    }
    if (code === 'KeyR') {
      restart();
      return;
    }
  }
  if (state.paused) return;

  if (state.shot) {
    // Frozen pose: only the flame flicker and particle fade move.
    for (const pt of state.particles) pt.t += dt;
    state.particles = state.particles.filter((pt) => pt.t < pt.life);
    return;
  }

  state.elapsed += dt;
  state.cycleT = (state.cycleT + dt) % CYCLE;
  const phase = phaseName(state.cycleT);
  state.day = Math.floor(state.elapsed / CYCLE) + 1;

  // Phase changes: wolves at nightfall, dawn chime, fleeing at sunrise.
  if (phase !== state.lastPhase) {
    if (phase === 'NIGHT' && !state.nightSpawned) {
      state.nightSpawned = true;
      spawnNightWolves();
    }
    if (phase === 'DAWN') {
      state.nightSpawned = false;
      for (const w of state.wolves) w.state = 'flee';
      state.toast(`Day ${state.day} — the wilds provide again.`, 3);
      sound.dawn();
      announce(`Day ${state.day}.`);
    }
    state.lastPhase = phase;
  }

  // Action keys (Space / E / Q / B) from the same pressed set.
  for (const code of pressed) {
    if (code === 'Space') {
      sound.unlock();
      const nodeNear = state.world.trees.concat(state.world.rocks, state.world.bushes)
        .some((n) => n.hits > 0 && dist(state.player.x, state.player.y, n.x, n.y) < PLAYER.gatherRange);
      const wolfNear = state.wolves.some((w) => w.state !== 'dead' &&
        dist(state.player.x, state.player.y, w.x, w.y) < PLAYER.swingRange);
      if (wolfNear) trySwing(state);
      else if (nodeNear) tryGather(state);
      else trySwing(state);
    }
    if (code === 'KeyE') tryEat(state, 'berries');
    if (code === 'KeyQ') tryEat(state, 'meat');
    if (code === 'KeyB') tryBuild(state);
  }

  // Mouse click: gather a node under the cursor, or walk there.
  if (input.click) {
    sound.unlock();
    const { x, y } = input.click;
    input.click = null;
    if (x > 980) return; // clicks on the sidebar do nothing
    const camX = Math.max(0, Math.min(2400 - 980, state.player.x - 490));
    const camY = Math.max(0, Math.min(1600 - 720, state.player.y - 360));
    const wx = x + camX;
    const wy = y + camY;
    const node = state.world.trees.concat(state.world.rocks, state.world.bushes)
      .find((n) => n.hits > 0 && dist(wx, wy, n.x, n.y) < 44);
    if (node && dist(state.player.x, state.player.y, node.x, node.y) < PLAYER.gatherRange) {
      tryGather(state);
    } else if (!node) {
      state.player.moveTarget = { x: wx, y: wy };
    }
  }

  state.world.tick(dt);
  updatePlayer(state, dt, input);
  updateWolves(state, dt);

  state.score = scoreOf(state);
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < f.life);
  for (const pt of state.particles) pt.t += dt;
  state.particles = state.particles.filter((pt) => pt.t < pt.life);
  for (const t of state.toasts) t.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < t.life);

  if (state.player.hp <= 0) {
    state.mode = 'over';
    if (state.score > state.best) {
      state.best = state.score;
      saveBest(state.best);
    }
    announce(`Game over. Score ${state.score}.`);
  }
}

function restart() {
  const keepBest = state.best;
  state = newState();
  state.best = keepBest;
  state.mode = 'playing';
  state.toast('A new day in the wilds. Gather wood and stone.', 3);
}

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - (frame.last ?? nowMs)) / 1000);
  frame.last = nowMs;
  // Title-screen keys.
  const pressed = input.consumePressed();
  if (state.mode === 'title') {
    if (pressed.has('Enter') || pressed.has('Space')) {
      sound.unlock();
      sound.click();
      state.mode = 'playing';
      state.toast('Gather wood and stone — build a campfire before dark.', 3.5);
      announce('The game has started.');
    }
  } else if (state.mode === 'over') {
    if (pressed.has('KeyR') || pressed.has('Enter')) restart();
  } else if (state.mode === 'playing' && !state.shot) {
    // Put unconsumed presses back for update() to handle.
    for (const code of pressed) input.pressed.add(code);
    update(dt);
  }
  render(state, ctx, nowMs);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
