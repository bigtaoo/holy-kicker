import { describe, expect, it } from 'vitest';
import { fitScale, poseSplit, rowCentres, WIDE_GAP, WIDE_PAD, WIDE_ROW_H, WIDE_SPREAD, wideBand, widePlan } from './resultsLayout';

describe('results landscape layout', () => {
  it('puts two columns side by side with the taller one filling its band and the shorter centred in it', () => {
    const p = widePlan(840, [400, 300, 100], [200]);
    expect(p.w).toBe(2 * 840 + 3 * WIDE_PAD);
    expect(p.leftX).toBe(-p.rightX);
    expect(p.rightX - p.leftX).toBe(840 + WIDE_PAD);
    const band = 400 + 300 + 100 + 2 * WIDE_GAP;
    expect(p.bottom - p.top).toBe(band);
    expect(p.left).toEqual([p.top, p.top + 400 + WIDE_GAP, p.top + 700 + 2 * WIDE_GAP]);
    expect(p.right[0]).toBe(p.top + (band - 200) / 2);
  });

  it('spreads a shorter column down the band, up to the widest gap, centred in what is left', () => {
    // two parts with room for a 100 gap: header at the top, the next chapter at the foot
    const fill = widePlan(840, [500, 250], [400, 250, 100]);
    const band = 750 + 2 * WIDE_GAP;
    expect(fill.left[0]).toBe(fill.top);
    expect(fill.left[1] + 250).toBe(fill.top + band);
    // a lot of room: the gap stops at WIDE_SPREAD and the stack sits in the middle
    const wide = widePlan(840, [200, 200], [1200]);
    expect(wide.left[1] - wide.left[0] - 200).toBe(WIDE_SPREAD);
    expect(wide.left[0] - wide.top).toBe(wide.bottom - (wide.left[1] + 200));
  });

  it('keeps the panel centred on the origin with the button row inside its foot', () => {
    const p = widePlan(840, [600], [900, 120]);
    expect(p.top).toBe(-p.h / 2 + WIDE_PAD);
    expect(p.ruleY).toBeGreaterThan(p.bottom);
    expect(p.rowY + WIDE_ROW_H / 2).toBe(p.h / 2);
  });

  it('centres a row of buttons on 0, in order', () => {
    expect(rowCentres([450, 450, 640], 30)).toEqual([-575, -95, 480]);
    expect(rowCentres([640], 30)).toEqual([0]);
  });

  it('shrinks a panel to the frame but never grows it', () => {
    expect(fitScale(1000, 500, 2560, 1440, 40)).toBe(1);
    expect(fitScale(1890, 1500, 2560, 1440, 40)).toBeCloseTo(1360 / 1500);
  });

  it('offers the band left between the margins, the pads and the button row', () => {
    expect(wideBand(1440, 40)).toBe(1440 - 80 - WIDE_PAD * 1.5 - WIDE_ROW_H);
  });

  it('keeps the last parts under the monk only where the right column would overflow the frame', () => {
    // everything fits on the right: the stage is the left column, as tall as the right one
    expect(poseSplit(300, [200, 200], 1000, 370, 430)).toEqual({ keep: 0, stageH: 730 });
    // too tall for the band: the last part stays under the stage, which fills the band with it
    const rest = [400, 150, 360, 250];
    const { keep, stageH } = poseSplit(450, rest, 1065, 335, 430);
    expect(keep).toBe(1);
    expect(stageH + rest[3] + WIDE_GAP).toBe(1065);
    // a short frame never squeezes the monk: the lowest split wins and the panel shrinks instead
    expect(poseSplit(300, [500, 500], 600, 370, 430)).toEqual({ keep: 0, stageH: 1030 });
  });
});
