// The player and the wolves: movement, gathering, swinging, eating, building,
// and the wolf hunt. Rules live here; drawing lives in render.js.

import { PLAYER, WOLF, GATHER, COST, FOOD, SCORE, BUILD_SITES, SPAWN } from './config.js';
import { dist, clamp } from './random.js';
import { nearestNode, clampToWorld } from './world.js';

export function makePlayer() {
  return {
    x: SPAWN.x,
    y: SPAWN.y,
    facing: -Math.PI / 2, // up
    moving: false,
    moveTarget: null, // {x, y} from a mouse click, or null
    hp: PLAYER.maxHp,
    hunger: PLAYER.maxHunger,
    inv: { wood: 0, stone: 0, berries: 0, meat: 0 },
    gathered: 0,
    wolvesDown: 0,
    swingT: 0, // seconds left of the swing animation
    swingCooldown: 0,
    gatherCooldown: 0,
    hurtFlash: 0,
    stepT: 0,
  };
}

export function makeWolf(x, y) {
  return {
    x,
    y,
    hp: WOLF.hp,
    state: 'hunt', // hunt | flee | dead
    biteCooldown: 0,
    fleeT: 0,
    wobble: Math.random() * Math.PI * 2,
    targetX: x,
    targetY: y,
  };
}

// ---- player actions ----

export function tryGather(state) {
  const p = state.player;
  if (p.gatherCooldown > 0) return false;
  const node = nearestNode(state.world, p.x, p.y, PLAYER.gatherRange);
  if (!node) return false;
  p.gatherCooldown = PLAYER.gatherCooldownSec;
  p.swingT = 0.28;
  p.facing = Math.atan2(node.y - p.y, node.x - p.x);
  node.hits -= 1;
  const spec = GATHER[node.kind];
  if (node.hits <= 0) node.regrowIn = spec.regrowSec;
  for (const [item, n] of Object.entries(spec.give)) {
    p.inv[item] += n;
    p.gathered += n;
    state.floaters.push({ x: node.x, y: node.y - 18, text: `+${n} ${item}`, t: 0, life: 1.1 });
  }
  state.particles.push({ x: node.x, y: node.y, kind: node.kind, t: 0, life: 0.5, n: 8 });
  state.sound.chop();
  return true;
}

// Swing at a wolf in range. A hit wolf drops meat and runs for the treeline.
export function trySwing(state) {
  const p = state.player;
  if (p.swingCooldown > 0) return false;
  p.swingCooldown = PLAYER.swingCooldownSec;
  p.swingT = 0.3;
  let hitAny = false;
  for (const wolf of state.wolves) {
    if (wolf.state === 'dead') continue;
    const d = dist(p.x, p.y, wolf.x, wolf.y);
    if (d > PLAYER.swingRange) continue;
    const ang = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    let diff = Math.abs(ang - p.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > PLAYER.swingArc) continue;
    hitAny = true;
    wolf.hp -= 1;
    wolf.state = 'flee';
    wolf.fleeT = 0;
    p.wolvesDown += 1;
    state.world.meatDrops.push({ x: wolf.x, y: wolf.y, t: 0 });
    state.floaters.push({ x: wolf.x, y: wolf.y - 24, text: 'Wolf driven off! +1 meat', t: 0, life: 1.4 });
    state.particles.push({ x: wolf.x, y: wolf.y, kind: 'hit', t: 0, life: 0.4, n: 10 });
    state.sound.wolfHit();
  }
  if (!hitAny) state.sound.swing();
  return hitAny;
}

export function tryEat(state, item) {
  const p = state.player;
  if (p.inv[item] <= 0) {
    state.toast(`No ${item} to eat.`, 1.6);
    return false;
  }
  p.inv[item] -= 1;
  p.hunger = clamp(p.hunger + FOOD[item].hunger, 0, PLAYER.maxHunger);
  p.hp = clamp(p.hp + FOOD[item].hp, 0, PLAYER.maxHp);
  state.toast(item === 'meat' ? 'Ate meat. +34 hunger, +6 health.' : 'Ate berries. +20 hunger.', 1.8);
  state.sound.eat();
  return true;
}

export function tryBuild(state) {
  const p = state.player;
  const near = (site) => dist(p.x, p.y, site.x, site.y) < PLAYER.buildRange;
  if (!state.structures.campfire && near(BUILD_SITES.campfire)) {
    return buildAt(state, 'campfire');
  }
  if (!state.structures.shelter && near(BUILD_SITES.shelter)) {
    return buildAt(state, 'shelter');
  }
  if (state.structures.campfire && state.structures.shelter) {
    state.toast('Everything is built. Survive the night.', 1.8);
  } else {
    state.toast('Stand by a build site and press B.', 1.8);
  }
  return false;
}

function buildAt(state, which) {
  const p = state.player;
  const cost = COST[which];
  const missing = Object.entries(cost)
    .filter(([item, n]) => p.inv[item] < n)
    .map(([item, n]) => `${n - p.inv[item]} more ${item}`);
  if (missing.length > 0) {
    state.toast(`Need ${missing.join(', ')} to build the ${which}.`, 2.2);
    state.sound.deny();
    return false;
  }
  for (const [item, n] of Object.entries(cost)) p.inv[item] -= n;
  state.structures[which] = { ...BUILD_SITES[which], built: true, t: 0 };
  state.particles.push({ x: BUILD_SITES[which].x, y: BUILD_SITES[which].y, kind: 'build', t: 0, life: 0.8, n: 16 });
  state.toast(
    which === 'campfire'
      ? 'Campfire built — its light keeps wolves away.'
      : 'Shelter built — rest near it to mend.',
    3,
  );
  state.sound.build();
  return true;
}

// ---- per-frame updates ----

export function updatePlayer(state, dt, input) {
  const p = state.player;
  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.gatherCooldown = Math.max(0, p.gatherCooldown - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);

  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
    p.moveTarget = null;
    p.facing = Math.atan2(dy, dx);
    p.moving = true;
  } else if (p.moveTarget) {
    const d = dist(p.x, p.y, p.moveTarget.x, p.moveTarget.y);
    if (d < 8) {
      p.moveTarget = null;
      p.moving = false;
    } else {
      dx = (p.moveTarget.x - p.x) / d;
      dy = (p.moveTarget.y - p.y) / d;
      p.facing = Math.atan2(dy, dx);
      p.moving = true;
    }
  } else {
    p.moving = false;
  }
  if (p.moving) {
    const next = clampToWorld(p.x + dx * PLAYER.speed * dt, p.y + dy * PLAYER.speed * dt, PLAYER.radius + 4);
    p.x = next.x;
    p.y = next.y;
    p.stepT += dt;
  }

  // Pick up meat dropped by driven-off wolves.
  for (let i = state.world.meatDrops.length - 1; i >= 0; i--) {
    const drop = state.world.meatDrops[i];
    drop.t += dt;
    if (drop.t > 60) {
      state.world.meatDrops.splice(i, 1);
      continue;
    }
    if (dist(p.x, p.y, drop.x, drop.y) < 34) {
      p.inv.meat += WOLF.meatDrop;
      state.floaters.push({ x: drop.x, y: drop.y - 18, text: '+1 meat', t: 0, life: 1.1 });
      state.sound.pickup();
      state.world.meatDrops.splice(i, 1);
    }
  }

  // Hunger, healing, starving.
  const nearShelter = state.structures.shelter &&
    dist(p.x, p.y, BUILD_SITES.shelter.x, BUILD_SITES.shelter.y) < PLAYER.shelterRadius;
  const nearFire = state.structures.campfire &&
    dist(p.x, p.y, BUILD_SITES.campfire.x, BUILD_SITES.campfire.y) < PLAYER.fireRadius;
  const hungerRate = PLAYER.hungerPerSec * (nearShelter ? PLAYER.shelterHungerFactor : 1);
  p.hunger = clamp(p.hunger - hungerRate * dt, 0, PLAYER.maxHunger);
  if (p.hunger <= 0) {
    p.hp = clamp(p.hp - PLAYER.starveHpPerSec * dt, 0, PLAYER.maxHp);
  } else if (nearShelter) {
    p.hp = clamp(p.hp + PLAYER.shelterHealPerSec * dt, 0, PLAYER.maxHp);
  } else if (nearFire) {
    p.hp = clamp(p.hp + PLAYER.fireHealPerSec * dt, 0, PLAYER.maxHp);
  }
}

export function updateWolves(state, dt) {
  const p = state.player;
  const fire = state.structures.campfire ? BUILD_SITES.campfire : null;
  for (let i = state.wolves.length - 1; i >= 0; i--) {
    const w = state.wolves[i];
    w.biteCooldown = Math.max(0, w.biteCooldown - dt);
    w.wobble += dt * 6;
    if (w.state === 'flee') {
      w.fleeT += dt;
      const away = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(away) * WOLF.fleeSpeed * dt;
      w.y += Math.sin(away) * WOLF.fleeSpeed * dt;
      if (w.fleeT > 4 || w.x < 40 || w.x > 2360 || w.y < 40 || w.y > 1560) {
        state.wolves.splice(i, 1);
      }
      continue;
    }
    // Hunt: chase the player, but never step into campfire light.
    const dPlayer = dist(w.x, w.y, p.x, p.y);
    const dFire = fire ? dist(w.x, w.y, fire.x, fire.y) : Infinity;
    let dirX;
    let dirY;
    if (fire && dFire < PLAYER.fireRadius + 40) {
      // Circle the fire at a safe distance, looking for a gap.
      const away = Math.atan2(w.y - fire.y, w.x - fire.x);
      const tangent = away + Math.PI / 2;
      dirX = Math.cos(tangent) * 0.7 + Math.cos(away) * 0.7;
      dirY = Math.sin(tangent) * 0.7 + Math.sin(away) * 0.7;
    } else if (dPlayer < WOLF.senseRange) {
      dirX = (p.x - w.x) / dPlayer;
      dirY = (p.y - w.y) / dPlayer;
    } else {
      // Wander until the player is close enough to notice.
      dirX = Math.cos(w.wobble * 0.3);
      dirY = Math.sin(w.wobble * 0.3);
    }
    const len = Math.hypot(dirX, dirY) || 1;
    const speed = dPlayer < WOLF.senseRange ? WOLF.speed : WOLF.speed * 0.4;
    w.x += (dirX / len) * speed * dt;
    w.y += (dirY / len) * speed * dt;
    const clamped = clampToWorld(w.x, w.y, WOLF.radius + 4);
    w.x = clamped.x;
    w.y = clamped.y;
    // Bite when close enough, and not while the player is in firelight.
    if (dPlayer < WOLF.biteRange && w.biteCooldown <= 0) {
      if (fire && dist(p.x, p.y, fire.x, fire.y) < PLAYER.fireRadius) {
        // The fire shields the player: the wolf snaps and backs off.
        w.state = 'flee';
        w.fleeT = 0;
      } else {
        w.biteCooldown = WOLF.biteCooldownSec;
        p.hp = clamp(p.hp - WOLF.biteDamage, 0, PLAYER.maxHp);
        p.hurtFlash = 0.35;
        state.sound.hurt();
        state.floaters.push({ x: p.x, y: p.y - 26, text: `-${WOLF.biteDamage} HP`, t: 0, life: 1 });
      }
    }
  }
}

export function scoreOf(state) {
  return Math.floor(state.elapsed) * SCORE.perSecond +
    state.player.gathered * SCORE.perGathered +
    state.player.wolvesDown * SCORE.perWolf;
}
