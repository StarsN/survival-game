// Emberwild — tuning constants. One place for every number the game balances on,
// so a balance pass touches this file and nothing else.

export const TILE = 32;
export const WORLD_W = 44;
export const WORLD_H = 30;
export const WORLD_PX_W = WORLD_W * TILE;
export const WORLD_PX_H = WORLD_H * TILE;

export const VIEW_W = 1280;
export const VIEW_H = 800;

// A full day lasts two minutes of real play: long enough to gather and build,
// short enough that night always feels near.
export const DAY_LENGTH = 120;
// Fractions of the day: dawn, day, dusk, night.
export const DAWN_END = 0.08;
export const DUSK_START = 0.55;
export const NIGHT_START = 0.66;
export const NIGHT_END = 0.96;

export const PLAYER_SPEED = 178;
export const PLAYER_RADIUS = 13;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_HUNGER = 100;

// Hunger drains from full to empty in about four minutes of play.
export const HUNGER_DRAIN = PLAYER_MAX_HUNGER / 240;
export const STARVE_DPS = 2.5;
// Standing in campfire warmth mends the wanderer slowly.
export const WARMTH_HEAL = 2.0;
export const WARMTH_RADIUS = 210;

export const SWING_TIME = 0.34;
export const REACH = 104;

export const WOLF_SPEED = 102;
export const WOLF_BITE = 8;
export const WOLF_BITE_COOLDOWN = 1.1;
export const WOLF_MAX_HP = 3;
// Wolves will not step into firelight; they pace its edge instead.
export const WOLF_LIGHT_MARGIN = 26;

export const CAMPFIRE_LIGHT = 200;
export const TORCH_LIGHT = 120;

export const RESOURCE_DEFS = {
  tree: { name: 'Pine', hp: 3, yields: { wood: 2 }, regrow: 0, chop: true },
  oak: { name: 'Oak', hp: 4, yields: { wood: 3 }, regrow: 0, chop: true },
  rock: { name: 'Rock', hp: 3, yields: { stone: 2 }, regrow: 0, chop: true },
  bush: { name: 'Berry bush', hp: 1, yields: { berry: 3 }, regrow: 55, chop: false },
  tuft: { name: 'Grass tuft', hp: 1, yields: { fiber: 2 }, regrow: 28, chop: false },
  shroom: { name: 'Glowcap', hp: 1, yields: { shroom: 1 }, regrow: 40, chop: false },
};

export const RECIPES = [
  { key: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, hint: 'keeps wolves away, mends you' },
  { key: 'wall', name: 'Log wall', cost: { wood: 4 }, hint: 'blocks wolves' },
  { key: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 }, hint: 'a small light' },
];

export const ITEM_DEFS = {
  wood: { name: 'Wood', color: '#b07a3e' },
  stone: { name: 'Stone', color: '#9aa3ad' },
  berry: { name: 'Berries', color: '#e5484d' },
  fiber: { name: 'Fiber', color: '#c9b458' },
  pelt: { name: 'Wolf pelt', color: '#5b6470' },
  shroom: { name: 'Glowcap', color: '#7fd4c1' },
};

export const EAT_VALUES = {
  berry: { hunger: 30, hp: 0 },
  shroom: { hunger: 15, hp: 6 },
};

export const SCORE = {
  perDay: 100,
  perGather: 2,
  perPelt: 25,
  perBuild: 15,
};
