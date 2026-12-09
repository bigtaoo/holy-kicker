import { describe, expect, it } from 'vitest';
import { BOARD_COLS, BOARD_ROW, BOARD_STEP, MIN_ROW } from './trainBoard';
import { flightDir, flightEnds, flightK, flightLit, gateRows, K_FOOT, K_PEAK, landingAt, nodeScale, riseOf, stairLink, stairPos, starsIn,
  TURN_GAP, TURN_X, type StairSpec } from './trainStair';

const whole: StairSpec = { rows: 10, row: BOARD_ROW, flight0: 0, flights: 10 };
const summit: StairSpec = { rows: 5, row: BOARD_ROW, flight0: 5, flights: 10 };

describe('the stairway', () => {
  it('climbs from the foot: the first flight at the bottom, each next one a row higher', () => {
    expect(stairPos(1, whole).y).toBeGreaterThan(stairPos(11, whole).y);
    const [a] = flightEnds(0, whole);
    const [b] = flightEnds(1, whole);
    // each flight's first node a row over the last one's; across a turn the climb is a row less the flight's rise
    expect(a.y - b.y).toBeCloseTo(BOARD_ROW);
    expect(stairPos(10, whole).y - stairPos(11, whole).y).toBeCloseTo(BOARD_ROW - riseOf(BOARD_ROW));
    expect(stairPos(100, whole).y).toBeLessThan(BOARD_ROW);
  });

  it('switches back: the even flights run left to right, the odd ones back, and each climbs as it goes', () => {
    expect(flightDir(0)).toBe(1);
    expect(flightDir(1)).toBe(-1);
    expect(stairPos(1, whole).x).toBeLessThan(0);
    expect(stairPos(10, whole).x).toBe(-stairPos(1, whole).x);
    expect(stairPos(11, whole).x).toBeGreaterThan(0);
    expect(stairPos(10, whole).y).toBeLessThan(stairPos(1, whole).y);
    expect(stairPos(20, whole).y).toBeLessThan(stairPos(11, whole).y);
  });

  it('narrows toward the peak, the nodes a little smaller but never touching', () => {
    expect(flightK(0, 10)).toBe(K_FOOT);
    expect(flightK(9, 10)).toBeCloseTo(K_PEAK);
    expect(nodeScale(0, 10)).toBe(1);
    for (let f = 0; f < 10; f++) {
      const step = BOARD_STEP * flightK(f, 10);
      expect(step).toBeGreaterThan(2 * 40 * nodeScale(f, 10));
    }
    expect(Math.abs(stairPos(91, whole).x)).toBeLessThan(Math.abs(stairPos(1, whole).x));
  });

  it('keeps two nodes clear at a turn, climbing less on a squeezed board', () => {
    expect(riseOf(BOARD_ROW)).toBeCloseTo(0.2 * BOARD_ROW);
    expect(riseOf(MIN_ROW)).toBe(MIN_ROW - TURN_GAP);
    for (const row of [MIN_ROW, 100, BOARD_ROW]) {
      const s = { ...whole, row };
      const a = stairPos(10, s);
      const b = stairPos(11, s);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(TURN_GAP - 0.01);
    }
  });

  it('carries the line on up a paged board: the summit page goes on the way the foot left off', () => {
    // node 51 on the summit page is place 1 there, flight 5: right to left
    expect(stairPos(1, summit).x).toBeGreaterThan(0);
    expect(stairPos(1, summit).x).toBeCloseTo(BOARD_STEP * 4.5 * flightK(5, 10));
  });

  it('runs every link from one node centre to the next, swinging out round each landing', () => {
    for (let n = 1; n < 40; n++) {
      const pts = stairLink(n, whole);
      const [a, b] = [stairPos(n, whole), stairPos(n + 1, whole)];
      expect(pts[0]!.x).toBeCloseTo(a.x);
      expect(pts[0]!.y).toBeCloseTo(a.y);
      expect(pts.at(-1)!.x).toBeCloseTo(b.x);
      expect(pts.at(-1)!.y).toBeCloseTo(b.y);
    }
    expect(stairLink(3, whole)).toHaveLength(2);
    const turn = stairLink(BOARD_COLS, whole);
    const far = Math.max(...turn.map((p) => p.x));
    expect(far).toBeGreaterThan(stairPos(BOARD_COLS, whole).x + TURN_X * 0.75);
  });

  it('stands a lantern outside each turn, halfway between the flights', () => {
    const l = landingAt(0, whole);
    expect(l.x).toBeGreaterThan(stairPos(10, whole).x + TURN_X);
    expect(l.y).toBeCloseTo((stairPos(10, whole).y + stairPos(11, whole).y) / 2);
    // the second turn is on the left
    expect(landingAt(1, whole).x).toBeLessThan(0);
    // inside the 1040-wide board
    expect(l.x + 20).toBeLessThan(520);
  });

  it('lights a flight up to under the last trained node', () => {
    expect(flightLit(0, 0)).toBe(0);
    expect(flightLit(0, 1)).toBeCloseTo(0.5 / 9);
    expect(flightLit(0, 10)).toBe(1);
    expect(flightLit(1, 10)).toBe(0);
    expect(flightLit(1, 15)).toBeCloseTo(4.5 / 9);
  });

  it('scatters the same stars every time, inside the sky', () => {
    const a = starsIn(1000, 400, 20);
    expect(a).toEqual(starsIn(1000, 400, 20));
    for (const p of a) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(500);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(200);
    }
  });

  it('puts a gate at the landing where each stretch of bigger values starts, on the page that shows it', () => {
    // today's line: 100 nodes, values growing from node 51, so one gate over the fifth flight
    expect(gateRows(50, 100, whole)).toEqual([{ row: 4, after: 50 }]);
    expect(gateRows(50, 100, { ...summit, rows: 5, flight0: 0 })).toEqual([{ row: 4, after: 50 }]);
    expect(gateRows(50, 100, summit)).toEqual([]);
    // a longer line or a shorter stretch: a gate for each, none past the top flight
    expect(gateRows(30, 100, whole)).toEqual([{ row: 2, after: 30 }, { row: 5, after: 60 }, { row: 8, after: 90 }]);
    expect(gateRows(50, 150, { rows: 15, row: BOARD_ROW, flight0: 0, flights: 15 }).map((g) => g.row)).toEqual([4, 9]);
    // a stretch ending mid-flight: its flight's landing
    expect(gateRows(45, 100, whole)).toEqual([{ row: 4, after: 45 }, { row: 8, after: 90 }]);
    // no stretch: no gate
    expect(gateRows(100, 100, whole)).toEqual([]);
  });
});
