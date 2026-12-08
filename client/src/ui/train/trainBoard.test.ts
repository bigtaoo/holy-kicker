import { describe, expect, it } from 'vitest';
import { BOARD_ROW, boardPage, boardRows, MIN_ROW, pageCount, pageRange, ringPulse, rowFit } from './trainBoard';

describe('train board', () => {
  it('counts a row for every ten nodes', () => {
    expect(boardRows(50)).toBe(5);
    expect(boardRows(51)).toBe(6);
  });

  it("squeezes a whole line's rows no closer than its nodes and the next one's ring clear", () => {
    expect(rowFit(10 * BOARD_ROW + 50, 10)).toBe(BOARD_ROW);
    expect(rowFit(10 * 105, 10)).toBe(105);
    expect(MIN_ROW).toBeGreaterThan(40 + 48);
    expect(rowFit(10 * MIN_ROW, 10)).toBe(MIN_ROW);
    expect(rowFit(10 * MIN_ROW - 1, 10)).toBeNull();
  });

  it('pages the line where the values grow', () => {
    expect(pageCount(100, 50)).toBe(2);
    expect(pageCount(30, 50)).toBe(1);
    expect(boardPage(50, 50)).toBe(0);
    expect(boardPage(51, 50)).toBe(1);
    expect(pageRange(1, 50, 100)).toEqual({ first: 51, last: 100 });
    expect(pageRange(1, 50, 80)).toEqual({ first: 51, last: 80 });
  });

  it('pulses between full and faint', () => {
    expect(ringPulse(0).scale).toBeCloseTo(1.03);
    expect(ringPulse(0.4).alpha).toBeCloseTo(0.35);
    expect(ringPulse(1.2).scale).toBeCloseTo(1);
  });
});
