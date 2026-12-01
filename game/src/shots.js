// Staged screenshot poses: ?shot=day|night|build|dawn with ?seed=7.
// Each pose freezes the clock and arranges a real game state — campfire lit,
// shelter built, wolves out at night — so the screenshot shows the game at its
// best. Nothing here draws anything itself; it only sets state, and render.js
// draws the result, so every shot is a true render of the game code.

import { BUILD_SITES } from './config.js';
import { makeWolf } from './entities.js';

const POSES = {
  day: {
    cycleT: 45, day: 1, hp: 92, hunger: 78, score: 45, gathered: 6, wolvesDown: 0,
    inv: { wood: 4, stone: 2, berries: 3, meat: 0 },
    campfire: true, shelter: false,
    player: { x: 1130, y: 900 },
    wolves: [],
    toast: '+1 wood',
    floater: { x: 1130, y: 830, text: '+1 wood' },
  },
  night: {
    cycleT: 105, day: 2, hp: 72, hunger: 54, score: 180, gathered: 14, wolvesDown: 1,
    inv: { wood: 6, stone: 4, berries: 1, meat: 2 },
    campfire: true, shelter: false,
    player: { x: 1150, y: 880 },
    wolves: [
      { x: 1420, y: 1010, state: 'hunt' },
      { x: 880, y: 690, state: 'hunt' },
      { x: 1500, y: 640, state: 'hunt' },
    ],
    toast: 'Night falls — wolves approach.',
    floater: null,
  },
  build: {
    cycleT: 40, day: 2, hp: 88, hunger: 66, score: 320, gathered: 22, wolvesDown: 2,
    inv: { wood: 8, stone: 5, berries: 4, meat: 2 },
    campfire: true, shelter: true,
    player: { x: 1240, y: 860 },
    wolves: [{ x: 900, y: 1080, state: 'hunt' }],
    toast: 'Shelter built — rest near it to mend.',
    floater: null,
  },
  dawn: {
    cycleT: 8, day: 3, hp: 88, hunger: 70, score: 470, gathered: 31, wolvesDown: 3,
    inv: { wood: 9, stone: 6, berries: 5, meat: 4 },
    campfire: true, shelter: true,
    player: { x: 1150, y: 900 },
    wolves: [{ x: 1560, y: 1120, state: 'flee' }],
    toast: 'Day 3 — the wilds provide again.',
    floater: null,
  },
};

export function applyShot(state, name) {
  const pose = POSES[name];
  if (!pose) return false;
  state.shot = true;
  state.mode = 'playing';
  state.cycleT = pose.cycleT;
  state.day = pose.day;
  state.elapsed = (pose.day - 1) * 120 + (pose.cycleT % 120);
  const p = state.player;
  p.hp = pose.hp;
  p.hunger = pose.hunger;
  p.gathered = pose.gathered;
  p.wolvesDown = pose.wolvesDown;
  p.inv = { ...pose.inv };
  p.x = pose.player.x;
  p.y = pose.player.y;
  p.facing = -Math.PI / 2;
  state.structures.campfire = pose.campfire ? { ...BUILD_SITES.campfire, built: true, t: 0 } : null;
  state.structures.shelter = pose.shelter ? { ...BUILD_SITES.shelter, built: true, t: 0 } : null;
  state.wolves = pose.wolves.map((w) => {
    const wolf = makeWolf(w.x, w.y);
    wolf.state = w.state;
    return wolf;
  });
  state.score = pose.score;
  state.best = pose.score;
  state.toasts = [{ text: pose.toast, t: 0, life: 999 }];
  if (pose.floater) {
    state.floaters = [{ x: pose.floater.x, y: pose.floater.y, text: pose.floater.text, t: 0, life: 999 }];
  }
  return true;
}
