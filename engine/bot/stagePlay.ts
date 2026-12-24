import { HERO, HORDE } from '../config';
import { EVOLVE_PAIR, type Card, type PassiveId } from '../content';
import { dist, toFp } from '../math/fixed';
import { BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import { underground, type Player, type SimState } from '../state';
import { wallLimit } from '../walls';
import { foeDanger, type CloseIn } from './danger';
import { yardStride } from './yardSense';

// How the skilled bot plays a yard stage (docs/yard-design.md §13, P2), with nothing a player could not
// see: it looks ahead along each way it could run and takes the one that keeps out of the horde's hands
// but within its reach, off the walls and through the gems (roam); and it builds to a plan, deepening the
// spells it has and taking their evolutions' pairs (planWant). The open field's skilled bot is untouched.

/** The ways looked along, besides standing still. */
const DIRS = 16;
/** Each way is judged at STEPS points, STEP ticks of running apart, the nearer ones weighing more. */
const STEP = 8;
const STEPS = 5;
/** A mob that could be this near by then counts as danger, the nearer the more. */
const NEAR = toFp(140);
/** One this near lands its blow, HERO.hurtDist and room for the mobs' weaving, unless the last blow's respite still holds. */
const TOUCH = toFp(130);
const BLOW = toFp(5000);
/** Nearer to a wall than this there is no way out: each unit counts WALL_WEIGHT. */
const WALL = toFp(300);
const WALL_WEIGHT = 2;
/** A mob within FIGHT is one the build can hit: worth having there. */
const FIGHT = toFp(450);
const FIGHT_GAIN = toFp(30);
/** A gem this near the way is picked up on it. */
const GEM_NEAR = toFp(200);
const GEM_GAIN = toFp(12);
/** Another way must be better than the last one by this much, so the hero does not dither. */
const KEEP = toFp(100);

/** What the plan adds to a card's want (Bot.choose's points): a level already in the spell it deepens, */
const DEEPEN = 6;
/** a level already in the spell or relic whose evolution the new passive opens, */
const PAIR = 12;
/** and the temple rice, whose mending every yard gives time for. */
const MEND = 40;

/** What being at (x, y) `t` ticks from now costs, the mobs coming straight at the hero meanwhile. */
function costAt(s: SimState, p: Player, mobs: SimState['mobs'], x: number, y: number, t: number, close: CloseIn | null): number {
  const lim = wallLimit(s.config);
  let cost = foeDanger(s, x, y, close, true);
  cost += (Math.max(0, Math.abs(x) - lim.w + WALL) + Math.max(0, Math.abs(y) - lim.h + WALL)) * WALL_WEIGHT;
  let touched = false;
  for (const m of mobs) {
    const d = Math.max(0, dist(m.x - x, m.y - y) - HORDE.speed * t);
    if (d < NEAR) cost += NEAR - d;
    touched ||= d < TOUCH;
  }
  return touched && p.hurtCd <= t ? cost + BLOW : cost;
}

/** What being at (x, y) `t` ticks from now is worth: the mobs in reach and the gems there. */
function gainAt(mobs: SimState['mobs'], gems: SimState['gems'], x: number, y: number, t: number): number {
  let gain = 0;
  for (const m of mobs) if (dist(m.x - x, m.y - y) - HORDE.speed * t < FIGHT) gain += FIGHT_GAIN;
  for (const g of gems) if (dist(g.x - x, g.y - y) < GEM_NEAR) gain += GEM_GAIN;
  return gain;
}

/** The way a skilled player runs in a stage's yard, and its number (-1 standing) to hand back as `last`. */
export function roam(s: SimState, p: Player, close: CloseIn | null, last: number): { dir: number; way: [number, number] } {
  const reach = HERO.speed * STEP * STEPS + FIGHT + HORDE.speed * STEP * STEPS;
  const inReach = (o: { x: number; y: number }) => Math.abs(o.x - p.x) < reach && Math.abs(o.y - p.y) < reach;
  const mobs = s.mobs.filter((m) => !underground(m) && inReach(m));
  const gems = s.gems.filter((g) => !g.flying && inReach(g));
  let best: { cost: number; dir: number; way: [number, number] } | null = null;
  for (let dir = -1; dir < DIRS; dir++) {
    const a = (dir * BRAD_FULL) / DIRS;
    const vx = dir < 0 ? 0 : Math.trunc((cosB(a) * HERO.speed) / TRIG_ONE);
    const vy = dir < 0 ? 0 : Math.trunc((sinB(a) * HERO.speed) / TRIG_ONE);
    let cost = dir >= 0 && dir === last ? -KEEP : 0;
    for (let n = 1; n <= STEPS; n++) {
      const t = n * STEP;
      const [dx, dy] = yardStride(s, p, vx * t, vy * t);
      const at = costAt(s, p, mobs, p.x + dx, p.y + dy, t, close);
      cost += Math.trunc((at * (STEPS + 1 - n)) / STEPS) - gainAt(mobs, gems, p.x + dx, p.y + dy, t);
    }
    if (!best || cost < best.cost) best = { cost, dir, way: yardStride(s, p, vx * STEP, vy * STEP) };
  }
  return best!;
}

/** What a skilled player's plan adds to the want of a card, where another player leaves it to chance. */
export function planWant(p: Player, c: Card): number {
  if (c.kind === 'spell') return (p.spells.find((sp) => sp.id === c.id)?.level ?? 0) * DEEPEN;
  if (c.kind !== 'passive') return 0;
  const id = c.id as PassiveId;
  const mend = id === 'rice' ? MEND : 0;
  if (p.passives.some((ps) => ps.id === id)) return mend;
  const opens = p.spells.filter((sp) => EVOLVE_PAIR[sp.id] === id).map((sp) => sp.level);
  if (!p.awakened && EVOLVE_PAIR[p.relicId] === id) opens.push(p.relic);
  return mend + Math.max(0, ...opens) * PAIR;
}
