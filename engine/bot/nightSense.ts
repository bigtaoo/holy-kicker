import { BELL, inGale, inToll, OGRE, TURTLE } from '../night';
import { dist, toFp } from '../math/fixed';
import { TRIG_ONE } from '../math/trig';
import type { Boss, SimState } from '../state';
import { sheltered } from '../systems/ogre';
import { shellLane } from '../systems/turtle';

// What the balance bot reads off a night boss (night.ts) while it winds up or strikes: the
// bell's toll ring (safe right under it or far out) and drop circle, the softshell's lane while
// it spins, the snow ogre's marked pillars and its gale band (safe in the lee of a pillar). The
// puppeteer's bullets and puppets count as bullets and mobs; his leash holds the bot anyway.

/** Keep this much further than its reach. */
const MARGIN = toFp(90);
/** The weight of a marked zone (bot.ts danger). */
const MARKED = 40;

/** How bad standing at (x, y) is for night boss `b`'s attack alone. */
export function nightDanger(s: SimState, b: Boss, x: number, y: number): number {
  const n = b.night!;
  let sum = 0;
  const add = (bx: number, by: number, reach: number) => {
    const d = dist(bx - x, by - y);
    if (d < reach) sum += (reach - d) * MARKED;
  };
  if (b.kind === 'ogre') { for (const q of n.pillars) if (!q.solid) add(q.x, q.y, q.radius + MARGIN); }
  if (b.phase === 'act' && b.kind === 'turtle') {
    const lane = shellLane(b, x, y);
    if (lane !== null && lane < TURTLE.radius + MARGIN) sum += (TURTLE.radius + MARGIN - lane) * MARKED;
    return sum;
  }
  if (b.phase !== 'windup') return sum;
  if (n.move === 'toll' && inToll(b.x, b.y, x, y)) {
    // the way out: in under the bell or out past the ring, whichever is nearer
    const d = dist(x - b.x, y - b.y);
    sum += (Math.min(d - BELL.inner, BELL.outer - d) + MARGIN) * MARKED;
  } else if (n.move === 'drop') add(b.zoneX, b.zoneY, BELL.dropRadius + MARGIN);
  else if (n.move === 'spin') add(b.x, b.y, TURTLE.radius * 3);
  else if (n.move === 'gale' && inGale(b.x, b.y, n.dx, n.dy, x, y) && !sheltered(s, b, x, y)) {
    const across = Math.abs(Math.trunc(((y - b.y) * n.dx - (x - b.x) * n.dy) / TRIG_ONE));
    sum += (OGRE.half - across + MARGIN) * MARKED;
  }
  return sum;
}
