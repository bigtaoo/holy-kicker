import { describe, expect, it } from 'vitest';
import { CARD_LOCK, CARD_RISE_Y, DEAL_END, cardPose, cardsSettled, dealStart, headingPose, lightAt, rimPoints, shadeIn } from './cardGate';

describe('cardPose', () => {
  it('rises the cards in one after another after the shade, fading in, locked', () => {
    expect(cardPose(0, 0)).toMatchObject({ alpha: 0, locked: true, light: 0, rim: 0, scale: 1 });
    expect(cardPose(0, 0).y).toBeCloseTo(CARD_RISE_Y);
    // the shade is mostly down before the first card moves
    expect(shadeIn(dealStart(0))).toBeGreaterThan(0.7);
    // the lower card is still further down than the upper one
    expect(cardPose(0.2, 2).y).toBeGreaterThan(cardPose(0.2, 0).y);
    expect(cardPose(DEAL_END, 2)).toMatchObject({ y: 0, alpha: 1, locked: true });
  });

  it('fades a card in over its rise instead of snapping it on', () => {
    const mid = cardPose(dealStart(0) + 0.06, 0).alpha;
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(0.95);
  });

  it('settles with a light overshoot, never a bounce', () => {
    let least = CARD_RISE_Y;
    for (let a = 0; a < DEAL_END; a += 0.005) least = Math.min(least, cardPose(a, 0).y);
    expect(least).toBeLessThan(0);
    expect(least).toBeGreaterThan(-CARD_RISE_Y * 0.08);
  });

  it('keeps every card deaf to taps for the whole lock, then lights them one by one', () => {
    for (let i = 0; i < 4; i++) expect(cardPose(CARD_LOCK - 0.01, i).locked).toBe(true);
    expect(cardPose(CARD_LOCK, 0)).toMatchObject({ locked: false, rim: 1, rimAlpha: 1 });
    expect(cardPose(CARD_LOCK, 1).locked).toBe(true);
    expect(lightAt(1)).toBeGreaterThan(lightAt(0));
    expect(cardPose(lightAt(2), 2)).toMatchObject({ locked: false, rim: 1 });
    // each rim closes just as its card lights
    expect(cardPose(lightAt(1) - 0.01, 1).rim).toBeLessThan(1);
    expect(cardPose(lightAt(1) - 0.01, 1).rim).toBeGreaterThan(0.9);
  });

  it('pops and lets the rim fade once lit, then settles', () => {
    expect(cardPose(CARD_LOCK + 0.08, 0).scale).toBeGreaterThan(1);
    expect(cardPose(CARD_LOCK + 0.08, 0).light).toBeGreaterThan(0.5);
    expect(cardsSettled(CARD_LOCK + 0.08, 3)).toBe(false);
    expect(cardsSettled(lightAt(2) + 0.2, 3)).toBe(true);
    expect(cardPose(lightAt(2) + 0.2, 2)).toMatchObject({ scale: 1, rimAlpha: 0, light: 1 });
  });
});

describe('the heading', () => {
  it('drops in and fades, the hint just after it', () => {
    expect(headingPose(0)).toMatchObject({ alpha: 0 });
    expect(headingPose(0).y).toBeLessThan(0);
    expect(headingPose(0.1).alpha).toBeGreaterThan(headingPose(0.1, true).alpha);
    expect(headingPose(1)).toEqual({ y: 0, alpha: 1 });
    expect(headingPose(1, true)).toEqual({ y: 0, alpha: 1 });
  });

  it('lies in place at once when told the end', () => {
    expect(headingPose(Infinity)).toEqual({ y: 0, alpha: 1 });
    expect(shadeIn(Infinity)).toBe(1);
    expect(cardPose(Infinity, 3)).toMatchObject({ y: 0, alpha: 1, rotation: 0, scale: 1, light: 1 });
  });
});

describe('rimPoints', () => {
  const length = (p: number[]) => {
    let sum = 0;
    for (let i = 2; i < p.length; i += 2) sum += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    return sum;
  };

  it('starts at the middle of the top edge and runs clockwise', () => {
    const p = rimPoints(400, 200, 20, 0.1);
    expect(p.slice(0, 2)).toEqual([0, -100]);
    expect(p[p.length - 2]).toBeGreaterThan(0);
    expect(p[p.length - 1]).toBeCloseTo(-100);
  });

  it('closes the whole outline at 1, and grows with the share', () => {
    const full = rimPoints(400, 200, 20, 1);
    expect(full[full.length - 2]).toBeCloseTo(0);
    expect(full[full.length - 1]).toBeCloseTo(-100);
    // a rounded box is a little shorter than its square corners
    expect(length(full)).toBeLessThan(1200);
    expect(length(full)).toBeGreaterThan(1150);
    expect(length(rimPoints(400, 200, 20, 0.5))).toBeCloseTo(length(full) / 2, 0);
    expect(rimPoints(400, 200, 20, 0)).toEqual([0, -100]);
  });
});

describe('the deal', () => {
  it('starts each card later, leaning to alternate sides, and lands it upright', () => {
    expect(dealStart(1)).toBeGreaterThan(dealStart(0));
    expect(Math.sign(cardPose(dealStart(0), 0).rotation)).toBe(-Math.sign(cardPose(dealStart(1), 1).rotation));
    const landed = cardPose(DEAL_END, 2);
    expect(landed.y).toBeCloseTo(0);
    expect(landed.rotation).toBeCloseTo(0);
  });

  it('is in place before the lock opens', () => {
    expect(DEAL_END).toBeLessThanOrEqual(CARD_LOCK + 0.1);
    for (let i = 0; i < 3; i++) expect(cardPose(CARD_LOCK, i).y).toBeCloseTo(0, 0);
  });
});
