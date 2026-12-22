import { describe, expect, it } from 'vitest';
import { computeViewport } from '../../game/viewport';
import { LEFT_HAND_SHIFT, bannerY, cardSpots, cardWidth, cardsInRow, hudRows, sideX, stripUnderBar, subtitleY } from './hudLayout';
import { uiFrame } from '../layout/uiLayout';

describe('hud layout', () => {
  it('keeps the portrait rows on a phone and a desktop column', () => {
    for (const [w, h] of [[390, 844], [1600, 900]]) {
      const rows = hudRows(uiFrame(computeViewport(w, h)));
      expect(rows).toEqual({ wide: false, waveY: 300, buttonsY: 300, bossTop: 150, plateY: 780 });
      expect(stripUnderBar(uiFrame(computeViewport(w, h)))).toBe(true);
    }
  });

  it('raises the rows into the corners of a landscape run', () => {
    for (const [w, h] of [[1600, 900], [1440, 900], [1100, 574]]) {
      const rows = hudRows(uiFrame(computeViewport(w, h, true)));
      expect(rows.wide).toBe(true);
      expect(rows.waveY).toBeLessThan(300);
      expect(rows.bossTop).toBeGreaterThan(rows.waveY);
      expect(stripUnderBar(uiFrame(computeViewport(w, h, true)))).toBe(false);
    }
  });

  it('says things over the monk and under him, not on him', () => {
    for (const [w, h, wide] of [[390, 844, false], [390, 693, false], [1280, 720, true], [1024, 768, true]] as const) {
      const f = uiFrame(computeViewport(w, h, wide));
      // a wave with its elite warning: 96 px, then 64
      const y = bannerY(f, 48, 152);
      expect(y + 152).toBeLessThanOrEqual(f.h / 2 - 200);
      expect(y - 48).toBeGreaterThanOrEqual(hudRows(f).wide ? 250 : 380);
      expect(subtitleY(f)).toBeGreaterThan(f.h / 2 + 100);
      // more lines than fit start at the top and run on down
      expect(bannerY(f, 48, 900) - 48).toBe(hudRows(f).wide ? 250 : 380);
    }
  });

  it('stacks the cards down the middle of a portrait frame', () => {
    const f = { w: 1080, h: 1920 };
    expect(cardSpots(f, 3, 960, 330, 44, 600)).toEqual([
      { x: 540, y: 765 },
      { x: 540, y: 1139 },
      { x: 540, y: 1513 },
    ]);
  });

  it('narrows the cards to fit their row on a landscape frame too short for their column', () => {
    const f = uiFrame(computeViewport(1440, 900, true));
    const w = cardWidth(f, 3, 960, 44, 1738);
    expect(w).toBeLessThan(960);
    expect(cardsInRow(f, 3, w, 44)).toBe(true);
    const spots = cardSpots(f, 3, w, 330, 44, 700);
    expect(spots.map((s) => s.y)).toEqual([865, 865, 865]);
    expect(spots[1].x).toBeCloseTo(f.w / 2);
    expect(spots[0].x - w / 2).toBeGreaterThan(0);
    expect(spots[2].x + w / 2).toBeLessThan(f.w);
  });

  it('stacks the cards in the column on a landscape frame too narrow for the row (a 4:3 tablet)', () => {
    const f = uiFrame(computeViewport(1024, 768, true));
    expect(cardsInRow(f, 3, 960, 44)).toBe(false);
    expect(cardsInRow(f, 2, 960, 44)).toBe(true);
    expect(cardSpots(f, 3, 960, 330, 44, 600).map((s) => s.x)).toEqual([1280, 1280, 1280]);
    // the column fits its 1920 units of height, so it keeps its size
    expect(cardWidth(f, 3, 960, 44, 1738)).toBe(960);
    expect(cardWidth(uiFrame(computeViewport(1080, 1920)), 3, 960, 44, 1738)).toBe(960);
  });

  it('swaps the run buttons corner for a left hand, the column clear of them', () => {
    const f = { w: 1080 };
    expect(sideX(f, 990, 'right')).toBe(990);
    expect(sideX(f, 990, 'left')).toBe(90);
    // the fast button's left edge (its centre 230, 120 wide) stays left of the moved column
    expect(sideX(f, 1080 - 230, 'left') + 60).toBeLessThan(40 + LEFT_HAND_SHIFT);
  });
});
