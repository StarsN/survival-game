// Emberwild — the game itself: one state, one step. The loop calls step() with
// the player's input; the screenshot stager calls it with a bot's instead.

import {
  TILE, SWING_TIME, REACH, SCORE, RECIPES, RESOURCE_DEFS,
  WORLD_PX_W, WORLD_PX_H,
} from './config.js';
import { createWorld, updateWorld, isNight, resourceNear } from './world.js';
import { createPlayer, createWolf, updatePlayer, updateWolf, createParticles, updateParticles, burst, floatText } from './entities.js';
import { createInventory, addItems, recipeFor, canAfford, tryBuild, eatBest } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export function createGame(seed = 1337) {
  const world = createWorld(seed);
  const spawnX = (world.spawn.x + 0.5) * TILE;
  const spawnY = (world.spawn.y + 0.5) * TILE;
  return {
    seed,
    world,
    player: createPlayer(spawnX, spawnY),
    wolves: [],
    particles: createParticles(),
    inv: createInventory(),
    selected: 'axe', // 'axe' or a recipe key
    screen: SCREEN_TITLE,
    score: 0,
    gathered: 0,
    kills: 0,
    built: 0,
    best: 0,
    toasts: [],
    toastTime: 0,
    elapsed: 0,
    animTime: 0,
    nightSpawned: 0, // how many wolves this night has brought in
    message: '',
    messageTime: 0,
  };
}

export function toast(game, text) {
  game.toasts.push(text);
  if (game.toasts.length > 3) game.toasts.shift();
  game.toastTime = 4;
}

function nightWolfTarget(game) {
  // Two wolves the first night, one more each night after, at most five.
  return Math.min(2 + (game.world.day - 1), 5);
}

function spawnWolves(game) {
  const target = nightWolfTarget(game);
  while (game.nightSpawned < target) {
    const side = game.nightSpawned % 4;
    const m = 60;
    let x;
    let y;
    if (side === 0) { x = m; y = 80 + game.nightSpawned * 130; }
    else if (side === 1) { x = WORLD_PX_W - m; y = 80 + game.nightSpawned * 130; }
    else if (side === 2) { x = 120 + game.nightSpawned * 160; y = m; }
    else { x = 120 + game.nightSpawned * 160; y = WORLD_PX_H - m; }
    game.wolves.push(createWolf(x, y, game.seed + game.nightSpawned * 31));
    game.nightSpawned += 1;
  }
}

/** The axe swing: chop the nearest resource in reach, or strike the nearest wolf. */
function swing(game, angle) {
  const player = game.player;
  if (player.swing > 0) return;
  player.swing = SWING_TIME;
  player.swingAngle = angle;
  const px = player.x + Math.cos(angle) * 46;
  const py = player.y + Math.sin(angle) * 46;

  let wolf = null;
  let wolfD = REACH * REACH;
  for (const w of game.wolves) {
    const d = (w.x - player.x) * (w.x - player.x) + (w.y - player.y) * (w.y - player.y);
    if (d < wolfD) {
      wolfD = d;
      wolf = w;
    }
  }
  if (wolf && wolfD < REACH * REACH) {
    wolf.hp -= 1;
    wolf.hurt = 0.3;
    burst(game.particles, wolf.x, wolf.y, '#c8ccd4', 6, 90);
    if (wolf.hp <= 0) {
      game.wolves.splice(game.wolves.indexOf(wolf), 1);
      addItems(game.inv, { pelt: 1 });
      game.kills += 1;
      game.score += SCORE.perPelt;
      floatText(game.particles, wolf.x, wolf.y - 20, '+1 wolf pelt', '#c8ccd4');
      toast(game, 'Wolf down — pelt taken');
    }
    return 'hit';
  }

  const res = resourceNear(game.world, px, py, REACH);
  if (res) {
    res.hp -= 1;
    burst(game.particles, res.x, res.y - 10, res.kind === 'rock' ? '#9aa3ad' : '#7ec850', 7, 80);
    if (res.hp <= 0) {
      const def = RESOURCE_DEFS[res.kind];
      addItems(game.inv, def.yields);
      game.gathered += 1;
      game.score += SCORE.perGather;
      const label = Object.entries(def.yields).map(([k, v]) => `+${v} ${k}`).join(' ');
      floatText(game.particles, res.x, res.y - 24, label, '#ffe08a');
      if (def.regrow > 0) res.regrow = def.regrow;
    }
    return 'chop';
  }
  return 'miss';
}

/** One fixed step of the living game. Input: { moveX, moveY, swing, swingAngle, build, eat, select }. */
export function step(game, dt, input) {
  if (game.screen !== SCREEN_PLAY) return;
  game.elapsed += dt;
  game.animTime += dt;

  updateWorld(game.world, dt);
  if (game.world.justDawned) {
    game.score += SCORE.perDay;
    toast(game, `Day ${game.world.day} — the wild wakes with you`);
    game.nightSpawned = 0;
  }

  if (isNight(game.world)) spawnWolves(game);
  if (!isNight(game.world) && game.wolves.length > 0) {
    // The pack melts away at dawn.
    game.wolves = game.wolves.filter((w) => w.x > -80 && w.x < WORLD_PX_W + 80 && w.y > -80 && w.y < WORLD_PX_H + 80);
    if (game.world.time > 0.02 && game.world.time < 0.1) game.wolves = [];
  }

  if (input.select) game.selected = input.select;
  if (input.eat) {
    const ate = eatBest(game.inv, game.player);
    if (ate) toast(game, `You ${ate}`);
    else toast(game, 'Nothing to eat — pick berries from a bush');
  }

  updatePlayer(game.player, input, game.world, dt);

  if (input.swing) {
    const result = swing(game, input.swingAngle ?? 0);
    if (result === 'chop' || result === 'hit') game.message = '';
  }
  if (input.build && game.selected !== 'axe') {
    const recipe = recipeFor(game.selected);
    if (recipe && canAfford(game.inv, recipe)) {
      const placed = tryBuild(game.world, game.inv, game.selected, input.build.x, input.build.y);
      if (typeof placed === 'object') {
        game.built += 1;
        game.score += SCORE.perBuild;
        burst(game.particles, placed.x, placed.y, '#ffb347', 10, 70);
        toast(game, `${recipe.name} raised — ${recipe.hint}`);
      } else {
        toast(game, placed);
      }
    } else if (recipe) {
      toast(game, `Not enough for a ${recipe.name.toLowerCase()}`);
    }
  }

  for (const wolf of [...game.wolves]) {
    const event = updateWolf(wolf, game.player, game.world, dt);
    if (event === 'bite') {
      toast(game, 'A gloom wolf bites you!');
      burst(game.particles, game.player.x, game.player.y, '#e5484d', 8, 100);
    }
  }

  updateParticles(game.particles, dt);
  if (game.toastTime > 0) game.toastTime -= dt;

  if (game.player.hp <= 0) {
    game.player.hp = 0;
    game.screen = SCREEN_OVER;
    game.best = Math.max(game.best, game.score);
  }
}

export function startGame(game) {
  game.screen = SCREEN_PLAY;
  game.message = '';
  toast(game, 'Gather wood and stone — night is coming');
}

export function restartGame(game) {
  const fresh = createGame(game.seed);
  fresh.best = game.best;
  return fresh;
}
