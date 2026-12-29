import { describe, expect, it } from 'vitest';
import { mapOf } from './chapters';
import { FAR, flowTo } from './flow';
import { cellAt, type Terrain, layTerrain, STONE } from './terrain';
import { type Plan, PLANS } from './plans';
import { yardGates } from './yard';

// Every plan held to the rules of docs/yard-design.md "Obstacles", as it lies on both screens and mirrored.

/** Percent of the cells a plan may cover, the cells a passage is wide at least, and the cells round a gate it leaves free. */
const COVER = 12;
const PASSAGE = 4;
const GATE_ROOM = 3;

const GROUNDS = PLANS.flatMap((p) =>
  [false, true].flatMap((wide) =>
    [false, true].map((
      mirror,
    ): [string, Plan, boolean, Terrain] => [`${p.id}${wide ? ', landscape' : ''}${mirror ? ', mirrored' : ''}`, p, wide,
      layTerrain(p.pieces, wide, mirror)]
    )
  )
);

/** Whether the square of `size` cells from (col, row) on is inside and free. */
function freeSquare(g: Terrain, col: number, row: number, size: number): boolean {
  if (col < 0 || row < 0 || col + size > g.cols || row + size > g.rows) return false;
  for (let r = row; r < row + size; r++) { for (let c = col; c < col + size; c++) if (g.cells[r * g.cols + c]) return false; }
  return true;
}

/** The free cells no free square of PASSAGE cells covers: the inside of a narrow passage. */
function narrow(g: Terrain): number {
  const wide = new Uint8Array(g.cells.length);
  for (let row = 0; row < g.rows; row++) {
    for (let col = 0; col < g.cols; col++) {
      if (!freeSquare(g, col, row, PASSAGE)) continue;
      for (let r = row; r < row + PASSAGE; r++) wide.fill(1, r * g.cols + col, r * g.cols + col + PASSAGE);
    }
  }
  return g.cells.reduce((n, v, i) => n + (v === 0 && wide[i] === 0 ? 1 : 0), 0);
}

describe('plans', () => {
  it('have names of their own', () => {
    expect(new Set(PLANS.map((p) => p.id)).size).toBe(PLANS.length);
  });

  it('give every chapter a choice of three and more', () => {
    for (let c = 1; c <= 20; c++)
      expect(PLANS.filter((p) => p.from <= c && (p.map ?? mapOf(c)) === mapOf(c)).length, `chapter ${c}`).toBeGreaterThanOrEqual(3);
  });

  it.each(GROUNDS)('%s: little cover, no piece over another or past a wall', (_name, p, _wide, g) => {
    const covered = g.cells.reduce((n, v) => n + (v ? 1 : 0), 0);
    expect(covered * 100).toBeLessThanOrEqual(g.cells.length * COVER);
    expect(covered).toBe(p.pieces.reduce((n, q) => n + q.w * q.h, 0));
  });

  it.each(GROUNDS)('%s: no narrow passage, no pocket, an open south', (_name, _p, _wide, g) => {
    expect(narrow(g)).toBe(0);
    const south = g.cells.subarray(Math.ceil((g.rows * 2) / 3) * g.cols);
    expect(south.every((v) => v === 0)).toBe(true);
    const ways = flowTo(g, [cellAt(g, 0, 1e9)], false);
    expect(g.cells.every((v, i) => v !== 0 || ways.steps[i] !== FAR)).toBe(true);
  });

  it.each(GROUNDS)('%s: free gates', (_name, _p, wide, g) => {
    for (const q of yardGates(wide)) {
      const at = cellAt(g, q.x, q.y);
      const [col, row] = [at % g.cols, Math.trunc(at / g.cols)];
      const near = Array.from(g.cells).filter((v, i) =>
        v !== 0 && Math.abs((i % g.cols) - col) <= GATE_ROOM && Math.abs(Math.trunc(i / g.cols) - row) <= GATE_ROOM
      );
      expect(near).toHaveLength(0);
    }
  });

  it('have stones on every map', () => {
    for (let map = 1; map <= 5; map++) {
      const own = PLANS.filter((p) => p.map === map);
      expect(own.some((p) => layTerrain(p.pieces, false, false).cells.includes(STONE)), `map ${map}`).toBe(true);
    }
  });
});
