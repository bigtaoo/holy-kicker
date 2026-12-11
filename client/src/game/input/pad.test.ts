import { describe, expect, it } from 'vitest';
import { padSnap as pad } from '../../testkit/pad';
import { padBinds } from './bindings';
import { PadReader, REPEAT_DELAY, REPEAT_EVERY, STICK_DEAD, snapOf, stickMove } from './pad';
import { double } from '../../testkit/double';

const codes = (keys: { code: string; repeat: boolean }[]) => keys.map((k) => (k.repeat ? `${k.code}*` : k.code));

describe('snapOf', () => {
  it('copies a Gamepad, an analog trigger pressed past half way', () => {
    const gp = { id: 'p', connected: true, axes: [0.5, -1],
      buttons: [{ pressed: true, value: 1 }, { pressed: false, value: 0.7 }, { pressed: false, value: 0.1 }] };
    expect(snapOf(double<Gamepad>(gp))).toEqual({ id: 'p', buttons: [true, true, false], axes: [0.5, -1] });
    expect(snapOf(null)).toBeNull();
    expect(snapOf(double<Gamepad>({ ...gp, connected: false }))).toBeNull();
  });
});

describe('stickMove', () => {
  it('rests inside the dead zone and reaches full length at the rim', () => {
    expect(stickMove([STICK_DEAD * 0.9, 0])).toEqual({ x: 0, y: 0 });
    expect(stickMove([1, 0]).x).toBeCloseTo(1);
    expect(stickMove([0, (1 + STICK_DEAD) / 2]).y).toBeCloseTo(0.5);
    expect(stickMove([])).toEqual({ x: 0, y: 0 });
  });
});

describe('PadReader', () => {
  it('moves by the stick and the D-pad together, at most unit length', () => {
    const r = new PadReader(padBinds(undefined));
    r.frame(pad([], 1, 0), 0);
    expect(r.move.x).toBeCloseTo(1);
    r.frame(pad([12], 1, 0), 16);
    expect(Math.hypot(r.move.x, r.move.y)).toBeCloseTo(1);
    expect(r.used).toBe(true);
    r.frame(null, 32);
    expect(r.move).toEqual({ x: 0, y: 0 });
  });

  it('sends a button once as its action key, the D-pad as arrows that repeat', () => {
    const r = new PadReader(padBinds(undefined));
    expect(codes(r.frame(pad([0]), 0))).toEqual(['Enter']);
    expect(r.frame(pad([0]), 16)).toEqual([]);
    expect(codes(r.frame(pad([1, 9, 2]), 32))).toEqual(['Escape', 'Space', 'KeyP']);
    expect(codes(r.frame(pad([13]), 48))).toEqual(['ArrowDown']);
    expect(r.frame(pad([13]), 48 + REPEAT_DELAY - 1)).toEqual([]);
    expect(codes(r.frame(pad([13]), 48 + REPEAT_DELAY))).toEqual(['ArrowDown*']);
    expect(codes(r.frame(pad([13]), 48 + REPEAT_DELAY + REPEAT_EVERY))).toEqual(['ArrowDown*']);
    expect(codes(r.frame(pad([15]), 1000))).toEqual(['ArrowRight']);
  });

  it('leans the stick into a direction press with a little give before letting go', () => {
    const r = new PadReader(padBinds(undefined));
    expect(r.frame(pad([], 0.4, 0), 0)).toEqual([]);
    expect(codes(r.frame(pad([], 0.7, 0), 16))).toEqual(['ArrowRight']);
    expect(r.frame(pad([], 0.4, 0), 32)).toEqual([]); // still held, not repeating yet
    expect(r.frame(pad([], 0.1, 0), 48)).toEqual([]);
    expect(codes(r.frame(pad([], 0, -0.9), 64))).toEqual(['ArrowUp']);
    expect(codes(r.frame(pad([], -0.9, 0.2), 80))).toEqual(['ArrowLeft']);
  });

  it('follows the bindings', () => {
    const r = new PadReader(padBinds({ kick: [0], ok: [2] }));
    expect(codes(r.frame(pad([0]), 0))).toEqual(['Space']);
    expect(codes(r.frame(pad([2]), 16))).toEqual(['Enter']);
  });

  it('hands fresh buttons to a capture and sends nothing then', () => {
    const r = new PadReader(padBinds(undefined));
    const got: number[] = [];
    expect(r.frame(pad([3, 13]), 0, (b) => got.push(b))).toEqual([]);
    expect(r.frame(pad([3, 13]), 16, (b) => got.push(b))).toEqual([]);
    expect(got).toEqual([3, 13]);
  });

  it('forgets everything held on reset', () => {
    const r = new PadReader(padBinds(undefined));
    r.frame(pad([0], 1, 0), 0);
    r.reset();
    expect(r.move).toEqual({ x: 0, y: 0 });
    expect(codes(r.frame(pad([0]), 16))).toEqual(['Enter']);
  });
});
