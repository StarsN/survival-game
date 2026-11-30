// Emberwild — the pack and the workbench: what the wanderer carries, what it
// costs to build, and what food is worth.

import { TILE, RECIPES, EAT_VALUES } from './config.js';
import { buildingAt, tileAt, T } from './world.js';

export function createInventory() {
  return { wood: 0, stone: 0, berry: 0, fiber: 0, pelt: 0, shroom: 0 };
}

export function addItems(inv, yields) {
  for (const [key, amount] of Object.entries(yields)) {
    inv[key] = (inv[key] ?? 0) + amount;
  }
}

export function recipeFor(key) {
  return RECIPES.find((r) => r.key === key) ?? null;
}

export function canAfford(inv, recipe) {
  return Object.entries(recipe.cost).every(([key, amount]) => (inv[key] ?? 0) >= amount);
}

export function pay(inv, recipe) {
  for (const [key, amount] of Object.entries(recipe.cost)) inv[key] -= amount;
}

export function missingCost(inv, recipe) {
  return Object.entries(recipe.cost)
    .filter(([key, amount]) => (inv[key] ?? 0) < amount)
    .map(([key, amount]) => `${amount - (inv[key] ?? 0)} ${key}`);
}

/** Eat the best food on hand: berries first, glowcaps second. Returns a label or null. */
export function eatBest(inv, player) {
  if (inv.berry > 0) {
    inv.berry -= 1;
    player.hunger = Math.min(player.maxHunger, player.hunger + EAT_VALUES.berry.hunger);
    return 'ate a berry (+30 food)';
  }
  if (inv.shroom > 0) {
    inv.shroom -= 1;
    player.hunger = Math.min(player.maxHunger, player.hunger + EAT_VALUES.shroom.hunger);
    player.hp = Math.min(player.maxHp, player.hp + EAT_VALUES.shroom.hp);
    return 'ate a glowcap (+15 food, +6 health)';
  }
  return null;
}

/**
 * Try to raise a building at the tile under (px, py). Returns the building, or a
 * string naming why it cannot stand there (the caller shows it as a toast).
 */
export function tryBuild(world, inv, key, px, py) {
  const recipe = recipeFor(key);
  if (!recipe) return 'nothing to build';
  if (!canAfford(inv, recipe)) return `need ${missingCost(inv, recipe).join(', ')}`;
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx < 1 || ty < 1 || tx >= 43 || ty >= 29) return 'too close to the edge';
  if (tileAt(world, px, py) === T.WATER) return 'cannot build on water';
  if (buildingAt(world, tx, ty)) return 'something stands there already';
  const blocking = world.resources.find((r) => r.hp > 0 && r.tx === tx && r.ty === ty);
  if (blocking) return 'clear that spot first';
  pay(inv, recipe);
  const building = { kind: key, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, hp: 6 };
  world.buildings.push(building);
  return building;
}
