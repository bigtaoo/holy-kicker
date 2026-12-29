import { DROPS } from '../config';
import { dist, dist2 } from '../math/fixed';
import { CLEAR, dryAt } from '../obstacles';
import type { Gem, Player, SimState } from '../state';

// Experience gems. A horde survivor drops a gem per kill, so two rules keep a long run bounded
// without losing experience:
// - one gem per merge cell: a drop on a cell holding a resting gem adds its value to it (the
//   gem looks bigger as its value grows);
// - a cap on resting gems: past it, the oldest resting gem moves to the new drop and adds its
//   value to it. The oldest gems lie where the hero has long left, so the experience follows
//   the fight and fresh kills keep dropping gems in sight.
// Gems within the magnet radius of a player fly to them and are collected on contact (pickup.ts). Resting
// gems are found by looking up the cells around each player, never by scanning them all.
// At every wave's end the gems left on the field all fly to the nearest standing hero
// (sweepGems), so the field never fills with gems a player cannot be bothered to fetch.

export function tierOf(value: number): number {
  let t = 0;
  while (t < DROPS.tiers.length && value >= DROPS.tiers[t]) t++;
  return t;
}

/** The merge cell of a point. Exported for `pickup.ts`; other systems drop gems through `dropGem`. */
export function cellOf(cx: number, cy: number): number {
  // world coordinates stay well inside +-2^15 cells
  return (cx + 32768) * 65536 + cy + 32768;
}

function spawn(s: SimState, x: number, y: number, value: number, cell: number): Gem {
  const g: Gem = { x, y, px: x, py: y, vx: 0, vy: 0, value, tier: tierOf(value), age: 0, flying: false, cell };
  s.gems.push(g);
  return g;
}

export function dropGem(s: SimState, fromX: number, fromY: number, value: number): void {
  // a ghost felled inside a stone, or a flyer over a pond, leaves its gem beside it
  const { x, y } = dryAt(s, fromX, fromY, CLEAR.gem);
  const cell = cellOf(Math.floor(x / DROPS.cell), Math.floor(y / DROPS.cell));
  const here = s.gemCells.get(cell);
  if (here) {
    here.value += value;
    here.tier = tierOf(here.value);
    return;
  }
  if (s.resting >= DROPS.max) {
    // gems keep their drop order, so the first resting one is the oldest
    const i = s.gems.findIndex((g) => !g.flying);
    const old = s.gems[i];
    s.gems.splice(i, 1);
    s.gemCells.delete(old.cell);
    s.resting--;
    value += old.value;
  }
  s.gemCells.set(cell, spawn(s, x, y, value, cell));
  s.resting++;
}

/** Resting gem `g` leaves the field (a hungry ghost eats it, systems/temple.ts). */
export function takeGem(s: SimState, g: Gem): void {
  const i = s.gems.indexOf(g);
  if (i < 0 || g.flying) return;
  s.gems.splice(i, 1);
  s.gemCells.delete(g.cell);
  s.resting--;
}

/** The resting gem nearest to (x, y) within r, or null. */
export function nearestGem(s: SimState, x: number, y: number, r: number): Gem | null {
  let best: Gem | null = null;
  let bestD = r * r;
  for (const g of s.gems) {
    if (g.flying) continue;
    const d = dist2(g.x - x, g.y - y);
    if (d <= bestD) {
      best = g;
      bestD = d;
    }
  }
  return best;
}

/** Sets gem `g` flying to hero `p`. Exported for `pickup.ts` (the import-cycle split); others pull gems. */
export function launch(s: SimState, g: Gem, p: Player): void {
  s.gemCells.delete(g.cell);
  s.resting--;
  g.flying = true;
  g.age = 0;
  const d = dist(g.x - p.x, g.y - p.y) || 1;
  g.vx = Math.trunc(((g.x - p.x) * DROPS.hop) / d);
  g.vy = Math.trunc(((g.y - p.y) * DROPS.hop) / d);
}

/** Resting gems within r of (x, y) fly to the player (Lotus Path). */
export function pullGems(s: SimState, p: Player, x: number, y: number, r: number): void {
  const r2 = r * r;
  for (const g of s.gems) if (!g.flying && dist2(g.x - x, g.y - y) <= r2) launch(s, g, p);
}

/** Every gem on the map flies to the player (a vacuum pickup). */
export function attractAll(s: SimState, p: Player): void {
  for (const g of s.gems) if (!g.flying) launch(s, g, p);
}

/** Every resting gem flies to the standing player nearest to it (a wave's end); none while all are down. */
export function sweepGems(s: SimState): void {
  for (const g of s.gems) {
    if (g.flying) continue;
    let to: Player | null = null;
    let d2 = 0;
    for (const p of s.players) {
      if (p.dead) continue;
      const e = dist2(p.x - g.x, p.y - g.y);
      if (!to || e < d2) {
        to = p;
        d2 = e;
      }
    }
    if (to) launch(s, g, to);
  }
}
