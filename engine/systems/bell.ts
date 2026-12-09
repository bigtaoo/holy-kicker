import type { HurtFn, SimEvent } from '../events';
import { dist, dist2 } from '../math/fixed';
import { BELL, inToll, NIGHT_HURT } from '../night';
import type { Boss, Player, SimState } from '../state';
import { approach, recover, resting, strikeMobs, windUp } from './nightBoss';

// The Soul-Eating Bell (night.ts BELL): hops after the hero and, in turn, tolls a ring around
// itself (safe right under it or far off) or lifts and drops on where the hero stood, then
// stands stuck in the ground, open to blows.

export function stepBell(s: SimState, b: Boss, target: Player, events: SimEvent[], hurt: HurtFn): void {
  if (resting(b, BELL.recover)) return;
  if (b.phase === 'walk') {
    b.cooldown--;
    if (b.t % BELL.hop < BELL.hopMove) approach(b, target.x, target.y, BELL.speed, BELL.stopDist);
    if (b.cooldown > 0 || dist(target.x - b.x, target.y - b.y) > BELL.range) return;
    const drop = b.shots++ % 2 === 1;
    windUp(b, drop ? 'drop' : 'toll', events);
    b.zoneX = drop ? target.x : b.x;
    b.zoneY = drop ? target.y : b.y;
    return;
  }
  if (b.night!.move === 'toll') {
    if (b.t < BELL.toll) return;
    for (const p of s.players) if (inToll(b.x, b.y, p.x, p.y)) hurt(p.owner, NIGHT_HURT.toll, 'toll', b.x, b.y);
    strikeMobs(s, events, BELL.mobPercent, (m) => inToll(b.x, b.y, m.x, m.y));
    events.push({ type: 'night', move: 'toll', x: b.x, y: b.y });
    recover(b, 0);
    return;
  }
  // the lift: it glides over to the mark, landing on the last tick
  const left = BELL.lift - b.t + 1;
  if (left > 0) {
    b.x += Math.trunc((b.zoneX - b.x) / left);
    b.y += Math.trunc((b.zoneY - b.y) / left);
  }
  if (b.t < BELL.lift) return;
  b.x = b.zoneX;
  b.y = b.zoneY;
  const r2 = BELL.dropRadius * BELL.dropRadius;
  for (const p of s.players) if (dist2(p.x - b.x, p.y - b.y) <= r2) hurt(p.owner, NIGHT_HURT.drop, 'drop', b.x, b.y);
  strikeMobs(s, events, BELL.mobPercent, (m) => dist2(m.x - b.x, m.y - b.y) <= r2);
  events.push({ type: 'bossSlam', x: b.x, y: b.y, radius: BELL.dropRadius });
  events.push({ type: 'night', move: 'drop', x: b.x, y: b.y });
  recover(b, BELL.stuck);
}
