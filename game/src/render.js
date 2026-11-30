// Emberwild — the eye: every pixel the player sees. Tile ground, hand-drawn
// trees and wolves, campfire light punched out of the night, and the HUD that
// tells the whole survival story at a glance.

import {
  TILE, WORLD_W, WORLD_H, WORLD_PX_W, WORLD_PX_H,
  VIEW_W, VIEW_H, PLAYER_RADIUS, RECIPES, ITEM_DEFS,
  CAMPFIRE_LIGHT,
} from './config.js';
import { T, tileAt, daylight, isNight, lightSources } from './world.js';
import { hash2 } from './random.js';
import { SCREEN_TITLE, SCREEN_OVER } from './game.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W;
lightCanvas.height = VIEW_H;
const lightCtx = lightCanvas.getContext('2d');

function shade(base, v) {
  // A deterministic per-tile tint: v in 0..1 shifts the colour darker or lighter.
  const f = 0.92 + v * 0.16;
  return `rgb(${Math.round(base[0] * f)}, ${Math.round(base[1] * f)}, ${Math.round(base[2] * f)})`;
}

const GROUND = {
  [T.GRASS]: [111, 174, 78],
  [T.DIRT]: [138, 107, 72],
  [T.SAND]: [217, 194, 122],
  [T.WATER]: [63, 127, 184],
};

function drawGround(ctx, world, cam) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const t = world.tiles[y * WORLD_W + x];
      const v = hash2(x, y, world.seed);
      ctx.fillStyle = shade(GROUND[t], v);
      ctx.fillRect(x * TILE - cam.x, y * TILE - cam.y, TILE + 1, TILE + 1);
      if (t === T.GRASS && v > 0.86) {
        // A darker grass blade tuft, for texture.
        ctx.fillStyle = 'rgba(40, 90, 30, 0.35)';
        ctx.fillRect(x * TILE - cam.x + 8, y * TILE - cam.y + 12, 3, 9);
        ctx.fillRect(x * TILE - cam.x + 18, y * TILE - cam.y + 16, 3, 8);
      }
      if (t === T.WATER) {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x * TILE - cam.x + 6, y * TILE - cam.y + 10 + v * 10);
        ctx.lineTo(x * TILE - cam.x + 22, y * TILE - cam.y + 10 + v * 10);
        ctx.stroke();
      }
    }
  }
  // Wildflowers.
  for (const f of world.flowers) {
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    if (sx < -10 || sy < -10 || sx > VIEW_W + 10 || sy > VIEW_H + 10) continue;
    ctx.fillStyle = ['#ff8fb0', '#ffd166', '#f4f1de'][Math.floor(f.hue * 3)];
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, r, cam, anim) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  const sway = Math.sin(anim * 0.9 + r.id) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(sx + 4, sy + 12, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(sx - 3, sy - 2, 6, 16);
  if (r.kind === 'tree') {
    ctx.fillStyle = '#2e6b34';
    for (let i = 0; i < 3; i += 1) {
      const w = 26 - i * 7;
      const y = sy - 6 - i * 13;
      ctx.beginPath();
      ctx.moveTo(sx - w / 2 + sway * (i * 0.4), y + 12);
      ctx.lineTo(sx + sway * (i * 0.4), y - 10);
      ctx.lineTo(sx + w / 2 + sway * (i * 0.4), y + 12);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#3f7d3a';
    ctx.beginPath();
    ctx.arc(sx + sway, sy - 16, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57a047';
    ctx.beginPath();
    ctx.arc(sx - 6 + sway, sy - 22, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx + 8 + sway, sy - 22, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  if (r.hp < r.maxHp) drawHpPips(ctx, sx, sy - 40, r.hp, r.maxHp);
}

function drawRock(ctx, r, cam) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(sx + 3, sy + 9, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d97a3';
  ctx.beginPath();
  ctx.moveTo(sx - 14, sy + 8);
  ctx.lineTo(sx - 10, sy - 10);
  ctx.lineTo(sx + 2, sy - 14);
  ctx.lineTo(sx + 14, sy - 4);
  ctx.lineTo(sx + 12, sy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#aab4bf';
  ctx.beginPath();
  ctx.moveTo(sx - 8, sy - 8);
  ctx.lineTo(sx + 2, sy - 12);
  ctx.lineTo(sx + 8, sy - 4);
  ctx.lineTo(sx - 2, sy - 1);
  ctx.closePath();
  ctx.fill();
  if (r.hp < r.maxHp) drawHpPips(ctx, sx, sy - 26, r.hp, r.maxHp);
}

function drawBush(ctx, r, cam, anim) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  ctx.fillStyle = '#2f6b2e';
  ctx.beginPath();
  ctx.arc(sx - 8, sy + 2, 10, 0, Math.PI * 2);
  ctx.arc(sx + 8, sy + 2, 10, 0, Math.PI * 2);
  ctx.arc(sx, sy - 6, 11, 0, Math.PI * 2);
  ctx.fill();
  const bob = Math.sin(anim * 2 + r.id) * 0.6;
  ctx.fillStyle = '#e5484d';
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.arc(sx - 10 + i * 5, sy - 4 + ((i * 7) % 9) + bob, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTuft(ctx, r, cam) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  ctx.strokeStyle = '#c9b458';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(sx + i * 4, sy + 8);
    ctx.lineTo(sx + i * 5, sy - 6 - Math.abs(i));
    ctx.stroke();
  }
}

function drawShroom(ctx, r, cam, anim) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  const glow = 0.55 + Math.sin(anim * 2.2 + r.id) * 0.3;
  ctx.fillStyle = `rgba(127, 212, 193, ${0.25 * glow})`;
  ctx.beginPath();
  ctx.arc(sx, sy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8e0c8';
  ctx.fillRect(sx - 2, sy - 2, 4, 8);
  ctx.fillStyle = '#7fd4c1';
  ctx.beginPath();
  ctx.arc(sx, sy - 3, 7, Math.PI, 0);
  ctx.fill();
}

function drawHpPips(ctx, x, y, hp, maxHp) {
  for (let i = 0; i < maxHp; i += 1) {
    ctx.fillStyle = i < hp ? '#ffe08a' : 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - (maxHp * 7) / 2 + i * 7, y, 5, 5);
  }
}

function drawCampfire(ctx, b, cam, anim) {
  const sx = b.x - cam.x;
  const sy = b.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 10, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7d7f88';
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 15, sy + Math.sin(a) * 8 + 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy + 4);
  ctx.lineTo(sx + 10, sy - 2);
  ctx.moveTo(sx + 10, sy + 4);
  ctx.lineTo(sx - 10, sy - 2);
  ctx.stroke();
  const f1 = Math.sin(anim * 9) * 3 + Math.sin(anim * 23) * 1.5;
  const f2 = Math.cos(anim * 13) * 2.5;
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(sx - 8, sy + 2);
  ctx.quadraticCurveTo(sx - 6 + f1, sy - 18, sx + f2, sy - 26 - Math.abs(f1));
  ctx.quadraticCurveTo(sx + 6 + f1, sy - 16, sx + 8, sy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(sx - 4, sy + 2);
  ctx.quadraticCurveTo(sx - 2, sy - 10, sx, sy - 15);
  ctx.quadraticCurveTo(sx + 3, sy - 9, sx + 4, sy + 2);
  ctx.closePath();
  ctx.fill();
}

function drawTorch(ctx, b, cam, anim) {
  const sx = b.x - cam.x;
  const sy = b.y - cam.y;
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx, sy + 10);
  ctx.lineTo(sx, sy - 8);
  ctx.stroke();
  const f = Math.sin(anim * 11 + b.tx) * 2;
  ctx.fillStyle = '#ff9a2a';
  ctx.beginPath();
  ctx.moveTo(sx - 5, sy - 6);
  ctx.quadraticCurveTo(sx + f, sy - 20, sx + 5, sy - 6);
  ctx.closePath();
  ctx.fill();
}

function drawWall(ctx, b, cam) {
  const sx = b.x - cam.x;
  const sy = b.y - cam.y;
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(sx - 15, sy - 10, 30, 8);
  ctx.fillRect(sx - 15, sy - 1, 30, 8);
  ctx.fillStyle = '#a97a45';
  ctx.fillRect(sx - 15, sy - 10, 30, 3);
  ctx.fillRect(sx - 15, sy - 1, 30, 3);
  ctx.fillStyle = '#5d4126';
  ctx.fillRect(sx - 2, sy - 10, 3, 17);
}

function drawWolf(ctx, w, cam) {
  const sx = w.x - cam.x;
  const sy = w.y - cam.y;
  const bob = w.state === 'stalk' ? Math.sin(w.walkPhase) * 1.5 : 0;
  const facing = w.x < (w.px ?? w.x) ? -1 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 8, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = w.hurt > 0 ? '#8a8f9c' : '#3a3f4a';
  ctx.beginPath();
  ctx.ellipse(sx, sy + bob, 17, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, tail.
  ctx.beginPath();
  ctx.arc(sx + facing * 15, sy - 4 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + facing * 12, sy - 10 + bob);
  ctx.lineTo(sx + facing * 10, sy - 17 + bob);
  ctx.lineTo(sx + facing * 17, sy - 11 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx - 16, sy - 2 + bob);
  ctx.quadraticCurveTo(sx - 26, sy - 8 + bob, sx - 24, sy - 14 + bob);
  ctx.stroke();
  // Legs.
  ctx.strokeStyle = '#2e323c';
  ctx.lineWidth = 3;
  for (const lx of [-9, -3, 5, 11]) {
    ctx.beginPath();
    ctx.moveTo(sx + lx, sy + 4);
    ctx.lineTo(sx + lx + Math.sin(w.walkPhase + lx) * 3, sy + 11);
    ctx.stroke();
  }
  // Glowing eyes: the threat reads even in the dark.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(sx + facing * 18, sy - 6 + bob, 1.8, 0, Math.PI * 2);
  ctx.arc(sx + facing * 18, sy - 1 + bob, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (w.hp < w.maxHp) drawHpPips(ctx, sx, sy - 26, w.hp, w.maxHp);
}

function drawPlayer(ctx, player, cam) {
  const sx = player.x - cam.x;
  const sy = player.y - cam.y;
  const bob = player.moving ? Math.sin(player.walkPhase) * 2 : Math.sin(player.walkPhase * 0.2) * 0.5;
  const blink = player.hurt > 0 && Math.floor(player.hurt * 12) % 2 === 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = blink ? '#e8d8b0' : '#7a5c2e';
  ctx.beginPath();
  ctx.moveTo(sx - 11, sy + 11);
  ctx.quadraticCurveTo(sx - 13, sy - 6 + bob, sx, sy - 10 + bob);
  ctx.quadraticCurveTo(sx + 13, sy - 6 + bob, sx + 11, sy + 11);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = blink ? '#e8d8b0' : '#8a6a35';
  ctx.beginPath();
  ctx.arc(sx, sy - 8 + bob, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.arc(sx + player.dir * 2, sy - 7 + bob, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.arc(sx + player.dir * 4, sy - 8 + bob, 1.3, 0, Math.PI * 2);
  ctx.fill();
  // Satchel and axe.
  ctx.fillStyle = '#5d4126';
  ctx.fillRect(sx - player.dir * 12, sy - 2 + bob, 5, 7);
  if (player.swing > 0) {
    const a = player.swingAngle;
    const sw = 1 - player.swing / 0.34;
    const ang = a - 1.1 + sw * 2.2;
    const hx = sx + Math.cos(ang) * 24;
    const hy = sy - 2 + Math.sin(ang) * 24;
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + player.dir * 6, sy + bob);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + player.dir * 8, sy + 2 + bob);
    ctx.lineTo(sx + player.dir * 15, sy - 8 + bob);
    ctx.stroke();
  }
}

function drawParticles(ctx, particles, cam) {
  for (const p of particles) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    const alpha = Math.max(0, p.life / p.maxLife);
    if (p.text) {
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 13px Georgia, serif';
      ctx.fillStyle = p.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 3;
      ctx.strokeText(p.text, sx, sy);
      ctx.fillText(p.text, sx, sy);
      ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(sx - p.size / 2, sy - p.size / 2, p.size, p.size);
      ctx.globalAlpha = 1;
    }
  }
}

function drawLighting(ctx, game, cam) {
  const dark = 1 - daylight(game.world);
  if (dark <= 0.02) return;
  lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.fillStyle = `rgba(6, 8, 28, ${0.82 * dark})`;
  lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.globalCompositeOperation = 'destination-out';
  const holes = [...lightSources(game.world)];
  // The wanderer always carries a little sight.
  holes.push({ x: game.player.x, y: game.player.y, r: 130 });
  for (const h of holes) {
    const sx = h.x - cam.x;
    const sy = h.y - cam.y;
    const g = lightCtx.createRadialGradient(sx, sy, 8, sx, sy, h.r);
    g.addColorStop(0, 'rgba(0,0,0,0.98)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(sx, sy, h.r, 0, Math.PI * 2);
    lightCtx.fill();
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Warm fire glow on top of the dark.
  for (const h of lightSources(game.world)) {
    const sx = h.x - cam.x;
    const sy = h.y - cam.y;
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, h.r * 0.9);
    g.addColorStop(0, 'rgba(255, 170, 60, 0.20)');
    g.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, h.r * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSky(ctx, game) {
  const t = game.world.time;
  // Sun and moon arc across the top of the screen as the day turns.
  const arc = (t / 1) * Math.PI;
  const cx = VIEW_W / 2 + Math.cos(Math.PI - arc) * (VIEW_W * 0.42);
  const cy = 66 - Math.sin(arc) * 44;
  if (t < 0.66) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#e8ecf4';
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b9c2d4';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 3, 3, 0, Math.PI * 2);
    ctx.arc(cx + 4, cy + 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (isNight(game.world)) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 40; i += 1) {
      const sx = hash2(i, 3, game.seed) * VIEW_W;
      const sy = hash2(i, 9, game.seed) * 130 + 8;
      ctx.globalAlpha = 0.3 + hash2(i, 5, game.seed) * 0.6;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Drifting cloud shadows.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (const c of game.world.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x - 0, c.y, c.r, c.r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#20242c';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawHud(ctx, game, cam) {
  const p = game.player;
  ctx.textBaseline = 'alphabetic';
  // Top-left: health and hunger.
  ctx.textAlign = 'left';
  bar(ctx, 16, 16, 220, 18, p.hp / p.maxHp, '#e5484d', `HP ${Math.ceil(p.hp)}`);
  bar(ctx, 16, 40, 220, 18, p.hunger / p.maxHunger, '#f2a541', `Food ${Math.ceil(p.hunger)}`);
  if (p.warm) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('Warm by the fire', 16, 74);
  }

  // Top-center: day and the turning sky.
  const dayText = `Day ${game.world.day}`;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(VIEW_W / 2 - 90, 12, 180, 52);
  ctx.fillStyle = '#fff';
  ctx.fillText(dayText, VIEW_W / 2, 32);
  const t = game.world.time;
  const label = t < 0.08 ? 'Dawn' : t < 0.55 ? 'Day' : t < 0.66 ? 'Dusk' : t < 0.96 ? 'Night' : 'Dawn';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#ffe08a';
  ctx.fillText(isNight(game.world) ? 'Night - wolves hunt' : `${label}`, VIEW_W / 2, 52);

  // Top-right: score.
  ctx.textAlign = 'right';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`Score ${game.score}`, VIEW_W - 16, 30);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#ffe08a';
  ctx.fillText(`${game.gathered} gathered · ${game.kills} wolves · ${game.built} built`, VIEW_W - 16, 50);

  // Bottom: hotbar + inventory.
  const slots = [
    { key: 'axe', name: 'Axe', cost: '' },
    ...RECIPES.map((r) => ({ key: r.key, name: r.name, cost: Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ') })),
  ];
  const slotW = 150;
  const totalW = slots.length * slotW + (slots.length - 1) * 8;
  let sx = (VIEW_W - totalW) / 2;
  const sy = VIEW_H - 66;
  ctx.font = 'bold 13px system-ui, sans-serif';
  for (let i = 0; i < slots.length; i += 1) {
    const s = slots[i];
    const selected = game.selected === s.key;
    ctx.fillStyle = selected ? 'rgba(255, 224, 138, 0.92)' : 'rgba(0,0,0,0.55)';
    ctx.fillRect(sx, sy, slotW, 52);
    ctx.fillStyle = selected ? '#20242c' : '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1} · ${s.name}`, sx + 10, sy + 18);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#5d4126' : '#c8ccd4';
    ctx.fillText(s.cost || 'chop · fight', sx + 10, sy + 38);
    ctx.font = 'bold 13px system-ui, sans-serif';
    sx += slotW + 8;
  }
  // Inventory chips, above the hotbar.
  const items = Object.entries(game.inv).filter(([, v]) => v > 0);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  let ix = 16;
  const iy = VIEW_H - 66;
  for (const [key, amount] of items) {
    const label = `${ITEM_DEFS[key].name} ${amount}`;
    const w = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(ix, iy, w, 26);
    ctx.fillStyle = ITEM_DEFS[key].color;
    ctx.beginPath();
    ctx.arc(ix + 11, iy + 13, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(label, ix + 20, iy + 17);
    ix += w + 6;
  }

  // Toasts, bottom-left above the inventory.
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  game.toasts.slice(-3).forEach((toast, i) => {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    const w = ctx.measureText(toast).width + 16;
    ctx.fillRect(16, VIEW_H - 116 - i * 24, w, 20);
    ctx.fillStyle = '#ffe08a';
    ctx.fillText(toast, 24, VIEW_H - 102 - i * 24);
  });

  // Build ghost: where the selected building would stand.
  if (game.selected !== 'axe' && game.mouse) {
    const wx = game.mouse.x + cam.x;
    const wy = game.mouse.y + cam.y;
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    ctx.strokeStyle = 'rgba(255, 224, 138, 0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx * TILE - cam.x + 2, ty * TILE - cam.y + 2, TILE - 4, TILE - 4);
  }
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8, 12, 24, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBERWILD', VIEW_W / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Gather by day. Build before dark. Survive the night.', VIEW_W / 2, 292);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffe08a';
  const lines = [
    'WASD / arrows — walk      Mouse — chop, mine, pick, fight',
    '1 Axe · 2 Campfire · 3 Log wall · 4 Torch      E — eat berries',
    'Wolves hunt at night and will not cross firelight.',
    'A campfire warms you and slowly mends your wounds.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 350 + i * 28));
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('Press Enter to play', VIEW_W / 2, 500);
  if (game.best > 0) {
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#c8ccd4';
    ctx.fillText(`Best score: ${game.best}`, VIEW_W / 2, 534);
  }
}

function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(10, 4, 8, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e5484d';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText('The wild claims another', VIEW_W / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(`You survived ${game.world.day} day${game.world.day === 1 ? '' : 's'} — score ${game.score}`, VIEW_W / 2, 348);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffe08a';
  ctx.fillText(`${game.gathered} gathered · ${game.kills} wolves driven off · ${game.built} built`, VIEW_W / 2, 384);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to wander again', VIEW_W / 2, 440);
}

/** Draw one whole frame: world, creatures, light, HUD, and any screen over it. */
export function draw(ctx, game, mouse) {
  const world = game.world;
  const cam = {
    x: Math.max(0, Math.min(WORLD_PX_W - VIEW_W, game.player.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_PX_H - VIEW_H, game.player.y - VIEW_H / 2)),
  };
  game.mouse = mouse ?? null;

  drawGround(ctx, world, cam);
  for (const r of world.resources) {
    if (r.hp <= 0) continue;
    const sx = r.x - cam.x;
    const sy = r.y - cam.y;
    if (sx < -60 || sy < -60 || sx > VIEW_W + 60 || sy > VIEW_H + 60) continue;
    if (r.kind === 'tree' || r.kind === 'oak') drawTree(ctx, r, cam, game.animTime);
    else if (r.kind === 'rock') drawRock(ctx, r, cam);
    else if (r.kind === 'bush') drawBush(ctx, r, cam, game.animTime);
    else if (r.kind === 'tuft') drawTuft(ctx, r, cam);
    else if (r.kind === 'shroom') drawShroom(ctx, r, cam, game.animTime);
  }
  for (const b of world.buildings) {
    if (b.kind === 'campfire') drawCampfire(ctx, b, cam, game.animTime);
    else if (b.kind === 'torch') drawTorch(ctx, b, cam, game.animTime);
    else if (b.kind === 'wall') drawWall(ctx, b, cam);
  }
  // Wolves behind the player, the player on top: depth reads at a glance.
  const sorted = [...game.wolves].sort((a, b) => a.y - b.y);
  for (const w of sorted) {
    w.px = game.player.x;
    drawWolf(ctx, w, cam);
  }
  drawPlayer(ctx, game.player, cam);
  drawParticles(ctx, game.particles, cam);
  drawSky(ctx, game);
  drawLighting(ctx, game, cam);
  if (game.screen === SCREEN_TITLE) drawTitle(ctx, game);
  else if (game.screen === SCREEN_OVER) drawGameOver(ctx, game);
  if (game.screen !== SCREEN_TITLE) drawHud(ctx, game, cam);
}
