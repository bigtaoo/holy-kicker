import type { HurtFn, SimEvent } from '../events';
import { dist, dist2, toFp } from '../math/fixed';
import { TRIG_ONE } from '../math/trig';
import { NIGHT_HURT, segmentDistance, TURTLE } from '../night';
import type { Boss, Mob, Player, SimState } from '../state';
import { approach, recover, resting, slowFan, strikeMobs, unit, windUp } from './nightBoss';
import { mobStill } from './still';

// The Old Softshell (night.ts TURTLE): crawls after the hero and, in turn, breathes a fan of slow
// bubbles or withdraws into its shell (no hit gets through, bossHurt.ts) and spins along TURTLE.legs
// lanes, each aimed at the hero for a moment first, throwing the horde aside; then it lies
// flipped, open to blows.

/** How far a mob it hits is thrown aside, beyond its radius. */
const THROW = toFp(60);

export function stepTurtle(s: SimState, b: Boss, target: Player, events: SimEvent[], hurt: HurtFn): void {
  if (resting(b, TURTLE.recover)) return;
  const n = b.night!;
  if (b.phase === 'walk') {
    b.cooldown--;
    approach(b, target.x, target.y, TURTLE.speed, TURTLE.stopDist);
    if (b.cooldown > 0 || dist(target.x - b.x, target.y - b.y) > TURTLE.range) return;
    windUp(b, b.shots++ % 2 === 1 ? 'spin' : 'breath', events);
    return;
  }
  if (b.phase === 'windup') {
    if (n.move === 'breath') {
      if (b.t < TURTLE.breathWindup) return;
      slowFan(s, b.x, b.y, target.x, target.y, TURTLE.breath, TURTLE.breathStep, TURTLE.breathSpeed);
      events.push({ type: 'night', move: 'breath', x: b.x, y: b.y });
      recover(b, 0);
      return;
    }
    if (b.t < TURTLE.withdraw) return;
    b.phase = 'act';
    n.legs = TURTLE.legs;
    aim(b, target);
    return;
  }
  // a leg of the spin: aiming, then rolling
  if (b.t <= TURTLE.aim) return;
  if (b.t === TURTLE.aim + 1) events.push({ type: 'night', move: 'spin', x: b.x, y: b.y });
  b.x += Math.trunc((n.dx * TURTLE.spinSpeed) / TRIG_ONE);
  b.y += Math.trunc((n.dy * TURTLE.spinSpeed) / TRIG_ONE);
  const r2 = TURTLE.radius * TURTLE.radius;
  for (const p of s.players) if (dist2(p.x - b.x, p.y - b.y) <= r2) hurt(p.owner, NIGHT_HURT.shell, 'shell', b.x, b.y);
  strikeMobs(s, events, TURTLE.mobPercent, (m) => dist2(m.x - b.x, m.y - b.y) <= r2, (m) => throwAside(b, m));
  if (b.t < TURTLE.aim + TURTLE.roll) return;
  if (--n.legs > 0) aim(b, target);
  else recover(b, TURTLE.flipped);
}

/** A new leg: the lane locks onto the hero; the shell will end it at (zoneX, zoneY). */
function aim(b: Boss, target: Player): void {
  const n = b.night!;
  const u = unit(b.x, b.y, target.x, target.y);
  n.dx = u.dx;
  n.dy = u.dy;
  b.t = 0;
  const reach = TURTLE.spinSpeed * TURTLE.roll;
  b.zoneX = b.x + Math.trunc((u.dx * reach) / TRIG_ONE);
  b.zoneY = b.y + Math.trunc((u.dy * reach) / TRIG_ONE);
}

/** Mob `m` the rolling shell hit goes flying out of its way, to the side it stood on. */
function throwAside(b: Boss, m: Mob): void {
  // a mob that holds its ground (still.ts) is hit but stays put, as the ogre's gale leaves it
  if (mobStill(m)) return;
  const n = b.night!;
  const rx = m.x - b.x;
  const ry = m.y - b.y;
  const along = Math.trunc((rx * n.dx + ry * n.dy) / TRIG_ONE);
  const left = ry * n.dx - rx * n.dy >= 0;
  const out = TURTLE.radius + THROW;
  m.x = b.x + Math.trunc((n.dx * along) / TRIG_ONE) + Math.trunc(((left ? -n.dy : n.dy) * out) / TRIG_ONE);
  m.y = b.y + Math.trunc((n.dy * along) / TRIG_ONE) + Math.trunc(((left ? n.dx : -n.dx) * out) / TRIG_ONE);
}

/** How far (x, y) is from the lane the shell rolls (or is about to roll) along; null when it does not spin. */
export function shellLane(b: Boss, x: number, y: number): number | null {
  if (b.night?.move !== 'spin' || b.phase !== 'act') return null;
  return segmentDistance(b.x, b.y, b.zoneX, b.zoneY, x, y);
}
