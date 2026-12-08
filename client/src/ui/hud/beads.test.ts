import { describe, expect, it } from 'vitest';
import { beadRing, beadRow, litBeads } from './beads';

describe('prayer beads', () => {
  it('strings as many beads as fit along a row, end to end, with cord between them', () => {
    const row = beadRow(820, 38);
    expect(row.length).toBe(17);
    const step = 820 / 17;
    expect(row[0].x - row[0].r).toBeGreaterThan(0);
    expect(row[row.length - 1].x).toBeCloseTo(820 - step / 2);
    for (let i = 1; i < row.length; i++) expect(row[i].x - row[i - 1].x - 2 * row[i].r).toBeGreaterThan(4);
    expect(row.every((b) => b.y === 0 && b.r === 19)).toBe(true);
  });

  it('keeps at least the minimum on a short row, the beads shrunk to fit', () => {
    const row = beadRow(200, 38);
    expect(row.length).toBe(9);
    expect(row[0].r).toBeLessThan(19);
    expect(row[0].r * 2 * 1.24).toBeCloseTo(200 / 9);
  });

  it('a wide landscape bar takes more beads, not bigger ones', () => {
    expect(beadRow(3000, 38).length).toBe(64);
    expect(beadRow(3000, 38)[0].r).toBeGreaterThan(18.5);
  });

  it('rings beads from the top, clockwise', () => {
    const ring = beadRing(12, 80, 12);
    expect(ring).toHaveLength(12);
    expect(ring[0].x).toBeCloseTo(0);
    expect(ring[0].y).toBeCloseTo(-80);
    expect(ring[3].x).toBeCloseTo(80);
    expect(ring[3].y).toBeCloseTo(0);
    expect(ring[6].y).toBeCloseTo(80);
  });

  it('lights a bead only once it is wholly earned', () => {
    expect(litBeads(0, 12)).toBe(0);
    expect(litBeads(0.08, 12)).toBe(0);
    expect(litBeads(1 / 12, 12)).toBe(1);
    expect(litBeads(39 / 40, 12)).toBe(11);
    expect(litBeads(1, 12)).toBe(12);
    expect(litBeads(1.5, 12)).toBe(12);
    expect(litBeads(-1, 12)).toBe(0);
  });
});
