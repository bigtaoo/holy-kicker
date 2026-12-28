import { LATE, MAP_RULES } from '../config';
import { dist, dist2, toFp } from '../math/fixed';
import { TRIG_ONE } from '../math/trig';
import type { Player, SimState } from '../state';
import { crossTicks } from '../systems/late';

// What the balance bot reads off the late ground (docs/content.md "Map mechanics", "Late mobs"):
// hazards warning or striking count like a marked zone; a lit fuse ghost's dash and a crossing
// trail serpent's way like a charge lane; a lit altar pulls a seeking bot in (like a close-in
// relic pulls it to the elite), and a calm one steps into a prop near it to break it.

/** Keep this much further than its reach from a hazard or a late mob's way. */
const MARGIN = toFp(90);
/** The weight of a marked zone (bot.ts danger). */
const MARKED = 40;
/** A calm seeking bot breaks a prop this near (not a vent). */
const PROP_REACH = toFp(300);
/** A lit altar this near pulls a seeking bot in. */
const ALTAR_REACH = toFp(1200);

/** How bad standing at (x, y) is for the late ground alone; `seek` adds the lit altar's pull. */
export function groundDanger(s: SimState, x: number, y: number, seek: boolean): number {
  const g = s.ground;
  if (!g) return 0;
  let sum = 0;
  const add = (bx: number, by: number, reach: number, weight: number) => {
    const d = dist(bx - x, by - y);
    if (d < reach) sum += (reach - d) * weight;
  };
  for (const h of g.hazards) {
    if (h.len === 0) {
      add(h.x, h.y, h.radius + MARGIN, MARKED);
      continue;
    }
    // a column: everything ahead of its tail is in its way until it is gone
    const ox = x - h.x;
    const oy = y - h.y;
    const along = Math.trunc((ox * h.dx + oy * h.dy) / TRIG_ONE);
    const across = Math.abs(Math.trunc((oy * h.dx - ox * h.dy) / TRIG_ONE));
    if (along >= -h.len && across < h.radius + MARGIN) sum += (h.radius + MARGIN - across) * MARKED;
  }
  for (const m of s.mobs) {
    if (m.hp <= 0 || m.t === 0) continue;
    if (m.kind === 'fuse') {
      // dashing: its way ahead; lit or counting down where it stands: its blast round it
      if (m.vx !== 0 || m.vy !== 0) lane(m.x, m.vx, m.y, m.vy, -m.t, LATE.fuse.radius + MARGIN);
      else add(m.x, m.y, LATE.fuse.radius + MARGIN, MARKED);
    } else if (m.kind === 'serpent' && m.t < 0) {
      // one that still waits at a yard's gate has the whole way ahead of it
      lane(m.x, m.vx, m.y, m.vy, Math.min(-m.t, crossTicks(s)), LATE.serpent.radius + MARGIN);
    }
  }
  const a = g.altar;
  if (seek && a) {
    const d = dist(a.x - x, a.y - y);
    const inside = MAP_RULES.altar.radius - MARGIN;
    if (d > inside && d < ALTAR_REACH) sum += d - inside;
  }
  return sum;

  /** The nearest point of a way from (bx, by) at (vx, vy) a tick for `n` ticks. */
  function lane(bx: number, vx: number, by: number, vy: number, n: number, reach: number): void {
    const vv = vx * vx + vy * vy || 1;
    const k = Math.max(0, Math.min(n, Math.trunc(((x - bx) * vx + (y - by) * vy) / vv)));
    add(bx + vx * k, by + vy * k, reach, MARKED);
  }
}

/** Where a calm seeking bot goes on the late ground: into a lit altar near, onto a breakable prop near, or null. */
export function groundGoal(s: SimState, p: Player): [number, number] | null {
  const g = s.ground;
  if (!g) return null;
  const a = g.altar;
  if (a && dist2(a.x - p.x, a.y - p.y) < ALTAR_REACH * ALTAR_REACH) {
    const inside = MAP_RULES.altar.radius - MARGIN;
    return dist2(a.x - p.x, a.y - p.y) <= inside * inside ? [0, 0] : [a.x - p.x, a.y - p.y];
  }
  let best = PROP_REACH * PROP_REACH;
  let out: [number, number] | null = null;
  for (const q of g.props) {
    if (q.kind === 'vent') continue;
    const d = dist2(q.x - p.x, q.y - p.y);
    if (d < best) {
      best = d;
      out = [q.x - p.x, q.y - p.y];
    }
  }
  return out;
}
