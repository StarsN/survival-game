// Emberwild — the world: terrain, the things growing in it, the things built in
// it, and the day-night clock that drives them all.

import {
  TILE, WORLD_W, WORLD_H, WORLD_PX_W, WORLD_PX_H,
  DAY_LENGTH, DAWN_END, DUSK_START, NIGHT_START, NIGHT_END,
  CAMPFIRE_LIGHT, TORCH_LIGHT, RESOURCE_DEFS,
} from './config.js';
import { mulberry32, hash2, range, rangeInt, chance } from './random.js';

export const T = { GRASS: 0, DIRT: 1, WATER: 2, SAND: 3 };

const CLEAR_R = 5; // tiles kept clear around the spawn clearing

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  tiles.fill(T.GRASS);

  // A pond in the north-west, ringed with sand.
  const pond = { cx: range(rng, 8, 13), cy: range(rng, 6, 10), rx: range(rng, 4.5, 6), ry: range(rng, 3, 4.2) };
  for (let y = 0; y < WORLD_H; y += 1) {
    for (let x = 0; x < WORLD_W; x += 1) {
      const dx = (x - pond.cx) / pond.rx;
      const dy = (y - pond.cy) / pond.ry;
      const d = dx * dx + dy * dy;
      if (d < 1) tiles[y * WORLD_W + x] = T.WATER;
      else if (d < 1.45) tiles[y * WORLD_W + x] = T.SAND;
    }
  }

  // Dirt clearings: a few wandering blobs of bare earth.
  for (let i = 0; i < 7; i += 1) {
    let x = rangeInt(rng, 3, WORLD_W - 4);
    let y = rangeInt(rng, 3, WORLD_H - 4);
    for (let s = 0; s < 26; s += 1) {
      if (tiles[y * WORLD_W + x] === T.GRASS) tiles[y * WORLD_W + x] = T.DIRT;
      x = Math.max(1, Math.min(WORLD_W - 2, x + rangeInt(rng, -1, 1)));
      y = Math.max(1, Math.min(WORLD_H - 2, y + rangeInt(rng, -1, 1)));
    }
  }

  const world = {
    seed,
    tiles,
    time: 0.03, // just after dawn on day one
    day: 1,
    resources: [],
    buildings: [],
    flowers: [],
    clouds: [],
  };

  const spawn = { x: Math.floor(WORLD_W / 2), y: Math.floor(WORLD_H / 2) + 3 };
  world.spawn = spawn;

  const farFromSpawn = (x, y) => {
    const dx = x - spawn.x;
    const dy = y - spawn.y;
    return dx * dx + dy * dy > CLEAR_R * CLEAR_R;
  };
  const onLand = (x, y) => tiles[y * WORLD_W + x] !== T.WATER;

  const scatter = (kind, count, minGap) => {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 40) {
      tries += 1;
      const x = rangeInt(rng, 1, WORLD_W - 2);
      const y = rangeInt(rng, 1, WORLD_H - 2);
      if (!onLand(x, y) || !farFromSpawn(x, y)) continue;
      if (world.resources.some((r) => Math.abs(r.tx - x) + Math.abs(r.ty - y) < minGap)) continue;
      const def = RESOURCE_DEFS[kind];
      world.resources.push({
        id: world.resources.length,
        kind,
        tx: x,
        ty: y,
        x: (x + 0.5) * TILE,
        y: (y + 0.5) * TILE,
        hp: def.hp,
        maxHp: def.hp,
        regrow: 0,
      });
      placed += 1;
    }
  };

  scatter('tree', 34, 2);
  scatter('oak', 12, 3);
  scatter('rock', 16, 2);
  scatter('bush', 14, 2);
  scatter('tuft', 26, 1);
  scatter('shroom', 8, 2);

  // A few glowcaps cluster near the pond's damp edge.
  for (let i = 0; i < 4; i += 1) {
    const x = Math.round(pond.cx + range(rng, -pond.rx - 1, pond.rx + 1));
    const y = Math.round(pond.cy + range(rng, -pond.ry - 1, pond.ry + 1));
    if (x < 1 || y < 1 || x >= WORLD_W - 1 || y >= WORLD_H - 1 || !onLand(x, y)) continue;
    world.resources.push({
      id: world.resources.length, kind: 'shroom', tx: x, ty: y,
      x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, hp: 1, maxHp: 1, regrow: 0,
    });
  }

  // Wildflowers for colour: deterministic per tile, drawn from the seed hash.
  for (let y = 0; y < WORLD_H; y += 1) {
    for (let x = 0; x < WORLD_W; x += 1) {
      if (tiles[y * WORLD_W + x] === T.GRASS && hash2(x, y, seed) < 0.05) {
        world.flowers.push({ x: (x + hash2(x, y, seed + 7) * 0.8 + 0.1) * TILE, y: (y + hash2(x, y, seed + 13) * 0.8 + 0.1) * TILE, hue: hash2(x, y, seed + 21) });
      }
    }
  }

  // Slow clouds that drift across the sky and throw soft shadows.
  for (let i = 0; i < 6; i += 1) {
    world.clouds.push({ x: range(rng, 0, WORLD_PX_W), y: range(rng, 40, 320), r: range(rng, 90, 190), speed: range(rng, 4, 9) });
  }

  return world;
}

export function tileAt(world, px, py) {
  const x = Math.floor(px / TILE);
  const y = Math.floor(py / TILE);
  if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) return T.WATER;
  return world.tiles[y * WORLD_W + x];
}

export function isNight(world) {
  return world.time >= NIGHT_START && world.time < NIGHT_END;
}

export function isDusk(world) {
  return world.time >= DUSK_START && world.time < NIGHT_START;
}

/** 0 = pitch dark, 1 = full daylight: the light level the renderer shades by. */
export function daylight(world) {
  const t = world.time;
  if (t < DAWN_END) return 0.35 + (0.65 * t) / DAWN_END;
  if (t < DUSK_START) return 1;
  if (t < NIGHT_START) return 1 - (0.85 * (t - DUSK_START)) / (NIGHT_START - DUSK_START);
  if (t < NIGHT_END) return 0.15;
  return 0.15 + (0.85 * (t - NIGHT_END)) / (1 - NIGHT_END);
}

/** Where a body at (px, py) may walk: not water, not through a wall or fire. */
export function walkable(world, px, py, radius) {
  if (px - radius < 0 || py - radius < 0 || px + radius > WORLD_PX_W || py + radius > WORLD_PX_H) return false;
  const corners = [
    [px - radius, py - radius], [px + radius, py - radius],
    [px - radius, py + radius], [px + radius, py + radius],
  ];
  for (const [cx, cy] of corners) {
    if (tileAt(world, cx, cy) === T.WATER) return false;
  }
  for (const b of world.buildings) {
    if (b.kind === 'wall' || b.kind === 'campfire') {
      if (Math.abs(px - b.x) < TILE * 0.55 + radius * 0.5 && Math.abs(py - b.y) < TILE * 0.55 + radius * 0.5) return false;
    }
  }
  return true;
}

/** The nearest living resource of any of `kinds`, or null. */
export function nearestResource(world, x, y, kinds) {
  let best = null;
  let bestD = Infinity;
  for (const r of world.resources) {
    if (r.hp <= 0) continue;
    if (kinds && !kinds.includes(r.kind)) continue;
    const d = (r.x - x) * (r.x - x) + (r.y - y) * (r.y - y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

/** The nearest living resource within `maxDist` of (x, y). */
export function resourceNear(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const r of world.resources) {
    if (r.hp <= 0) continue;
    const d = (r.x - x) * (r.x - x) + (r.y - y) * (r.y - y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

export function buildingAt(world, tx, ty) {
  return world.buildings.find((b) => b.tx === tx && b.ty === ty) ?? null;
}

/** Light sources for the night renderer: campfires, torches, and the moon. */
export function lightSources(world) {
  const out = [];
  for (const b of world.buildings) {
    if (b.kind === 'campfire') out.push({ x: b.x, y: b.y, r: CAMPFIRE_LIGHT });
    if (b.kind === 'torch') out.push({ x: b.x, y: b.y, r: TORCH_LIGHT });
  }
  return out;
}

/** Advance the clock, regrow picked bushes, drift the clouds. */
export function updateWorld(world, dt) {
  const before = world.time;
  world.time += dt / DAY_LENGTH;
  if (world.time >= 1) {
    world.time -= 1;
    world.day += 1;
  }
  // Daybreak is the moment the day counter moves: the caller watches it.
  world.justDawned = before < DAWN_END && world.time >= DAWN_END;
  for (const r of world.resources) {
    if (r.hp <= 0 && r.regrow > 0) {
      r.regrow -= dt;
      if (r.regrow <= 0) {
        r.hp = r.maxHp;
        r.regrow = 0;
      }
    }
  }
  for (const c of world.clouds) {
    c.x += c.speed * dt;
    if (c.x - c.r > WORLD_PX_W) c.x = -c.r;
  }
}
