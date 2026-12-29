import { HURT, YAKSHA } from '../config';
import type { SimEvent } from '../events';
import { dist } from '../math/fixed';
import { waysOf } from '../obstacles';
import type { Elite, SimState } from '../state';
import { nearestPlayer, stepHorde, walkSpeed } from './horde';

// The rock yaksha (foes.ts YAKSHA), chapter 5's elite: it keeps its distance and, with the hero in
// range and its cooldown done, heaves a boulder overhead (aim) and throws it at where he stands:
// a ground zone (systems/threats.ts) that bursts into a ring of shards when it lands, so the
// answer is to leave the circle and then slip between the shards. It then stands empty-handed
// (rest). A stun freezes it in any phase (systems/elite.ts).

export function stepYaksha(s: SimState, e: Elite, events: SimEvent[]): void {
  if (e.cd > 0) e.cd--;
  e.t++;
  const p = nearestPlayer(s.players, e.x, e.y);
  if (e.phase === 'aim') {
    if (e.t < YAKSHA.lift) return;
    s.zones.push({ x: p.x, y: p.y, radius: YAKSHA.radius, age: 0, hurt: HURT.boulder, shards: YAKSHA.shards });
    events.push({ type: 'boulder', x: e.x, y: e.y, tx: p.x, ty: p.y });
    e.phase = 'rest';
    e.t = 0;
  } else if (e.phase === 'rest') {
    if (e.t < YAKSHA.rest) return;
    e.phase = 'walk';
    e.t = 0;
    e.cd = YAKSHA.cooldown;
  } else if (e.cd === 0 && !p.dead && dist(p.x - e.x, p.y - e.y) < YAKSHA.range) {
    e.phase = 'aim';
    e.t = 0;
    e.shots++;
  } else {
    stepHorde([e], s.players, { speed: walkSpeed(s, e, YAKSHA.speed), stopDist: YAKSHA.stopDist, sep: 0, queue: false, way: waysOf(s) });
  }
}
