import { describe, expect, it } from 'vitest';
import { chestPose, HAUL, haulBurstAt, haulCuesBetween, haulPlan, lidPose, rowPose } from './haulCeremony';
import { haulChest } from './economyBits';
import { jiggleAt } from '../motion/ease';
import { REVEALED } from '../results/resultsReveal';

const chest = haulPlan({ chest: true, lines: 2, tiers: [4, 1] });
const patrol = haulPlan({ chest: false, lines: 1, tiers: [] });

describe('haulPlan', () => {
  it('opens the chest, then the box, then sends the rows out one by one, the gear turning as it lands', () => {
    expect(chest.pop).toBeCloseTo(HAUL.drop + HAUL.shake);
    expect(chest.box).toBeGreaterThan(chest.pop ?? 0);
    expect(chest.rows).toHaveLength(4);
    expect(chest.rows[1] - chest.rows[0]).toBeCloseTo(HAUL.step);
    expect(chest.flips).toHaveLength(2);
    expect(chest.flips[0]).toBeGreaterThan(chest.rows[2]);
    expect(chest.end).toBeLessThan(2);
    expect(chest.end).toBeLessThan(REVEALED);
  });

  it('a patrol has no chest: its box is up at once', () => {
    expect(patrol.pop).toBeNull();
    expect(patrol.box).toBe(0);
    expect(patrol.end).toBeLessThan(0.6);
  });

  it('keeps a long haul within the cap', () => {
    const big = haulPlan({ chest: true, lines: 3, tiers: Array(30).fill(0) });
    expect(big.rows.at(-1)! - big.rows[0]).toBeLessThanOrEqual(HAUL.cap + 1e-9);
  });
});

describe('the chest', () => {
  it('drops in, shakes harder towards the pop, squashes, then stretches and dissolves', () => {
    expect(chestPose(0, chest).sx).toBeCloseTo(0.4);
    const early = Math.max(...[0.2, 0.25, 0.3].map((a) => Math.abs(chestPose(a, chest).rot)));
    const late = Math.max(...[0.5, 0.55, 0.6].map((a) => Math.abs(chestPose(a, chest).rot)));
    expect(late).toBeGreaterThan(early);
    expect(chestPose((chest.pop ?? 0) - 0.01, chest).sy).toBeLessThan(0.9);
    expect(chestPose((chest.pop ?? 0) + 0.02, chest).sy).toBeGreaterThan(1.1);
    expect(chestPose(REVEALED, chest).alpha).toBe(0);
  });

  it('its lid sits on it until the pop, flies up and is gone', () => {
    expect(lidPose(0.3, chest)).toEqual({ dx: 0, dy: 0, rot: 0, alpha: 1 });
    const fly = lidPose((chest.pop ?? 0) + HAUL.lid * 0.4, chest)!;
    expect(fly.dy).toBeLessThan(-150);
    expect(fly.dx).toBeGreaterThan(0);
    expect(lidPose(REVEALED, chest)).toBeNull();
  });

  it('bursts only around the pop, and never for a patrol', () => {
    expect(haulBurstAt(0.3, chest)).toBeNull();
    expect(haulBurstAt((chest.pop ?? 0) + HAUL.burst / 2, chest)).toBeCloseTo(0.5);
    expect(haulBurstAt(REVEALED, chest)).toBeNull();
    expect(haulBurstAt(0.1, patrol)).toBeNull();
  });
});

describe('rows and sounds', () => {
  it('a row flies out past its place and settles there at full size', () => {
    const before = rowPose(0.5, 1);
    expect(before.k).toBeCloseTo(0);
    expect([before.scale, before.alpha]).toEqual([0.35, 0]);
    const over = Math.max(...[0.6, 0.7, 0.8].map((k) => rowPose(1 + k * HAUL.fly, 1).k));
    expect(over).toBeGreaterThan(1);
    expect(rowPose(REVEALED, 1)).toEqual({ k: 1, scale: 1, alpha: 1 });
  });

  it('plays the pop, the coins, the first turn and a fine piece once each', () => {
    const cues: string[] = [];
    for (let a = -1 / 60; a < chest.end + 0.1; a += 1 / 60) cues.push(...haulCuesBetween(chest, a, a + 1 / 60));
    expect(cues.sort()).toEqual(['chest', 'coin', 'deal', 'levelUp']);
    expect(haulCuesBetween(patrol, -1, 0.01)).toEqual(['uiOpen']);
    expect(haulCuesBetween(haulPlan({ chest: true, lines: 0, tiers: [1] }), -1, REVEALED)).toEqual(['chest', 'deal']);
  });

  it('knows the chest from what the lobby reported', () => {
    expect(haulChest({ item: 'chest', kind: 'ad' })).toBe('chest_ad');
    expect(haulChest({ item: 'chest', kind: 'copper' })).toBe('chest');
    expect(haulChest({ what: 'gift', n: 2 })).toBe('chest_free');
    expect(haulChest({ what: 'progressChest' })).toBe('chest');
    expect(haulChest({ what: 'patrol' })).toBeNull();
    expect(haulChest({ item: 'patrol', pay: 'ad' })).toBeNull();
  });
});

describe('jiggleAt', () => {
  it('jiggles a moment, then rests until the next cycle', () => {
    expect(jiggleAt(0)).toEqual({ rot: 0, hop: 0 });
    expect(jiggleAt(0.25).hop).toBeCloseTo(16);
    expect(Math.abs(jiggleAt(0.1).rot)).toBeGreaterThan(0.01);
    expect(jiggleAt(1.5)).toEqual({ rot: 0, hop: 0 });
    expect(jiggleAt(2.6 + 0.25).hop).toBeCloseTo(16);
  });
});
