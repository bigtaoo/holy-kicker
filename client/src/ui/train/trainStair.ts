import { BOARD_COLS, BOARD_STEP } from './trainBoard';
import type { Pt } from './trainPath';

// The Train board as a stone stairway up a night mountain (docs/design.md "Training"): the line
// climbs from the board's foot to its top in flights of BOARD_COLS nodes that switch back left
// and right, each flight a little narrower than the one under it (the peak is further off) and
// climbing a little as it crosses. At each turn the road swings round a landing, where a stone
// lantern stands. A page of the line shows `rows` of its flights; a flight's place in the whole
// line (`flight0` + its row on the page) sets its width and its way across, so the two pages of
// a paged board are the mountain's foot and its summit. Pure maths, no Pixi.

/** A flight's width share at the line's foot and at its top. */
export const K_FOOT = 0.95;
export const K_PEAK = 0.8;
/** How far a flight climbs from its first node to its last, a share of the row spacing. */
export const RISE = 0.2;
/** The least gap down from a flight's high end to the next flight's low start over it (two nodes clear). */
export const TURN_GAP = 84;
/** How far a turn bulges out past the end node's centre, and the lantern past that. */
export const TURN_X = 36;
export const LANTERN_OUT = 28;

/** A page of the stairway: its flights (rows) `row` apart, the first one's place in the line, and the line's flights. */
export interface StairSpec {
  rows: number;
  row: number;
  flight0: number;
  flights: number;
}

/** Flight f's (0-based, from the foot) width share. */
export function flightK(f: number, flights: number): number {
  return flights <= 1 ? K_FOOT : K_FOOT - ((K_FOOT - K_PEAK) * f) / (flights - 1);
}

/** The scale of flight f's nodes: they shrink a little toward the peak, never so far that a tap misses. */
export function nodeScale(f: number, flights: number): number {
  return 0.6 + (0.4 * flightK(f, flights)) / K_FOOT;
}

/** How far a flight climbs at row spacing `row`: RISE of it, less where the turns would bring two nodes too close. */
export function riseOf(row: number): number {
  return Math.max(0, Math.min(RISE * row, row - TURN_GAP));
}

/** Which way flight f runs: the even ones left to right. */
export function flightDir(f: number): 1 | -1 {
  return f % 2 === 0 ? 1 : -1;
}

/** The flight (page row, 0 at the foot) and place along it of node place n (1-based on its page). */
function placeOf(n: number): { r: number; i: number } {
  const r = Math.floor((n - 1) / BOARD_COLS);
  return { r, i: n - 1 - r * BOARD_COLS };
}

/**
 * Node place n's centre (1-based, counted on its page; places past the page give where the stair
 * would go on), x centred on 0, y down from the top of the flights' area (rows * row tall).
 */
export function stairPos(n: number, s: StairSpec): Pt {
  const { r, i } = placeOf(n);
  const f = s.flight0 + r;
  const u = i / (BOARD_COLS - 1);
  const half = ((BOARD_COLS - 1) / 2) * BOARD_STEP * flightK(f, s.flights);
  return { x: flightDir(f) * (2 * u - 1) * half, y: (s.rows - 1 - r) * s.row + s.row / 2 + (0.5 - u) * riseOf(s.row) };
}

/** The road from place n to n + 1: straight along a flight, or round a landing in half an ellipse bulging out by TURN_X. */
export function stairLink(n: number, s: StairSpec): Pt[] {
  const a = stairPos(n, s);
  const b = stairPos(n + 1, s);
  if (n % BOARD_COLS !== 0) return [a, b];
  const out = Math.sign(a.x) * TURN_X;
  const mid = (a.y + b.y) / 2;
  const pts: Pt[] = [];
  for (let i = 0; i <= 10; i++) {
    const th = -Math.PI / 2 + (i / 10) * Math.PI;
    pts.push({ x: a.x + ((b.x - a.x) * i) / 10 + out * Math.cos(th), y: mid + ((b.y - a.y) / 2) * Math.sin(th) });
  }
  return pts;
}

/** The first and last node centres of page row r's flight. */
export function flightEnds(r: number, s: StairSpec): [Pt, Pt] {
  return [stairPos(r * BOARD_COLS + 1, s), stairPos((r + 1) * BOARD_COLS, s)];
}

/** Where the lantern of the landing above page row r's flight stands: outside its turn, halfway up. */
export function landingAt(r: number, s: StairSpec): Pt {
  const a = stairPos((r + 1) * BOARD_COLS, s);
  const b = stairPos((r + 1) * BOARD_COLS + 1, s);
  return { x: (a.x + b.x) / 2 + Math.sign(a.x) * (TURN_X + LANTERN_OUT), y: (a.y + b.y) / 2 };
}

/**
 * The shrine gates on a page: one at the landing that ends the flight holding the last node of
 * every `step` stretch but the line's last (its values grow from the node after, `after` + 1).
 * `row` is the page row under the landing; a stretch ending mid-flight gets its flight's landing.
 */
export function gateRows(step: number, nodes: number, s: StairSpec): { row: number; after: number }[] {
  const out: { row: number; after: number }[] = [];
  for (let after = step; after < nodes; after += step) {
    const flight = Math.floor((after - 1) / BOARD_COLS);
    const row = flight - s.flight0;
    if (row >= 0 && row < s.rows && flight + 1 < s.flights) out.push({ row, after });
  }
  return out;
}

/** How much of page row r's flight is lit (0..1, along it) with `lit` nodes of the page trained. */
export function flightLit(r: number, lit: number): number {
  const done = lit - r * BOARD_COLS;
  if (done <= 0) return 0;
  if (done >= BOARD_COLS) return 1;
  // to halfway on to the next node, so the lit stone reaches under the last trained one
  return (done - 0.5) / (BOARD_COLS - 1);
}

/** A few stars over a w x h sky (centred on 0), the same every time: integer hash, no Math.random. */
export function starsIn(w: number, h: number, count: number, seed = 7): Pt[] {
  const out: Pt[] = [];
  let v = seed >>> 0;
  const next = () => {
    v = (Math.imul(v, 1664525) + 1013904223) >>> 0;
    return v / 4294967296;
  };
  for (let i = 0; i < count; i++) out.push({ x: (next() - 0.5) * w, y: (next() - 0.5) * h });
  return out;
}
