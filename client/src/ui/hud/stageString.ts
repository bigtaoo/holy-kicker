import { beadRow, litBeads, type Bead } from './beads';

// A stage's progress on the HUD (docs/yard-design.md section 9): its yards and its hall as one string of
// prayer beads. A cleared yard is a ticked gold bead, the yard the hero is in is a run of small beads that
// light with its quota, a yard to come a dark one, and the hall hangs at the end, lit once he stands in it.
// Where they all sit and which are lit; pure, so it is tested without Pixi (view: stageStringView.ts).

/** The string's length in the yards; the hall's is shorter, as no yard is left to fill. */
export const STAGE_STRING_W = 470;
/** The room each kind of bead takes along the cord, and its radius. */
const DONE = { room: 50, r: 19 };
const AHEAD = { room: 38, r: 12 };
const HALL = { room: 64, r: 26 };
/** The beads of the yard he is in: how wide, how many at the least, and the cord bared either side of them. */
const QUOTA = { d: 18, min: 10, gap: 8 };

export interface Station {
  x: number;
  r: number;
  state: 'done' | 'now' | 'ahead';
  hall: boolean;
}

export interface StageString {
  /** The cord's length, from x 0. */
  w: number;
  /** The yards cleared and to come and the hall, left to right (the yard he is in is `beads`). */
  stations: Station[];
  /** The yard he is in, bead by bead, and how many of them are lit; none in the hall. */
  beads: Bead[];
  lit: number;
}

/** The string of a hero in yard `n` of `total` (the last one the hall), `done` percent through it, null for the hall. */
export function stageString(n: number, total: number, done: number | null): StageString {
  const room = (k: number): number => (k === total ? HALL : k < n ? DONE : AHEAD).room;
  let rest = STAGE_STRING_W;
  for (let k = 1; k <= total; k++) if (k !== n || k === total) rest -= room(k);
  const stations: Station[] = [];
  let beads: Bead[] = [];
  let x = 0;
  for (let k = 1; k <= total; k++) {
    if (k === n && k < total) {
      beads = beadRow(rest - 2 * QUOTA.gap, QUOTA.d, QUOTA.min).map((b) => ({ ...b, x: x + QUOTA.gap + b.x }));
      x += rest;
      continue;
    }
    const hall = k === total;
    const state = k < n ? 'done' : k === n ? 'now' : 'ahead';
    stations.push({ x: x + room(k) / 2, r: (hall ? HALL : k < n ? DONE : AHEAD).r, state, hall });
    x += room(k);
  }
  return { w: x, stations, beads, lit: litBeads((done ?? 0) / 100, beads.length) };
}
