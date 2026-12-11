import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Container } from 'pixi.js';
import { LIFT_SCALE, LIFT_Y, focusMark, keyChip, liftPose } from './cardFocus';
import { setMotionInstant } from '../motion/policy';
import { renderOnce } from '../../testkit/double';

let clock = 0;

/** Draws `node` at 60 frames a second for `s` seconds of the fake clock. */
function frames(node: Container, s: number): void {
  for (let i = 0; i < Math.round(s * 60); i++) {
    clock += 1000 / 60;
    renderOnce(node);
  }
}

describe('the card focus', () => {
  beforeEach(() => {
    clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    setMotionInstant(false);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    setMotionInstant(null);
  });

  it('lifts a card up towards the player and a little larger', () => {
    expect(liftPose(0).y).toBeCloseTo(0);
    expect(liftPose(0).scale).toBe(1);
    expect(liftPose(1)).toEqual({ y: -LIFT_Y, scale: 1 + LIFT_SCALE });
  });

  it('springs a paper card up into focus with its gold-leaf edge, and back down out of it', () => {
    const lift = new Container();
    const focus = focusMark(lift, 900, 330, 28);
    expect(focus.ring.visible).toBe(false);
    focus.set(true);
    frames(lift, 0.05);
    expect(lift.y).toBeLessThan(0);
    expect(focus.ring.visible).toBe(true);
    frames(lift, 1);
    expect(lift.y).toBeCloseTo(-LIFT_Y, 1);
    expect(lift.scale.x).toBeCloseTo(1 + LIFT_SCALE, 3);
    expect(focus.ring.alpha).toBeCloseTo(1, 2);
    // asking again starts nothing
    focus.set(true);
    expect(lift.onRender).toBeNull();
    focus.set(false);
    frames(lift, 1);
    expect(lift.y).toBeCloseTo(0, 1);
    expect(focus.ring.visible).toBe(false);
  });

  it('holds a card frozen mid-spring where it stands, its edge gone, deaf to later focus', () => {
    const lift = new Container();
    const focus = focusMark(lift, 900, 330, 28);
    focus.set(true);
    frames(lift, 0.05);
    const y = lift.y;
    expect(y).toBeLessThan(0);
    focus.freeze();
    expect(focus.ring.visible).toBe(false);
    frames(lift, 1);
    expect(lift.y).toBe(y);
    expect(lift.onRender).toBeNull();
    focus.set(false);
    focus.set(true);
    frames(lift, 1);
    expect(lift.y).toBe(y);
    expect(focus.ring.visible).toBe(false);
  });

  it('jumps into focus under still motion', () => {
    setMotionInstant(true);
    const lift = new Container();
    const focus = focusMark(lift, 900, 330, 28);
    focus.set(true);
    expect(lift.y).toBe(-LIFT_Y);
    expect(focus.ring.visible).toBe(true);
  });

  it("puts the key on the card's upper left corner", () => {
    const chip = keyChip(2, 900, 330);
    expect(chip.position.x).toBe(-450 + 8);
    expect(chip.position.y).toBe(-165 + 8);
  });
});
