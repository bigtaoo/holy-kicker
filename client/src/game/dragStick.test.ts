import { describe, expect, it } from 'vitest';
import { CLICK_MS, DragStick, TAP_MS, fixedStickAt } from './dragStick';

describe('DragStick', () => {
  it('is idle until a finger goes down', () => {
    const s = new DragStick(100);
    expect(s.read()).toEqual({ x: 0, y: 0 });
    expect(s.origin()).toBeNull();
  });

  it('measures the drag from where the finger went down', () => {
    const s = new DragStick(100);
    s.down(1, 200, 300);
    s.move(1, 250, 300);
    expect(s.read()).toEqual({ x: 0.5, y: 0 });
    expect(s.origin()).toEqual({ x: 200, y: 300 });
  });

  it('clamps to unit length and ignores the dead zone', () => {
    const s = new DragStick(100, 0.2);
    s.down(1, 0, 0);
    s.move(1, 300, 400);
    expect(Math.hypot(s.read().x, s.read().y)).toBeCloseTo(1);
    s.move(1, 10, 0);
    expect(s.read()).toEqual({ x: 0, y: 0 });
  });

  it("kicks at once on the kick's ring and never takes the stick there", () => {
    const s = new DragStick(100);
    let ring: { x: number; y: number; r: number } | null = { x: 900, y: 1700, r: 110 };
    s.kickAt = () => ring;
    s.down(1, 950, 1720);
    expect(s.taps).toBe(1);
    expect(s.origin()).toBeNull();
    s.move(1, 700, 1500);
    expect(s.read()).toEqual({ x: 0, y: 0 });
    s.up(1);
    expect(s.taps).toBe(1);
    // a held tap there kicks too: no hurry, no dead zone
    s.down(2, 900, 1700);
    expect(s.taps).toBe(2);
    // with the ring hidden the spot is plain ground again
    ring = null;
    s.down(3, 900, 1700);
    expect(s.origin()).toEqual({ x: 900, y: 1700 });
    expect(s.taps).toBe(2);
  });

  it('takes a quick tap of a second finger as the kick while the stick is held', () => {
    let now = 0;
    const s = new DragStick(100, 0.12, () => now);
    s.down(1, 200, 1500);
    s.move(1, 260, 1500);
    s.down(2, 800, 600);
    now += TAP_MS - 1;
    s.up(2);
    expect(s.taps).toBe(1);
    expect(s.read()).toEqual({ x: 0.6, y: 0 });
    // a slow second finger is no kick
    s.down(3, 800, 600);
    now += TAP_MS + 1;
    s.up(3);
    expect(s.taps).toBe(1);
  });

  it('follows only the first finger and resets on release', () => {
    const s = new DragStick(100);
    s.down(1, 0, 0);
    s.down(2, 500, 500);
    s.move(2, 600, 500);
    expect(s.read()).toEqual({ x: 0, y: 0 });
    s.move(1, 0, 100);
    s.up(2);
    expect(s.read()).toEqual({ x: 0, y: 1 });
    s.up(1);
    expect(s.read()).toEqual({ x: 0, y: 0 });
    expect(s.origin()).toBeNull();
  });

  it('takes an unhurried mouse click as the kick, and a quick one while the mouse moves, but no drag', () => {
    const c = { t: 0 };
    const s = new DragStick(100, 0.12, () => c.t);
    const click = (held: number, to: number, mouse: boolean) => {
      const before = s.taps;
      s.down(1, 0, 0, mouse);
      s.move(1, to, 0);
      c.t += held;
      s.up(1);
      return s.taps - before;
    };
    expect(click(CLICK_MS - 1, 0, true)).toBe(1);
    expect(click(CLICK_MS + 1, 0, true)).toBe(0);
    // the mouse steers as it moves, so a click on the way is still a click; a held one is a drag
    expect(click(TAP_MS - 1, 80, true)).toBe(1);
    expect(click(TAP_MS + 1, 80, true)).toBe(0);
    // a finger's rules stay as they were, also after a mouse
    expect(click(TAP_MS + 1, 0, false)).toBe(0);
    expect(click(TAP_MS - 1, 80, false)).toBe(0);
  });

  it('counts a quick tap that stays in the dead zone, not a slow press or a drag', () => {
    let now = 0;
    const s = new DragStick(100, 0.2, () => now);
    s.down(1, 0, 0);
    now = TAP_MS - 50;
    s.up(1);
    expect(s.taps).toBe(1);
    s.down(1, 0, 0);
    now += TAP_MS + 10;
    s.up(1);
    expect(s.taps).toBe(1);
    s.down(1, 0, 0);
    s.move(1, 80, 0);
    s.move(1, 0, 0);
    now += 20;
    s.up(1);
    expect(s.taps).toBe(1);
  });

  describe('fixed', () => {
    const clock = () => {
      const c = { t: 0, now: () => c.t };
      return c;
    };

    it('sits under the right thumb in portrait, the left in landscape, mirrored for a left hand', () => {
      expect(fixedStickAt(400, 800, 'right', 70).x).toBeGreaterThan(200);
      expect(fixedStickAt(400, 800, 'left', 70).x).toBeLessThan(200);
      expect(fixedStickAt(1000, 600, 'right', 70).x).toBeLessThan(500);
      expect(fixedStickAt(1000, 600, 'left', 70).x).toBeGreaterThan(500);
      const f = fixedStickAt(400, 800, 'right', 70);
      expect(f.y).toBeGreaterThan(600);
      expect(f.y + 70).toBeLessThan(800);
    });

    it('measures from its own centre, leaning the way the thumb landed', () => {
      const s = new DragStick(100);
      s.fixed = { x: 300, y: 700, zone: 200 };
      expect(s.base()).toEqual({ x: 300, y: 700 });
      expect(s.origin()).toBeNull();
      s.down(1, 350, 700);
      expect(s.origin()).toEqual({ x: 300, y: 700 });
      expect(s.read()).toEqual({ x: 0.5, y: 0 });
      s.up(1);
      expect(s.read()).toEqual({ x: 0, y: 0 });
    });

    it('takes a quick touch outside its zone as a tap, also while the stick is held', () => {
      const c = clock();
      const s = new DragStick(100, 0.12, c.now);
      s.fixed = { x: 300, y: 700, zone: 200 };
      s.down(1, 320, 690);
      s.move(1, 400, 700);
      s.down(2, 50, 100);
      expect(s.presses).toBe(1);
      c.t = TAP_MS - 1;
      s.up(2);
      expect(s.taps).toBe(1);
      expect(s.read().x).toBeCloseTo(1);
      // a long press outside is no tap
      s.down(3, 50, 100);
      c.t += TAP_MS + 1;
      s.up(3);
      expect(s.taps).toBe(1);
    });
  });
});
