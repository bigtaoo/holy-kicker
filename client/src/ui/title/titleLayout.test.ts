import { describe, expect, it } from 'vitest';
import { BALL_FLIGHT, ballFlight, heroBox, logoBox, overlaps, taglineBox, titleLayout, titleStars, twinkle, type Box } from './titleLayout';

// Every frame shape the UI takes (ui/layout/uiLayout.ts): phones, a tall phone, the 3:4 portrait
// frame, a 16:9 and a 4:3 landscape one and a window wider than 16:9.
const FRAMES: [number, number][] = [[1080, 1920], [1080, 2340], [1440, 1920], [2560, 1440], [2560, 1920], [3072, 1440]];

const inside = (b: Box, w: number, h: number) => b.x - b.w / 2 >= 0 && b.x + b.w / 2 <= w && b.y - b.h / 2 >= 0 && b.y + b.h / 2 <= h;

describe('title layout', () => {
  for (const [w, h] of FRAMES) {
    it(`keeps every piece on a ${w}x${h} frame, none over another`, () => {
      const l = titleLayout(w, h);
      expect(l.wide).toBe(w > h);
      const boxes = { logo: logoBox(l), tagline: taglineBox(l), play: l.play, hero: heroBox(l) };
      for (const [name, b] of Object.entries(boxes)) expect(inside(b, w, h), name).toBe(true);
      const names = Object.keys(boxes) as (keyof typeof boxes)[];
      for (const a of names) for (const b of names) if (a < b) expect(overlaps(boxes[a], boxes[b]), `${a} over ${b}`).toBe(false);
      // under the eave, PLAY within reach and the monk big enough to read
      expect(logoBox(l).y - logoBox(l).h / 2).toBeGreaterThan(l.eave.depth);
      expect(l.hero.h).toBeGreaterThanOrEqual(500);
      expect(l.play.y + l.play.h / 2).toBeLessThanOrEqual(h - 60);
      // the lanterns hang clear of the logo
      for (const p of l.lanterns) expect(overlaps({ ...p, ...l.lantern }, logoBox(l))).toBe(false);
    });
  }

  it('puts the logo above PLAY in portrait and left of the monk in landscape', () => {
    const tall = titleLayout(1080, 1920);
    expect(tall.logo.y).toBeLessThan(tall.hero.y - tall.hero.h);
    expect(tall.play.y).toBeGreaterThan(tall.hero.y);
    const wide = titleLayout(2560, 1440);
    expect(wide.logo.x).toBeLessThan(wide.hero.x);
    expect(wide.play.x).toBe(wide.logo.x);
  });

  it('scatters the same stars every time, all in the sky', () => {
    const a = titleStars(1080, 1200, 40);
    expect(a).toEqual(titleStars(1080, 1200, 40));
    expect(a).toHaveLength(40);
    for (const [x, y, r] of a) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1080);
      expect(y).toBeLessThanOrEqual(1200);
      expect(r).toBeGreaterThanOrEqual(2);
      expect(r).toBeLessThanOrEqual(5);
    }
    for (let t = 0; t < 10; t += 0.37) {
      expect(twinkle(t, 1)).toBeGreaterThanOrEqual(0.35);
      expect(twinkle(t, 1)).toBeLessThanOrEqual(1);
    }
  });

  it('flies the kicked ball up and away, then lets it go', () => {
    expect(ballFlight(-0.1, 600)).toBeNull();
    expect(ballFlight(BALL_FLIGHT, 600)).toBeNull();
    const start = ballFlight(0, 600)!;
    expect(start).toMatchObject({ x: 0, y: -0, alpha: 1 });
    const mid = ballFlight(BALL_FLIGHT / 2, 600)!;
    const late = ballFlight(BALL_FLIGHT * 0.95, 600)!;
    expect(mid.x).toBeGreaterThan(0);
    expect(mid.y).toBeLessThan(0);
    expect(late.x).toBeGreaterThan(mid.x);
    expect(late.y).toBeLessThan(mid.y);
    expect(late.alpha).toBeLessThan(0.5);
  });
});
