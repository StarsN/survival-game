// Emberwild — the living things: Wren the wanderer, the gloom wolves that hunt
// by night, and the sparks and motes that make the world feel alive.

import {
  TILE, PLAYER_SPEED, PLAYER_RADIUS, PLAYER_MAX_HP, PLAYER_MAX_HUNGER,
  HUNGER_DRAIN, STARVE_DPS, WARMTH_HEAL, WARMTH_RADIUS,
  WOLF_SPEED, WOLF_BITE, WOLF_BITE_COOLDOWN, WOLF_MAX_HP, WOLF_LIGHT_MARGIN,
  WORLD_PX_W, WORLD_PX_H,
} from './config.js';
import { walkable, isNight, lightSources } from './world.js';

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    dir: 1, // 1 faces right, -1 faces left
    moving: false,
    walkPhase: 0,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    hunger: PLAYER_MAX_HUNGER,
    maxHunger: PLAYER_MAX_HUNGER,
    swing: 0, // seconds left on the axe swing
    swingAngle: 0,
    hurt: 0, // seconds left on the hurt flash
    warm: false,
  };
}

export function createWolf(x, y, seed = 0) {
  // Seeded from the spawn point so the same world always grows the same pack.
  const h = ((Math.imul(Math.floor(x) + 1, 374761393) ^ Math.imul(Math.floor(y) + 1, 668265263) ^ seed) >>> 0) / 4294967296;
  const h2 = ((Math.imul(Math.floor(x) + 7, 974634211) ^ seed) >>> 0) / 4294967296;
  return {
    x, y,
    hp: WOLF_MAX_HP,
    maxHp: WOLF_MAX_HP,
    state: 'stalk',
    biteCooldown: 0,
    walkPhase: h * 6,
    hurt: 0,
    circleDir: h < 0.5 ? 1 : -1,
    circleAngle: h2 * Math.PI * 2,
  };
}

/** Move the player by the input vector, stopping at water, walls and the edge. */
export function updatePlayer(player, input, world, dt) {
  const mx = input.moveX;
  const my = input.moveY;
  const len = Math.hypot(mx, my);
  player.moving = len > 0.01;
  if (player.moving) {
    const nx = mx / len;
    const ny = my / len;
    player.dir = nx < -0.1 ? -1 : nx > 0.1 ? 1 : player.dir;
    player.walkPhase += dt * 9;
    const step = PLAYER_SPEED * dt;
    if (walkable(world, player.x + nx * step, player.y, PLAYER_RADIUS)) player.x += nx * step;
    if (walkable(world, player.x, player.y + ny * step, PLAYER_RADIUS)) player.y += ny * step;
  }
  if (player.swing > 0) player.swing -= dt;
  if (player.hurt > 0) player.hurt -= dt;

  // Hunger always falls; starvation eats health instead.
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * dt);
  if (player.hunger <= 0) player.hp -= STARVE_DPS * dt;

  // Campfire warmth mends the wanderer and slows the hunger's fall.
  player.warm = false;
  for (const light of lightSources(world)) {
    if (light.r >= 150) {
      const d = Math.hypot(player.x - light.x, player.y - light.y);
      if (d < WARMTH_RADIUS) {
        player.warm = true;
        player.hp = Math.min(player.maxHp, player.hp + WARMTH_HEAL * dt);
        player.hunger = Math.min(player.maxHunger, player.hunger + (HUNGER_DRAIN * 0.5) * dt);
      }
    }
  }
}

/** A wolf circles outside the firelight and lunges when the wanderer steps out. */
export function updateWolf(wolf, player, world, dt) {
  if (wolf.hurt > 0) wolf.hurt -= dt;
  if (wolf.biteCooldown > 0) wolf.biteCooldown -= dt;
  wolf.walkPhase += dt * 8;

  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  // The nearest firelight: wolves pace its edge and never cross it.
  let nearestLight = null;
  let nearestLightD = Infinity;
  for (const light of lightSources(world)) {
    const d = Math.hypot(player.x - light.x, player.y - light.y);
    if (d < nearestLightD) {
      nearestLightD = d;
      nearestLight = light;
    }
  }
  const playerInLight = nearestLight !== null && nearestLightD < nearestLight.r;

  if (!isNight(world)) {
    // Dawn sends the pack running for the treeline.
    wolf.state = 'flee';
    const fx = wolf.x < WORLD_PX_W / 2 ? -1 : 1;
    const fy = wolf.y < WORLD_PX_H / 2 ? -1 : 1;
    wolf.x += fx * WOLF_SPEED * 1.4 * dt;
    wolf.y += fy * WOLF_SPEED * 1.4 * dt;
    return;
  }

  if (playerInLight) {
    // Circle the fire at its edge, waiting for the wanderer to step out.
    const lx = nearestLight.x;
    const ly = nearestLight.y;
    const want = nearestLight.r + WOLF_LIGHT_MARGIN;
    wolf.circleAngle += wolf.circleDir * dt * 0.55;
    const tx = lx + Math.cos(wolf.circleAngle) * want;
    const ty = ly + Math.sin(wolf.circleAngle) * want;
    const tdx = tx - wolf.x;
    const tdy = ty - wolf.y;
    const td = Math.hypot(tdx, tdy) || 1;
    wolf.x += (tdx / td) * WOLF_SPEED * dt;
    wolf.y += (tdy / td) * WOLF_SPEED * dt;
    wolf.state = 'stalk';
    return;
  }

  if (dist > 30) {
    wolf.state = 'stalk';
    wolf.x += nx * WOLF_SPEED * dt;
    wolf.y += ny * WOLF_SPEED * dt;
  } else if (wolf.biteCooldown <= 0) {
    wolf.state = 'attack';
    wolf.biteCooldown = WOLF_BITE_COOLDOWN;
    player.hp -= WOLF_BITE;
    player.hurt = 0.5;
    player.x += nx * 14;
    player.y += ny * 14;
    return 'bite';
  }
  return null;
}

export function createParticles() {
  return [];
}

/** Floating text, wood chips, embers, leaves: all cosmetic, all deterministic. */
export function addParticle(particles, p) {
  particles.push({ x: p.x, y: p.y, vx: p.vx ?? 0, vy: p.vy ?? 0, life: p.life ?? 0.9, maxLife: p.life ?? 0.9, size: p.size ?? 3, color: p.color ?? '#ffffff', text: p.text ?? null, gravity: p.gravity ?? 0 });
}

export function burst(particles, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + 0.4;
    addParticle(particles, {
      x, y,
      vx: Math.cos(a) * speed * (0.5 + (i % 3) * 0.3),
      vy: Math.sin(a) * speed * 0.5 - speed * 0.4,
      life: 0.5 + (i % 4) * 0.12,
      size: 2 + (i % 3),
      color,
      gravity: 160,
    });
  }
}

export function floatText(particles, x, y, text, color) {
  addParticle(particles, { x, y, vx: 0, vy: -34, life: 1.1, size: 13, color, text });
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (particles.length > 220) particles.splice(0, particles.length - 220);
}
