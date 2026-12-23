import { describe, expect, it } from 'vitest';
import { ARENA, FP, YARD } from '@hk/engine';
import { ARENA_FIELD, POST, WALL, gatePosts, inSideWall, wallPieces, yardField } from './arenaWalls';

const overlaps = (a: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }) =>
  a.x > r.x && a.x < r.x + r.w && a.y > r.y && a.y < r.y + r.h;

describe.each([
  // the arena's two gates a side split each wall into three pieces, a yard's three into four
  { name: 'the arena', f: ARENA_FIELD, pieces: 12, gateHalf: ARENA.gateHalf / FP },
  { name: 'a yard on a phone', f: yardField(false), pieces: 16, gateHalf: YARD.gateHalf / FP },
  { name: 'a yard on a landscape screen', f: yardField(true), pieces: 16, gateHalf: YARD.gateHalf / FP },
])('the walls of $name', ({ f, pieces, gateHalf }) => {
  it('lie outside the field, all round it', () => {
    const walls = wallPieces(f);
    expect(walls).toHaveLength(pieces);
    for (const r of walls) expect(r.x + r.w <= -f.w || r.x >= f.w || r.y + r.h <= -f.h || r.y >= f.h).toBe(true);
    // the band's total length: four sides corner to corner, minus the openings
    const length = walls.reduce((n, r) => n + Math.max(r.w, r.h), 0);
    expect(length).toBeCloseTo(4 * (f.w + f.h + 2 * WALL) - f.gates.length * f.open, 6);
  });

  it('leave every gate open, wider than where the horde comes in', () => {
    expect(f.open).toBeGreaterThan(2 * gateHalf);
    for (const g of f.gates) {
      // a point in the band at the gate's middle
      const p = inSideWall(f, g) ? { x: g.x + Math.sign(g.x) * WALL / 2, y: g.y } : { x: g.x, y: g.y + Math.sign(g.y) * WALL / 2 };
      for (const r of wallPieces(f)) expect(overlaps(p, r)).toBe(false);
    }
  });

  it('have a post either side of every gate, on the band and clear of the next', () => {
    const posts = gatePosts(f);
    expect(posts).toHaveLength(2 * f.gates.length);
    for (const p of posts) {
      expect(p.w).toBe(POST);
      const cx = Math.abs(p.x + POST / 2);
      const cy = Math.abs(p.y + POST / 2);
      expect(cx === f.w + WALL / 2 || cy === f.h + WALL / 2).toBe(true);
      expect(cx).toBeLessThanOrEqual(f.w + WALL / 2);
      expect(cy).toBeLessThanOrEqual(f.h + WALL / 2);
      for (const q of posts) if (q !== p) expect(overlaps({ x: p.x + POST / 2, y: p.y + POST / 2 }, q)).toBe(false);
    }
  });
});
