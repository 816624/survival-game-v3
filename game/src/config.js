// Emberfall — Survive the Wilds. Every tuning number and colour in one place.
// The world is a fixed 2400x1600 clearing; the camera shows a 980x720 slice of it
// beside a 300px sidebar, so no rule below depends on the browser window size.

export const WORLD = { width: 2400, height: 1600 };
export const VIEW = { width: 980, height: 720 };
export const SIDEBAR = { width: 300 };
export const LOGICAL = { width: 1280, height: 720 };

// One full day/night cycle, in seconds: dawn -> day -> dusk -> night.
export const CYCLE = 120;
export const PHASES = [
  { name: 'DAWN', start: 0, end: 20 },
  { name: 'DAY', start: 20, end: 70 },
  { name: 'DUSK', start: 70, end: 90 },
  { name: 'NIGHT', start: 90, end: 120 },
];

// Player.
export const PLAYER = {
  radius: 14,
  speed: 175,
  maxHp: 100,
  maxHunger: 100,
  hungerPerSec: 0.32, // 100 hunger lasts about 5 minutes
  starveHpPerSec: 2.5,
  fireHealPerSec: 1.2, // standing in campfire light
  shelterHealPerSec: 3.0, // standing by the shelter
  shelterHungerFactor: 0.5, // hunger drains half as fast near the shelter
  gatherRange: 56,
  swingRange: 72,
  swingArc: 1.9, // radians of the swing in front of the player
  swingCooldownSec: 0.45,
  gatherCooldownSec: 0.35,
  buildRange: 84,
  fireRadius: 170, // wolves will not come closer to a lit campfire than this
  shelterRadius: 180,
};

// Gathering: hits a node can take before it is spent, and what each hit gives.
export const GATHER = {
  tree: { hits: 3, give: { wood: 1 }, regrowSec: 45 },
  rock: { hits: 3, give: { stone: 1 }, regrowSec: 50 },
  bush: { hits: 2, give: { berries: 2 }, regrowSec: 40 },
};

// Building costs.
export const COST = {
  campfire: { wood: 3, stone: 2 },
  shelter: { wood: 5, stone: 3 },
};

// Eating.
export const FOOD = {
  berries: { hunger: 20, hp: 0 },
  meat: { hunger: 34, hp: 6 },
};

// Wolves.
export const WOLF = {
  radius: 16,
  speed: 118,
  fleeSpeed: 210,
  hp: 1, // one solid hit sends a wolf running
  biteRange: 30,
  biteDamage: 8,
  biteCooldownSec: 1.1,
  senseRange: 620, // how far away a wolf notices the player
  meatDrop: 1,
};

// Score: seconds survived + gathering + wolves driven off.
export const SCORE = { perSecond: 1, perGathered: 3, perWolf: 20 };

export const BUILD_SITES = {
  campfire: { x: 1200, y: 780 },
  shelter: { x: 1380, y: 660 },
};
export const SPAWN = { x: 1200, y: 920 };

export const COLORS = {
  grassDay: '#79b657',
  grassDusk: '#6d9e52',
  grassNight: '#3d5c39',
  grassDawn: '#7fae62',
  clearing: '#8cc168',
  clearingNight: '#46663f',
  sidebar: '#22252b',
  sidebarLine: '#3a3e46',
  title: '#f5b942',
  text: '#e8e6df',
  dim: '#a9a49a',
  hp: '#e5484d',
  hunger: '#f5a623',
  barBack: '#2b2622',
  wood: '#b07a3f',
  stone: '#9aa3ad',
  berries: '#e5484d',
  meat: '#e89b4d',
  toastBack: 'rgba(20,18,16,0.85)',
  nightOverlay: 'rgba(8,12,30,0.62)',
};
