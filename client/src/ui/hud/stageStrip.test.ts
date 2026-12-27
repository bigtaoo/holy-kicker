import { STAGE } from '@hk/engine/stage';
import { describe, expect, it } from 'vitest';
import { endsOnStrip, stripFoot, stripPlan, type Box, type StageReward } from './stageStrip';

const FRAMES = [
  ['a 9:16 phone', { w: 1080, h: 1920 }],
  ['a tall phone', { w: 1080, h: 2338 }],
  ['a 3:4 window', { w: 1440, h: 1920 }],
  ['a 16:9 window', { w: 2560, h: 1440 }],
  ['a 4:3 tablet on its side', { w: 2560, h: 1920 }],
] as const;
/** A lone copper; copper, a chest and two drops; the same with long numbers and three drops. */
const ROWS = [[260], [300, 625, 128, 128], [340, 720, 128, 128, 128]];
/** The rewards' numbers are drawn at 64 units (stageStripView.ts CHIP) and must stay at 48 (CLAUDE.md). */
const READABLE = 48 / 64;

const left = (b: Box) => b.x - b.w / 2;
const right = (b: Box) => b.x + b.w / 2;
const top = (b: Box) => b.y - b.h / 2;
const bottom = (b: Box) => b.y + b.h / 2;

describe.each(FRAMES)("a won stage's strip on %s", (_, f) => {
  it.each(ROWS.map((r) => [r.length, r] as const))('keeps %i rewards on the slip and everything on the screen', (_n, widths) => {
    const p = stripPlan(f, widths, 'right');
    for (const b of [p.slip, p.next, p.lobby]) {
      expect(left(b)).toBeGreaterThanOrEqual(24);
      expect(right(b)).toBeLessThanOrEqual(f.w - 24);
      expect(bottom(b)).toBeLessThanOrEqual(f.h - 24);
    }
    expect(bottom(p.slip)).toBeLessThan(top(p.next));
    expect(right(p.lobby)).toBeLessThan(left(p.next));
    expect(p.scale).toBeGreaterThanOrEqual(READABLE);
    p.items.forEach(({ x, y }, i) => {
      const half = (widths[i] * p.scale) / 2;
      expect(x - half).toBeGreaterThan(left(p.slip));
      expect(x + half).toBeLessThan(right(p.slip));
      expect(y - 62 * p.scale).toBeGreaterThan(top(p.slip));
      expect(y + 62 * p.scale).toBeLessThan(bottom(p.slip));
      if (i === 0) return;
      const before = p.items[i - 1];
      if (before.y === y) expect(x - half).toBeGreaterThan(before.x + (widths[i - 1] * p.scale) / 2);
      else expect(y - before.y).toBeGreaterThan(120 * p.scale);
    });
  });

  it('covers no more of the foot than it says, and leaves the hall most of the height', () => {
    const p = stripPlan(f, ROWS[2], 'right');
    const foot = stripFoot(f);
    expect(f.h - top(p.slip)).toBeLessThanOrEqual(foot);
    expect(f.h - (p.stars.y - p.stars.size / 2)).toBeLessThanOrEqual(foot);
    expect(foot).toBeLessThan(f.h * 0.35);
  });

  it('clears the stars of the rewards, and swaps the buttons for a left hand', () => {
    const p = stripPlan(f, ROWS[1], 'right');
    // three stars side by side, over the row or left of it
    const beside = p.items[0].x - (ROWS[1][0] * p.scale) / 2 - (p.stars.x + 1.7 * p.stars.size);
    const under = p.items[0].y - 50 - (p.stars.y + p.stars.size / 2);
    expect(Math.max(beside, under)).toBeGreaterThanOrEqual(0);
    const l = stripPlan(f, ROWS[1], 'left');
    expect(right(l.next)).toBeLessThan(left(l.lobby));
    expect(l.slip).toEqual(p.slip);
  });
});

describe('which won stages end on the strip', () => {
  const reward: StageReward = { stars: 2, copper: 10, drops: [], chest: false };

  it('is each but the last of a chapter, one that opens something new, and one with nothing to show', () => {
    expect(Array.from({ length: STAGE.count }, (_, i) => endsOnStrip(i + 1, reward))).toEqual([true, true, true, true, false]);
    expect(endsOnStrip(1, { ...reward, opens: true })).toBe(false);
    expect(endsOnStrip(1, null)).toBe(false);
  });
});
