// Gems fly to the players in their magnet radius and are collected on contact (see drops.ts for
// how gems drop, merge and rest). Kept apart from drops.ts because collecting reads the build
// (magnet radius, experience gain), and the build itself pulls gems.
import { DROPS, FIRST_RUN } from '../config';
import type { SimEvent } from '../events';
import { dist, dist2, isqrt } from '../math/fixed';
import type { Player, SimState } from '../state';
import { gainXp, magnetOf } from './build';
import { cellOf, launch } from './drops';

/** Resting gems in the cells overlapping the player's magnet circle start flying (wider through a first run's first waves, FIRST_RUN). */
function attractNear(s: SimState, p: Player): void {
  const { cell } = DROPS;
  const magnet = s.config.firstRun && s.wave <= FIRST_RUN.magnetWaves ? Math.max(FIRST_RUN.magnet, magnetOf(p)) : magnetOf(p);
  const m2 = magnet * magnet;
  const x0 = Math.floor((p.x - magnet) / cell);
  const x1 = Math.floor((p.x + magnet) / cell);
  const y0 = Math.floor((p.y - magnet) / cell);
  const y1 = Math.floor((p.y + magnet) / cell);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const g = s.gemCells.get(cellOf(cx, cy));
      if (g && dist2(g.x - p.x, g.y - p.y) < m2) launch(s, g, p);
    }
  }
}

/** Flying gems steer to their nearest player, speeding up; collected on contact. */
export function dropSystem(s: SimState, events: SimEvent[]): void {
  for (const p of s.players) attractNear(s, p);
  const pick2 = DROPS.pickup * DROPS.pickup;
  const best = new Map<number, number>();
  const gems = s.gems;
  let w = 0;
  for (let i = 0; i < gems.length; i++) {
    const g = gems[i];
    g.age++;
    g.px = g.x;
    g.py = g.y;
    if (g.flying) {
      let p = s.players[0];
      let d2 = dist2(p.x - g.x, p.y - g.y);
      for (let k = 1; k < s.players.length; k++) {
        const e = dist2(s.players[k].x - g.x, s.players[k].y - g.y);
        if (e < d2) {
          d2 = e;
          p = s.players[k];
        }
      }
      if (d2 < pick2) {
        gainXp(p, g.value);
        best.set(p.owner, Math.max(best.get(p.owner) ?? 0, g.tier));
        continue;
      }
      // steer the velocity toward the player while the speed builds up, faster the faster it goes
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d = isqrt(d2) || 1;
      const v = dist(g.vx, g.vy);
      const speed = Math.min(DROPS.maxSpeed, v + Math.trunc((v * DROPS.grow) / 1000) + DROPS.accel);
      g.vx += Math.trunc(((Math.trunc((dx * speed) / d) - g.vx) * DROPS.turn) / 1000);
      g.vy += Math.trunc(((Math.trunc((dy * speed) / d) - g.vy) * DROPS.turn) / 1000);
      g.x += g.vx;
      g.y += g.vy;
    }
    // collected gems are dropped by compacting in place, which keeps the order
    gems[w++] = g;
  }
  gems.length = w;
  for (const p of s.players) {
    const tier = best.get(p.owner);
    if (tier !== undefined) events.push({ type: 'pickup', owner: p.owner, tier });
  }
}
