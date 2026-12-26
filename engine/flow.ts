import { cellX, cellY, type Terrain, stops } from './terrain';
import { toFp } from './math/fixed';

// The way round a yard's stones and ponds (docs/yard-design.md "Obstacles"): one breadth-first pass
// over the terrain's cells from every goal at once. A field comes from nothing but the terrain and its
// goals' cells, so it is no part of the state: the same goals give the same field on every machine,
// whatever was asked before, and the latest few are kept.

/** Steps of a cell no way leads from. */
export const FAR = 0xffff;
/** The price of a step along the grid and of one across it. */
const STEP = 5;
const CROSS = 7;
/** A way looks this many cells ahead for the last one in plain sight. */
const LOOK = 12;
/** Half the width of the lane a straight walk needs. */
const LANE = toFp(34);
const KEPT = 8;

export interface Flow {
  readonly terrain: Terrain;
  /** Whether it is the flyers' field, whom water does not stop. */
  readonly fly: boolean;
  readonly goals: readonly number[];
  /** By cell, what the way to the nearest goal costs. */
  readonly steps: Uint16Array;
  /** By cell, the cell to walk straight at plus one; 0 where nobody asked yet. */
  readonly way: Uint16Array;
}

const kept: Flow[] = [];

const same = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);

/** The field that leads to the cells `goals`. */
export function flowTo(terrain: Terrain, goals: readonly number[], fly: boolean): Flow {
  const old = kept.find((f) => f.terrain === terrain && f.fly === fly && same(f.goals, goals));
  if (old) return old;
  const flow: Flow = { terrain, fly, goals: [...goals], steps: spread(terrain, goals, fly), way: new Uint16Array(terrain.cells.length) };
  if (kept.length >= KEPT) kept.shift();
  kept.push(flow);
  return flow;
}

/** What every cell's way to the nearest goal costs. A step across a corner needs both cells beside it free. */
function spread(g: Terrain, goals: readonly number[], fly: boolean): Uint16Array {
  const steps = new Uint16Array(g.cells.length).fill(FAR);
  // cells by cost, a few lists used in turn: no step costs more than CROSS
  const rings: number[][] = Array.from({ length: CROSS + 1 }, () => []);
  for (const at of goals) {
    steps[at] = 0;
    rings[0].push(at);
  }
  let idle = 0;
  for (let cost = 0; idle <= CROSS; cost++) {
    const ring = rings[cost % rings.length];
    idle = ring.length > 0 ? 0 : idle + 1;
    for (const at of ring) {
      if (steps[at] !== cost) continue;
      eachStep(g, at, fly, (to, price) => {
        if (cost + price >= steps[to]) return;
        steps[to] = cost + price;
        rings[(cost + price) % rings.length].push(to);
      });
    }
    ring.length = 0;
  }
  return steps;
}

/** Every cell one step from `at`, and what the step costs. */
function eachStep(g: Terrain, at: number, fly: boolean, visit: (to: number, price: number) => void): void {
  const col = at % g.cols;
  const row = Math.trunc(at / g.cols);
  const open = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < g.cols && r < g.rows && !stops(g.cells[r * g.cols + c], fly);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if ((dr === 0 && dc === 0) || !open(col + dc, row + dr)) continue;
      const across = dr !== 0 && dc !== 0;
      if (across && !(open(col + dc, row) && open(col, row + dr))) continue;
      visit(at + dr * g.cols + dc, across ? CROSS : STEP);
    }
  }
}

/** Whether one who walks (or flies) gets straight from (ax, ay) to (bx, by): no block that stops him comes within LANE of the line. */
export function clearLine(g: Terrain, ax: number, ay: number, bx: number, by: number, fly: boolean): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const wide = Math.abs(dx);
  const high = Math.abs(dy);
  for (const q of g.blocks) {
    if (fly && q.kind === 'pond') continue;
    const w = q.w + LANE;
    const h = q.h + LANE;
    // apart along x, along y, or by the line itself (the block and the line's middle taken twice, to stay whole)
    if (Math.abs(ax + bx - q.x * 2) >= wide + w * 2 || Math.abs(ay + by - q.y * 2) >= high + h * 2) continue;
    if (Math.abs(dx * (ay - q.y) - dy * (ax - q.x)) >= w * high + h * wide) continue;
    return false;
  }
  return true;
}

/**
 * The cell to walk straight at from cell `at`: the farthest one down the field still in plain sight,
 * `at` itself at a goal or where no way leads.
 */
export function wayFrom(f: Flow, at: number): number {
  if (f.way[at] > 0) return f.way[at] - 1;
  const g = f.terrain;
  let best = at;
  let next = at;
  for (let i = 0; i < LOOK && f.steps[next] !== 0; i++) {
    const from = next;
    let least = f.steps[from];
    eachStep(g, from, f.fly, (to) => {
      if (f.steps[to] >= least) return;
      least = f.steps[to];
      next = to;
    });
    if (next === from) break;
    // the first step is always one: a cell beside a stone has no free lane to anywhere
    if (i > 0 && !clearLine(g, cellX(g, at), cellY(g, at), cellX(g, next), cellY(g, next), f.fly)) break;
    best = next;
  }
  f.way[at] = best + 1;
  return best;
}
