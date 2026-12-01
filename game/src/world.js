// World generation and the day/night clock.
// The world is a clearing scattered with trees, rocks and berry bushes, grown from
// one seed. The clock runs a 120-second cycle: dawn, day, dusk, night.

import { WORLD, CYCLE, PHASES, BUILD_SITES, SPAWN, GATHER } from './config.js';
import { makeRng, range, rangeInt, dist, clamp } from './random.js';

export function phaseAt(cycleT) {
  const t = ((cycleT % CYCLE) + CYCLE) % CYCLE;
  for (const p of PHASES) {
    if (t >= p.start && t < p.end) return p;
  }
  return PHASES[1];
}

export function phaseName(cycleT) {
  return phaseAt(cycleT).name;
}

// 0 = full daylight, 1 = deepest night. Dawn and dusk sit in between. Night
// caps at 0.58: dark enough to feel dangerous, light enough that the wolves
// and the world stay readable on screen.
export function darknessAt(cycleT) {
  const t = ((cycleT % CYCLE) + CYCLE) % CYCLE;
  if (t < 20) return 0.45 - (t / 20) * 0.45; // dawn brightens
  if (t < 70) return 0; // day
  if (t < 90) return ((t - 70) / 20) * 0.45; // dusk darkens
  return 0.45 + Math.min(1, (t - 90) / 12) * 0.13; // night, full dark by 102s
}

export function makeWorld(seed) {
  const rng = makeRng(seed);
  const clearings = [];
  for (let i = 0; i < 16; i++) {
    clearings.push({
      x: range(rng, 120, WORLD.width - 120),
      y: range(rng, 120, WORLD.height - 120),
      rx: range(rng, 90, 210),
      ry: range(rng, 60, 130),
    });
  }

  const farFromSites = (x, y, pad) =>
    dist(x, y, BUILD_SITES.campfire.x, BUILD_SITES.campfire.y) > 170 + pad &&
    dist(x, y, BUILD_SITES.shelter.x, BUILD_SITES.shelter.y) > 170 + pad &&
    dist(x, y, SPAWN.x, SPAWN.y) > 130 + pad;

  const place = (count, minGap) => {
    const out = [];
    let guard = 0;
    while (out.length < count && guard < count * 60) {
      guard++;
      const x = range(rng, 70, WORLD.width - 70);
      const y = range(rng, 70, WORLD.height - 70);
      if (!farFromSites(x, y, 0)) continue;
      if (out.some((o) => dist(o.x, o.y, x, y) < minGap)) continue;
      out.push({ x, y });
    }
    return out;
  };

  const trees = place(48, 95).map((p) => ({
    ...p,
    kind: 'tree',
    hits: GATHER.tree.hits,
    maxHits: GATHER.tree.hits,
    regrowIn: 0,
    sway: range(rng, 0, Math.PI * 2),
    size: range(rng, 0.85, 1.25),
  }));
  const rocks = place(30, 110).map((p) => ({
    ...p,
    kind: 'rock',
    hits: GATHER.rock.hits,
    maxHits: GATHER.rock.hits,
    regrowIn: 0,
    size: range(rng, 0.8, 1.3),
    rot: range(rng, 0, Math.PI * 2),
  }));
  const bushes = place(26, 120).map((p) => ({
    ...p,
    kind: 'bush',
    hits: GATHER.bush.hits,
    maxHits: GATHER.bush.hits,
    regrowIn: 0,
    size: range(rng, 0.9, 1.2),
  }));

  const tufts = [];
  for (let i = 0; i < 320; i++) {
    tufts.push({
      x: range(rng, 20, WORLD.width - 20),
      y: range(rng, 20, WORLD.height - 20),
      lean: range(rng, -0.5, 0.5),
      tall: range(rng, 5, 10),
    });
  }
  const flowers = [];
  for (let i = 0; i < 90; i++) {
    flowers.push({
      x: range(rng, 30, WORLD.width - 30),
      y: range(rng, 30, WORLD.height - 30),
      petal: ['#f6d365', '#fda085', '#ffffff'][rangeInt(rng, 0, 2)],
    });
  }

  return {
    seed,
    clearings,
    trees,
    rocks,
    bushes,
    tufts,
    flowers,
    meatDrops: [],
    // Resources regrow on their own timer; spent nodes come back after a while.
    tick(dt) {
      for (const list of [this.trees, this.rocks, this.bushes]) {
        for (const node of list) {
          if (node.hits <= 0 && node.regrowIn > 0) {
            node.regrowIn -= dt;
            if (node.regrowIn <= 0) node.hits = node.maxHits;
          }
        }
      }
    },
  };
}

// The nearest gatherable node of any kind within range of (x, y), or null.
export function nearestNode(world, x, y, maxRange) {
  let best = null;
  let bestD = maxRange;
  for (const list of [world.trees, world.rocks, world.bushes]) {
    for (const node of list) {
      if (node.hits <= 0) continue;
      const d = dist(x, y, node.x, node.y);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
  }
  return best;
}

// Clamp a point inside the world, keeping a margin for the sprite's radius.
export function clampToWorld(x, y, margin) {
  return {
    x: clamp(x, margin, WORLD.width - margin),
    y: clamp(y, margin, WORLD.height - margin),
  };
}
