import { readFileSync } from 'node:fs';
import { DOORS, FP, SIGN_IDS, STAGE, TICK_RATE, YARD, type Door } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { doorLevel, doorMarks, foeNear, nearestDoor, SIGN_ICON, throughIn, wayLevel } from './doorPlan';

const GATES = [-600, 0, 600].map((x) => ({ x, y: -900 }));
const PAIR: Door[] = [{ gate: 0, sign: 'sutra' }, { gate: 2, sign: 'coin' }];

describe('doorPlan', () => {
  it('has a drawn picture for every sign and the hall', () => {
    const sheet = JSON.parse(readFileSync(new URL('../../public/art/icons/icons.json', import.meta.url), 'utf8')) as {
      frames: { name: string }[];
    };
    const names = sheet.frames.map((f) => f.name);
    for (const sign of [...SIGN_IDS, 'hall'] as const) expect(names).toContain(SIGN_ICON[sign]);
    expect(new Set(Object.values(SIGN_ICON)).size).toBe(SIGN_IDS.length + 1);
  });

  it("stands each sign in its gate, the hall's larger", () => {
    const marks = doorMarks(PAIR, GATES);
    expect(marks.map((m) => [m.x, m.y, m.sign])).toEqual([[-600, -900, 'sutra'], [600, -900, 'coin']]);
    const [hall] = doorMarks([{ gate: 1, sign: 'hall' }], GATES);
    expect(hall.x).toBe(0);
    expect(hall.size).toBeGreaterThan(marks[0].size);
  });

  it('brings the light up once and the way only after a while', () => {
    expect(doorLevel(0, 0)).toBe(0);
    expect(doorLevel(TICK_RATE, 0)).toBe(1);
    expect(wayLevel(3 * TICK_RATE, 0)).toBe(0);
    expect(wayLevel(6 * TICK_RATE, 0)).toBe(1);
  });

  it('points at the nearer door, or at none', () => {
    const marks = doorMarks(PAIR, GATES);
    expect(nearestDoor(marks, 50, 0)?.sign).toBe('coin');
    expect(nearestDoor(marks, -50, 0)?.sign).toBe('sutra');
    expect(nearestDoor([], 0, 0)).toBeNull();
  });

  it('tells how soon the hero goes through a door, and only while he heads for one', () => {
    const marks = doorMarks(PAIR, GATES);
    const [line, half] = [-900 + DOORS.depth / FP, DOORS.halfW / FP];
    const at = (x: number, y: number, step: { x: number; y: number }, openT = YARD.pauseTicks) =>
      throughIn(marks, openT, 0, { x, y }, step);
    // straight up, 60 units short of the line at 6 a tick
    expect(at(-600, line + 60, { x: 0, y: -6 })).toBeCloseTo(10 / TICK_RATE, 6);
    expect(at(600, line, { x: 0, y: -6 })).toBe(0);
    // along the wall, into the left door from its right
    expect(at(-600 + half + 30, line, { x: -6, y: 0 })).toBeCloseTo(5 / TICK_RATE, 6);
    // standing before it, walking off, up a wall with no door, or with none open
    expect(at(-600, line + 60, { x: 0, y: 0 })).toBe(Infinity);
    expect(at(-600, line + 60, { x: 0, y: 6 })).toBe(Infinity);
    expect(at(0, line + 60, { x: 0, y: -6 })).toBe(Infinity);
    expect(throughIn([], YARD.pauseTicks, 0, { x: -600, y: line }, { x: 0, y: -6 })).toBe(Infinity);
    // a door only takes him once it has stood open for the pause
    expect(at(-600, line, { x: 0, y: -6 }, YARD.pauseTicks - 12)).toBeCloseTo(12 / TICK_RATE, 6);
  });

  it("lights the hall's gate as its foe comes near, and no other yard's", () => {
    const foeT = STAGE.hall.foeTicks;
    expect(foeNear({ n: STAGE.count, stage: { foeT } }, 0)).toBe(0);
    expect(foeNear({ n: STAGE.count, stage: { foeT: foeT / 2 } }, 0)).toBeCloseTo(0.5);
    expect(foeNear({ n: STAGE.count, stage: { foeT: 0 } }, 0)).toBe(0);
    expect(foeNear({ n: 2, stage: { foeT } }, 0)).toBe(0);
  });
});
