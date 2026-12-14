import type { SimEvent } from '../events';
import { dist2 } from '../math/fixed';
import { STOMP } from '../monkCards';
import type { SimState } from '../state';
import { creditTo, SRC_MONK } from '../tally';
import { stat } from './build';
import { bossIndex, shoveHit, targetAt } from './combat';

// The fat monk's own card, the Heavy Stomp (docs/monk-personality.md): every STOMP.every
// he stamps, and every target within STOMP.radius (the elite and the boss too) takes the card's
// share of a hit and is shoved out. It runs on a clock, not on a blow (the 2026-12-08 lesson: a fat
// bot is hit too seldom for hurt-triggered effects). Its kills are near him, so they fill his
// Holy Kick (kick.ts killFill); its hits book to the monk row of the run's tally.

export function stompSystem(s: SimState, events: SimEvent[]): void {
  for (const p of s.players) {
    if (p.dead) continue;
    const pct = stat(p, 'stomp');
    if (pct <= 0 || --p.stompIn > 0) continue;
    p.stompIn = STOMP.every;
    events.push({ type: 'cast', kind: 'nova', x: p.x, y: p.y, radius: STOMP.radius });
    const r2 = STOMP.radius * STOMP.radius;
    creditTo(s, SRC_MONK, () => {
      const n = bossIndex(s);
      for (let i = 0; i <= n; i++) {
        const t = targetAt(s, i);
        if (t && dist2(t.x - p.x, t.y - p.y) < r2) shoveHit(s, events, i, p, null, pct, STOMP.push, p.x, p.y);
      }
    });
  }
}
