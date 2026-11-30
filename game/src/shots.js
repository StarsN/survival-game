// Emberwild — the screenshot scenes behind ?shot=start|day|build|night. Each one
// plays the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot, so the frame is what a short game really looks
// like and the same seed always gives the same frame.

import { TILE, SWING_TIME } from './config.js';
import { createGame, step, startGame, SCREEN_TITLE, SCREEN_PLAY } from './game.js';
import { nearestResource } from './world.js';
import { tryBuild, recipeFor, canAfford } from './crafting.js';

const STEP = 1 / 60;

/** Steer the wanderer toward (x, y); swing the axe when close enough to hit. */
function botToward(game, tx, ty, swingAt) {
  const p = game.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const input = { moveX: 0, moveY: 0, swing: false, swingAngle: 0, build: null, eat: false, select: null };
  if (d > 24) {
    input.moveX = dx / d;
    input.moveY = dy / d;
  }
  if (swingAt && d < 130) {
    input.swing = true;
    input.swingAngle = Math.atan2(dy, dx);
  }
  return input;
}

function botIdle(game) {
  return { moveX: 0, moveY: 0, swing: false, swingAngle: 0, build: null, eat: false, select: null };
}

/** The shopping list each scene needs before it can build. */
function needs(game, list) {
  return list.find(([key, amount]) => (game.inv[key] ?? 0) < amount) ?? null;
}

/** One autopilot step toward the scene's goal. Returns the input for this step. */
function autopilot(game, goal) {
  const p = game.player;
  // 1. Gather whatever the scene still needs.
  const missing = needs(game, goal.shop);
  if (missing) {
    const [key] = missing;
    const kinds = { wood: ['tree', 'oak'], stone: ['rock'], berry: ['bush'], fiber: ['tuft'], shroom: ['shroom'] }[key];
    const res = nearestResource(game.world, p.x, p.y, kinds);
    if (res) return botToward(game, res.x, res.y, true);
    return botIdle(game);
  }
  // 2. Raise each building on the scene's list, in order.
  for (const [key, dx, dy] of goal.builds) {
    if (!game.world.buildings.some((b) => b.kind === key && Math.abs(b.x - (game.baseX + dx)) < 4 && Math.abs(b.y - (game.baseY + dy)) < 4)) {
      const bx = game.baseX + dx;
      const by = game.baseY + dy;
      const d = Math.hypot(bx - p.x, by - p.y);
      const input = botToward(game, bx, by, false);
      if (d < 60) {
        input.select = key;
        input.build = { x: bx, y: by };
      }
      return input;
    }
  }
  // 3. Stand by the fire and wait for the scene's moment.
  const fire = game.world.buildings.find((b) => b.kind === 'campfire');
  if (fire) return botToward(game, fire.x + 44, fire.y + 30, false);
  return botIdle(game);
}

function runFor(game, seconds, goal) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    step(game, STEP, autopilot(game, goal));
    if (game.screen !== SCREEN_PLAY) break;
  }
}

/** Run until the clock reaches `targetTime` (same day, never past midnight). */
function runUntil(game, goal, targetTime, maxSeconds) {
  const maxSteps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < maxSteps && game.world.time < targetTime; i += 1) {
    step(game, STEP, autopilot(game, goal));
    if (game.screen !== SCREEN_PLAY) break;
  }
}

/**
 * Set `game` to the named scene and return it. Any other name is the title scene.
 * The base camp sits in the spawn clearing; the bot gathers, builds and waits.
 */
export function stageShot(name, seed = 1337) {
  const game = createGame(seed);
  const spawnX = (game.world.spawn.x + 0.5) * TILE;
  const spawnY = (game.world.spawn.y + 0.5) * TILE;
  game.baseX = spawnX;
  game.baseY = spawnY;

  if (name !== 'day' && name !== 'build' && name !== 'night') {
    // Title: dawn light, a fire already lit, the wanderer beside it.
    game.world.time = 0.04;
    game.world.buildings.push({ kind: 'campfire', tx: game.world.spawn.x, ty: game.world.spawn.y, x: spawnX, y: spawnY - TILE, hp: 6 });
    game.world.buildings.push({ kind: 'torch', tx: game.world.spawn.x + 2, ty: game.world.spawn.y, x: spawnX + 2 * TILE, y: spawnY, hp: 6 });
    game.player.x = spawnX + 40;
    game.player.y = spawnY + 30;
    game.player.hunger = 82;
    game.screen = SCREEN_TITLE;
    game.animTime = 6.2;
    return game;
  }

  startGame(game);
  game.toasts = [];
  if (name === 'day') {
    game.world.time = 0.15;
    game.animTime = 0;
    runUntil(game, { shop: [['wood', 8], ['stone', 4], ['berry', 3]], builds: [] }, 0.40, 40);
    game.animTime = 30;
    return game;
  }
  if (name === 'build') {
    game.world.time = 0.30;
    game.animTime = 0;
    runUntil(game, {
      shop: [['wood', 15], ['stone', 3], ['fiber', 1]],
      builds: [
        ['campfire', 0, -TILE],
        ['wall', -TILE, -TILE],
        ['wall', TILE, -TILE],
        ['torch', 2 * TILE, 0],
      ],
    }, 0.58, 70);
    game.animTime = 75;
    return game;
  }
  // Night: gather, raise the fire, then wait in its light while the pack closes in.
  game.world.time = 0.42;
  game.animTime = 0;
  runUntil(game, {
    shop: [['wood', 9], ['stone', 3], ['fiber', 1]],
    builds: [['campfire', 0, -TILE], ['torch', 2 * TILE, 0]],
  }, 0.66, 60);
  // Wait out the dusk and into deep night, standing by the fire.
  runUntil(game, { shop: [], builds: [] }, 0.80, 40);
  game.animTime = 72;
  return game;
}
