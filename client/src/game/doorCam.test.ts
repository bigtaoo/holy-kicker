import { FP, yardGates, yardHalf } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import type { Vec } from './camera';
import { doorCam, doorZoom, MIN_ZOOM, signSpots, type DoorSight } from './doorCam';
import { doorMarks, WAY_OUT, type DoorMark } from './doorPlan';

// Both signs whole and clear of the HUD from every place a hero can stand, in the frames of a 375x812 phone
// and a 1280x800 window (docs/yard-design.md "Doors").

/** Half the view and the HUD's bottom as measured in each shape, then a lower one, an allowance for a taller HUD. */
const SIGHTS = [
  ['a phone', false, { w: 540, h: 1169, hud: 530, ui: 1 }],
  ['a phone, a taller HUD', false, { w: 540, h: 1169, hud: 640, ui: 1 }],
  ['a window', true, { w: 960, h: 600, hud: 285, ui: 0.75 }],
  ['a window, a taller HUD', true, { w: 960, h: 600, hud: 340, ui: 0.75 }],
] as const;
/** The cords and the slip; a short name's sign and the widest a language has. */
const TALL = 234;
const WIDTHS = [340, 472];

const doors = (wide: boolean, hall: boolean): DoorMark[] =>
  doorMarks(hall ? [{ gate: 1, sign: 'hall' }] : [{ gate: 0, sign: 'sutra' }, { gate: 2, sign: 'coin' }],
    yardGates(wide).map((g) => ({ x: g.x / FP, y: g.y / FP })), 1);

/** Where a hero may stand: the middle, before each door, and the corners. */
function places(wide: boolean): [string, Vec][] {
  const [w, h] = [yardHalf(wide).w / FP - 40, yardHalf(wide).h / FP - 40];
  const [left, , right] = yardGates(wide).map((g) => g.x / FP);
  const line = 170 - yardHalf(wide).h / FP;
  return [['the middle', { x: 0, y: 0 }], ['the left door', { x: left, y: line }], ['the right door', { x: right, y: line }], ['the bottom',
    { x: 0, y: h }], ['a bottom corner', { x: -w, y: h }], ['a top corner', { x: w, y: -h }]];
}

/** The signs' boxes on screen, each `w` wide, in the view's units from its top left corner. */
function boxes(marks: DoorMark[], w: number, cam: Vec, v: DoorSight, zoom: number) {
  return signSpots(marks, marks.map(() => ({ w, h: TALL })), cam, v, zoom).map((at) => {
    const [x, y] = [(at.x - cam.x) * zoom + v.w, (at.y - cam.y) * zoom + v.h];
    const half = (w * at.scale * zoom) / 2;
    return { left: x - half, right: x + half, top: y, bottom: y + TALL * at.scale * zoom };
  });
}

describe.each(SIGHTS)('the view on open doors, on %s', (_, wide, v) => {
  it.each([[false], [true]])('shows every sign whole under the HUD, and the hero (the hall: %s)', (hall) => {
    const marks = doors(wide, hall);
    const zoom = doorZoom(marks, v, TALL);
    for (const [where, at] of places(wide)) {
      const cam = doorCam(at, marks, v, zoom, TALL);
      const feet = { x: (at.x - cam.x) * zoom + v.w, y: (at.y - cam.y) * zoom + v.h };
      expect(feet.x, where).toBeGreaterThan(0);
      expect(feet.x, where).toBeLessThan(2 * v.w);
      expect(feet.y, where).toBeGreaterThan(v.hud);
      expect(feet.y, where).toBeLessThan(2 * v.h);
      for (const w of WIDTHS) {
        const signs = boxes(marks, w, cam, v, zoom);
        for (const b of signs) {
          expect(b.left, where).toBeGreaterThan(0);
          expect(b.right, where).toBeLessThan(2 * v.w);
          expect(b.top, where).toBeGreaterThan(v.hud);
          expect(b.bottom, where).toBeLessThan(2 * v.h);
        }
        if (signs.length > 1) expect(signs[0].right, where).toBeLessThan(signs[1].left);
      }
    }
  });

  it('hangs the signs over their own doors while the hero is up at them', () => {
    const marks = doors(wide, false);
    const zoom = doorZoom(marks, v, TALL);
    for (const [, at] of places(wide).slice(1, 3)) {
      const cam = doorCam(at, marks, v, zoom, TALL);
      for (const [k, b] of boxes(marks, 340, cam, v, zoom).entries()) {
        const door = (marks[k].x - cam.x) * zoom + v.w;
        expect(b.left).toBeLessThan(door);
        expect(b.right).toBeGreaterThan(door);
      }
    }
  });
});

describe("a won stage's strip at the foot", () => {
  it.each(SIGHTS)('keeps the hero above it, and his door in sight, on %s', (_, wide, v) => {
    const marks = doorMarks(WAY_OUT, yardGates(wide).map((g) => ({ x: g.x / FP, y: g.y / FP })), 1);
    const foot = (wide ? 420 : 520) * v.ui;
    const sight = { ...v, foot };
    const zoom = doorZoom(marks, sight, TALL);
    for (const [where, at] of places(wide)) {
      const cam = doorCam(at, marks, sight, zoom, TALL);
      expect((at.y - cam.y) * zoom + v.h, where).toBeLessThan(2 * v.h - foot);
    }
  });
});

describe('the pull back', () => {
  it('is none for a door that already shows, and stops while the hero is large enough to steer', () => {
    const near: DoorMark = { x: 0, y: -300, icon: '', sign: 'hall', size: 1 };
    expect(doorZoom([near], SIGHTS[0][2], TALL)).toBe(1);
    expect(doorZoom([{ ...near, x: 5000 }], SIGHTS[0][2], TALL)).toBe(MIN_ZOOM);
  });

  it('draws a sign at one size on screen whatever the zoom', () => {
    const marks = doors(false, false);
    const sizes = marks.map(() => ({ w: 340, h: TALL }));
    const spot = (zoom: number) => signSpots(marks, sizes, { x: 0, y: 0 }, SIGHTS[0][2], zoom)[0].scale * zoom;
    expect(spot(0.6)).toBeCloseTo(spot(1), 6);
  });
});
