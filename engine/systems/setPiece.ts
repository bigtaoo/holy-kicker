// A map's own set wave in a stage's yards (docs/yard-map-waves.md; numbers: STAGE.set): map 1's rat tide,
// map 2's mosquitoes and map 4's Wuchang pair, which the open field sends around the hero's screen, come in
// through the yard's gates here. Its gates light STAGE.set.warn ahead (Yard.set, drawn by the client); from
// then until it is over as many of the horde rest as they fall as it stands in for (restsForSet), so the
// field never holds more than a wave without it. Its mobs fall for good and count for no kill (tempKind).
import { extraKind, MARSH, mapOf, TEMPLE, type MobKind } from '../config';
import type { SimEvent } from '../events';
import { CLEAR, terrainOf } from '../obstacles';
import { teleport, type Body, type SimState } from '../state';
import { ownEvent, STAGE, stageRun } from '../stage';
import { YARD, yardGates, yardHalf, YARD_SIDES, type SetKind, type SetPiece, type Yard } from '../yard';
import { riseAgain } from './combat';
import { standing } from './ghost';
import { chain } from './market';
import { join, joinIndex } from './snow';
import { startRat } from './temple';

export const RIGHT = YARD_SIDES.indexOf('right') * 3;
export const LEFT = YARD_SIDES.indexOf('left') * 3;
/** Half the way a tide needs: its outer files, what they stray and a rat's own width. */
export const LANE_HALF = STAGE.set.rats.apart + TEMPLE.rats.jitter + CLEAR.mob;
/** The ticks between two rows of a tide. */
const ROW_TICKS = Math.trunc(TEMPLE.rats.gap / TEMPLE.rats.speed);

/** The set piece of each map that has one in a stage, and the mobs it is made of. */
const OF_MAP: Partial<Record<number, SetKind>> = { 1: 'rats', 2: 'mosquitoes', 4: 'pair' };
const MOBS: Record<SetKind, MobKind> = { rats: 'rat', mosquitoes: 'mosquito', pair: 'wuchang' };

/** The set piece wave `wave` brings, null on most: never in 1-1, nor behind a door whose sign gives the yard an event of its own. */
export function setOn(s: SimState, wave: number): SetKind | null {
  const c = s.config;
  if (!stageRun(c) || c.firstRun || !STAGE.set.waves.includes(wave)) return null;
  if (c.chapter === 1 && (c.stage ?? 1) === 1) return null;
  if (ownEvent(s.yard?.stage?.sign)) return null;
  return OF_MAP[mapOf(c.chapter)] ?? null;
}

/** The kills wave `wave` needs fewer for its set piece. */
export function setHeld(s: SimState, wave: number): number {
  const kind = setOn(s, wave);
  return kind ? STAGE.set[kind].held : 0;
}

/** A tick of the yard's set piece: it warns, comes in, and once it is over those who rested for it come back. */
export function setStep(s: SimState, y: Yard, events: SimEvent[]): void {
  const set = y.set;
  if (!set) {
    if (s.waveT !== STAGE.set.at - STAGE.set.warn) return;
    const kind = setOn(s, s.wave);
    if (kind) y.set = { kind, gates: gatesFor(s, y, kind), left: STAGE.set[kind].count, t: STAGE.set.warn, rest: 0 };
    return;
  }
  const k = STAGE.set[set.kind];
  if (set.left > 0) {
    if (set.t > 0) set.t--;
    // while too few have fallen to make room it waits behind its lit gates
    if (set.t === 0 && (set.left < k.count || set.rest >= k.held)) ENTER[set.kind](s, set, events);
    return;
  }
  if (standing(s, MOBS[set.kind]) > 0) return;
  delete y.set;
  let back = set.rest;
  for (let i = 0; i < s.mobs.length && back > 0; i++) {
    const m = s.mobs[i];
    if (m.hp > 0 || extraKind(m.kind)) continue;
    riseAgain(s, i, s.players[0], false);
    back--;
  }
}

/** The gates a piece of `kind` comes in by, as its warning begins. */
function gatesFor(s: SimState, y: Yard, kind: SetKind): number[] {
  if (kind === 'rats') return [(s.ai.int(2) === 0 ? LEFT : RIGHT) + laneOf(s)];
  const first = y.side * 3;
  if (kind === 'mosquitoes') return [first, first + 1, first + 2];
  const at = first + s.ai.int(2);
  return [at, at + 1];
}

/** The tide's way: the clear one nearest to a hero. */
export const laneOf = (s: SimState): number => clearLane(s, LANE_HALF, s.players.filter((p) => !p.dead).map((p) => p.y));

/** Of the three ways straight across from gate to gate, the one nearest to a height of `ys` and clear of stones and ponds by `half`. */
export function clearLane(s: SimState, half: number, ys: readonly number[]): number {
  const gates = yardGates(s.config.wide === true);
  const blocks = terrainOf(s)?.blocks ?? [];
  // the lowest is clear in every plan (setPiece.test.ts)
  let lane = 2;
  let best = Infinity;
  for (let k = 0; k < 3; k++) {
    const y = gates[RIGHT + k].y;
    if (blocks.some((b) => Math.abs(b.y - y) < b.h + half)) continue;
    for (const at of ys) {
      const d = Math.abs(at - y);
      if (d >= best) continue;
      best = d;
      lane = k;
    }
  }
  return lane;
}

/** The point `along` its wall from gate `i` and `deep` into the yard. */
function inside(s: SimState, i: number, along: number, deep: number): Body {
  const g = yardGates(s.config.wide === true)[i];
  const at: Body = { x: 0, y: 0, px: 0, py: 0 };
  if (g.side % 2 === 0) teleport(at, g.x + along, g.y - Math.sign(g.y) * (YARD.inset + deep));
  else teleport(at, g.x - Math.sign(g.x) * (YARD.inset + deep), g.y + along);
  return at;
}

const ENTER: Record<SetKind, (s: SimState, set: SetPiece, events: SimEvent[]) => void> = { rats: ratsIn, mosquitoes: mosquitoesIn,
  pair: pairIn };

/** The tide's next row runs in, straight for the gate across. */
function ratsIn(s: SimState, set: SetPiece, events: SimEvent[]): void {
  const k = STAGE.set.rats;
  const mid = inside(s, set.gates[0], 0, 0);
  const dir = -Math.sign(mid.x);
  if (set.left === k.count) events.push({ type: 'rats', x: mid.x, y: mid.y, dir });
  const life = Math.ceil((2 * (yardHalf(s.config.wide === true).w - YARD.inset)) / TEMPLE.rats.speed);
  for (let f = 0; f < k.abreast && set.left > 0; f++, set.left--) {
    const file = Math.trunc(((2 * f - (k.abreast - 1)) * k.apart) / 2);
    const m = join(s, 'rat', mid.x, mid.y + file + s.ai.range(-TEMPLE.rats.jitter, TEMPLE.rats.jitter));
    startRat(m, dir, life);
  }
  set.t = ROW_TICKS;
}

/** The mosquitoes all come in at once, as many by each gate, and hover before they close in. */
function mosquitoesIn(s: SimState, set: SetPiece, events: SimEvent[]): void {
  for (const g of set.gates) {
    const mid = inside(s, g, 0, Math.trunc(YARD.gateDepth / 2));
    events.push({ type: 'mosquitoes', x: mid.x, y: mid.y, radius: YARD.gateHalf });
  }
  for (; set.left > 0; set.left--) {
    const g = set.gates[set.left % set.gates.length];
    const at = inside(s, g, s.ai.range(-YARD.gateHalf, YARD.gateHalf), s.ai.range(0, YARD.gateDepth));
    join(s, 'mosquito', at.x, at.y).t = MARSH.mosquito.hover;
  }
}

/** The pair comes in by two gates side by side; its chain draws the two together. */
function pairIn(s: SimState, set: SetPiece, events: SimEvent[]): void {
  const [a, b] = set.gates.map((g) => inside(s, g, 0, 0));
  chain(s, joinIndex(s, 'wuchang', a.x, a.y), joinIndex(s, 'wuchang', b.x, b.y));
  set.left = 0;
  events.push({ type: 'pair', x: Math.trunc((a.x + b.x) / 2), y: Math.trunc((a.y + b.y) / 2) });
}
