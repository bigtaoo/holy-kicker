import { describe, expect, it } from 'vitest';
import {
  PICK_DROP, PICK_HOLD, PICK_OUT, PICK_TIME, STAMP_DROP, STAMP_IMPACT, STAMP_END, STAMP_FROM, STAMP_SETTLED,
  landsBetween, pickPose, stampPose,
} from './sealTimeline';

describe('the seal stamp', () => {
  it('falls from 1.6 times its size, unseen at first, and lands at its own size', () => {
    const start = stampPose(0);
    expect(start.scaleX).toBe(STAMP_FROM);
    expect(start.scaleY).toBe(STAMP_FROM);
    expect(start.alpha).toBe(0);
    expect(start.landed).toBe(false);
    const land = stampPose(STAMP_DROP);
    expect(land.landed).toBe(true);
    expect(land.alpha).toBe(1);
    // squashed wide and flat at the impact
    expect(land.scaleX).toBeGreaterThan(1);
    expect(land.scaleY).toBeLessThan(1);
  });

  it('shrinks all the way down without ever growing again', () => {
    let last = Infinity;
    for (let t = 0; t < STAMP_DROP; t += 0.005) {
      const s = stampPose(t).scaleY;
      expect(s).toBeLessThanOrEqual(last);
      last = s;
    }
  });

  it('squashes once and settles without a bounce', () => {
    let wide = Infinity;
    for (let t = STAMP_DROP; t <= STAMP_SETTLED + 0.05; t += 0.005) {
      const p = stampPose(t);
      expect(p.scaleX).toBeGreaterThanOrEqual(1);
      expect(p.scaleY).toBeLessThanOrEqual(1);
      expect(p.scaleX).toBeLessThanOrEqual(wide);
      wide = p.scaleX;
    }
    const still = stampPose(STAMP_SETTLED);
    expect(still.scaleX).toBeCloseTo(1, 9);
    expect(still.scaleY).toBeCloseTo(1, 9);
  });

  it('throws its impact lines only from the landing until they are gone', () => {
    expect(stampPose(STAMP_DROP - 0.001).impact).toBeNull();
    expect(stampPose(STAMP_DROP).impact).toBe(0);
    expect(stampPose(STAMP_DROP + STAMP_IMPACT / 2).impact).toBeCloseTo(0.5);
    expect(stampPose(STAMP_DROP + STAMP_IMPACT).impact).toBeNull();
    expect(STAMP_END).toBeCloseTo(STAMP_DROP + STAMP_IMPACT);
  });

  it('thumps once, in the step that crosses the landing', () => {
    expect(landsBetween(-1, 0)).toBe(false);
    expect(landsBetween(0, STAMP_DROP)).toBe(true);
    expect(landsBetween(STAMP_DROP, STAMP_DROP + 0.1)).toBe(false);
    expect(landsBetween(-1, 1)).toBe(true);
  });
});

describe('the paper pick', () => {
  it('lasts exactly as long as the old pick, so nothing that waits on it waits longer', () => {
    expect(PICK_TIME).toBe(0.18 + 0.14);
    expect(PICK_HOLD).toBeGreaterThan(STAMP_SETTLED);
    expect(PICK_HOLD).toBeLessThan(PICK_TIME);
  });

  it('starts with everything in place', () => {
    expect(pickPose(0)).toEqual({ restY: 0, restAlpha: 1, backAlpha: 1, chosenAlpha: 1, chosenScale: 1 });
  });

  it('drops the others and the shade away by PICK_OUT, speeding up as they go', () => {
    expect(pickPose(PICK_OUT / 2).restY).toBeLessThan(PICK_DROP / 2);
    const out = pickPose(PICK_OUT);
    expect(out.restY).toBe(PICK_DROP);
    expect(out.restAlpha).toBe(0);
    expect(out.backAlpha).toBe(0);
    expect(out.chosenAlpha).toBe(1);
  });

  it('gives the card taken a little under the seal, then holds it until it fades out at the end', () => {
    expect(pickPose(STAMP_DROP).chosenScale).toBeLessThan(1);
    expect(pickPose(STAMP_DROP).chosenScale).toBeGreaterThan(0.95);
    expect(pickPose(STAMP_SETTLED).chosenScale).toBe(1);
    expect(pickPose(PICK_HOLD).chosenAlpha).toBe(1);
    expect(pickPose((PICK_HOLD + PICK_TIME) / 2).chosenAlpha).toBeCloseTo(0.5);
    expect(pickPose(PICK_TIME).chosenAlpha).toBe(0);
  });
});
