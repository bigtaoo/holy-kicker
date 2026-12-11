import type { SimEvent } from '../events';
import { dist } from '../math/fixed';
import { TRIG_ONE } from '../math/trig';
import { GOLEM, NIGHT_HURT } from '../night';
import type { Boss, Player, SimState } from '../state';
import { approach, recover, resting, slowFan, unit, windUp } from './nightBoss';

// The Stone Fiend (night.ts GOLEM), map 5's night boss: it lumbers after the hero and, in turn,
// stamps a crack through the ground at him (a line of circles from its feet through where he
// stands, going off one after another like the judge's verdict, so it runs away from the fiend;
// it stands stuck while the crack runs) or throws a fan of slow rocks. The crack is ordinary
// ground zones (systems/threats.ts), so the warning, the blast and the bot's dodging are theirs.

export function stepGolem(s: SimState, b: Boss, target: Player, events: SimEvent[]): void {
  if (resting(b, GOLEM.recover)) return;
  const n = b.night!;
  if (b.phase === 'walk') {
    b.cooldown--;
    approach(b, target.x, target.y, GOLEM.speed, GOLEM.stopDist);
    if (b.cooldown > 0 || dist(target.x - b.x, target.y - b.y) > GOLEM.range) return;
    const rocks = b.shots++ % 2 === 1;
    windUp(b, rocks ? 'rocks' : 'quake', events);
    if (!rocks) {
      // the crack's way is fixed when it raises its foot: it shows for the whole wind-up
      const u = unit(b.x, b.y, target.x, target.y);
      n.dx = u.dx;
      n.dy = u.dy;
    }
    return;
  }
  if (n.move === 'rocks') {
    if (b.t < GOLEM.rockWindup) return;
    slowFan(s, b.x, b.y, target.x, target.y, GOLEM.rocks, GOLEM.rockStep, GOLEM.rockSpeed);
    events.push({ type: 'night', move: 'rocks', x: b.x, y: b.y });
    recover(b, 0);
    return;
  }
  if (b.t < GOLEM.quakeWindup) return;
  for (let k = 0; k < GOLEM.quakes; k++) crack(s, b, k);
  events.push({ type: 'night', move: 'quake', x: b.x, y: b.y });
  recover(b, GOLEM.stuck);
}

/** Circle `k` of the crack, along the fiend's way, going off `k` staggers after the first. */
function crack(s: SimState, b: Boss, k: number): void {
  const at = crackAt(b, k);
  s.zones.push({ x: at.x, y: at.y, radius: GOLEM.quakeRadius, age: -k * GOLEM.stagger, hurt: NIGHT_HURT.quake });
}

/** Where circle `k` of the crack the fiend is winding up will be (the view marks it during the wind-up). */
export function crackAt(b: Boss, k: number): { x: number; y: number } {
  const along = GOLEM.quakeFirst + k * GOLEM.quakeStep;
  return { x: b.x + Math.trunc((b.night!.dx * along) / TRIG_ONE), y: b.y + Math.trunc((b.night!.dy * along) / TRIG_ONE) };
}
