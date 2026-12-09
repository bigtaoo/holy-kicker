import type { SimEvent } from '../events';
import { KICK, type Flyer } from '../kick';
import type { MobKind } from '../config';
import type { Player } from '../player';
import type { SimState } from '../state';
import { clamShut } from './bog';
import { damage, targetAt } from './combat';
import { dist2 } from '../math/fixed';

// What every Holy Kick shares (systems/holyKick.ts, systems/kickMoves.ts): a kicked body sent
// flying, a hit tallied on the kicker, and whether a hit felled its mob.

/** A body of `kind` flies from (x, y) at (vx, vy) a tick, `range` far and through `pierce` mobs; `from` is the mob it was. */
export function launch(
  s: SimState,
  events: SimEvent[],
  p: Player,
  kind: MobKind,
  x: number,
  y: number,
  vx: number,
  vy: number,
  from: number,
  range = KICK.range,
  pierce = KICK.pierce,
): Flyer {
  const f: Flyer = { id: s.nextId++, owner: p.owner, kind, x, y, px: x, py: y, vx, vy, travel: range, range, pierce, hit: [from] };
  s.flyers.push(f);
  p.chain++;
  events.push({ type: 'kickChain', owner: p.owner, n: p.chain, x, y });
  return f;
}

/** A hit by the kick (combat.ts damage), its damage tallied on the kicker. */
export function hurt(s: SimState, events: SimEvent[], i: number, p: Player, pct: number, knock: boolean,
  src: { x: number; y: number }): void {
  const before = events.length;
  damage(s, events, i, p, null, pct, knock, src);
  for (let k = before; k < events.length; k++) {
    const e = events[k];
    if (e.type === 'hit' && e.index === i) p.kickDealt += e.value;
  }
}

/** Whether mob i went down among the events pushed since `from`. */
export function felled(events: readonly SimEvent[], from: number, i: number): boolean {
  for (let k = from; k < events.length; k++) {
    const e = events[k];
    if (e.type === 'mobDown' && e.index === i) return true;
  }
  return false;
}

/** p strikes the kick pose (without the relic's own strike) and spends the charge. */
export function kickPose(p: Player, dx: number): void {
  p.charge = 0;
  p.chain = 0;
  if (dx !== 0) p.facing = dx < 0 ? -1 : 1;
  p.action = 'kick';
  p.actionT = 0;
  p.struck = true;
}

/** The nearest mob within KICK.reach on the side p faces, else on either side (never a shut clam, which no blow fells); -1 if none. */
export function kickable(s: SimState, p: Player): number {
  let best = -1;
  let behind = -1;
  let bestD = KICK.reach * KICK.reach;
  let behindD = bestD;
  for (let i = 0; i < s.mobs.length; i++) {
    const t = targetAt(s, i);
    if (!t || clamShut(s.mobs[i])) continue;
    const d = dist2(t.x - p.x, t.y - p.y);
    if ((t.x - p.x) * p.facing >= 0) {
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    } else if (d < behindD) {
      behindD = d;
      behind = i;
    }
  }
  return best >= 0 ? best : behind;
}
