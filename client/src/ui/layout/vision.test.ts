import { afterEach, describe, expect, it } from 'vitest';
import { VISIONS } from '../../meta/prefs';
import { DANGER_MAGENTA, DANGER_RED, SIMULATED, TIER_PALETTES, dangerColor, dangerShapes, deltaE, onVision, setVision, simulate,
  vision } from './vision';

/** Smallest ΔE between neighbouring tiers, and between any two, as `kind` sees the palette. */
function gaps(p: readonly number[], kind: Parameters<typeof deltaE>[2]) {
  let adjacent = Infinity;
  let any = Infinity;
  for (let i = 0; i < p.length; i++) {
    for (let j = i + 1; j < p.length; j++) {
      const d = deltaE(p[i], p[j], kind);
      any = Math.min(any, d);
      if (j === i + 1) adjacent = Math.min(adjacent, d);
    }
  }
  return { adjacent, any };
}

afterEach(() => setVision('normal'));

describe('simulate', () => {
  it('folds red and green together for a deutan, keeps grey grey', () => {
    expect(deltaE(0xff0000, 0x00a000)).toBeGreaterThan(80);
    expect(deltaE(0xc85000, 0x7a8a00, 'deutan')).toBeLessThan(15);
    expect(simulate(0x808080, 'protan')).toBe(0x808080);
    expect(simulate(0x808080, 'tritan')).toBe(0x808080);
  });
});

describe('tier palettes', () => {
  it('keep every tier apart under the colour blindness each is for', () => {
    for (const v of VISIONS) {
      const p = TIER_PALETTES[v];
      expect(p).toHaveLength(8);
      for (const kind of [null, ...SIMULATED[v]]) {
        const g = gaps(p, kind);
        expect(g.adjacent, `${v} ${kind}`).toBeGreaterThanOrEqual(25);
        expect(g.any, `${v} ${kind}`).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it('are needed: the usual palette merges blue and purple for a deutan', () => {
    expect(gaps(TIER_PALETTES.normal, 'deutan').adjacent).toBeLessThan(10);
    expect(gaps(TIER_PALETTES.normal, 'tritan').adjacent).toBeLessThan(25);
  });
});

describe('danger', () => {
  it('turns magenta for red–green and carries shapes in both modes', () => {
    expect(dangerColor('normal')).toBe(DANGER_RED);
    expect(dangerColor('redGreen')).toBe(DANGER_MAGENTA);
    expect(dangerColor('blueYellow')).toBe(DANGER_RED);
    expect(dangerShapes('normal')).toBe(false);
    expect(dangerShapes('redGreen') && dangerShapes('blueYellow')).toBe(true);
    // red sinks into the warm hero, an orange spell and the greens for a red–green eye; magenta stands apart
    for (const warm of [0xf0a020, 0xff7a3a, 0x5ccf6a]) {
      for (const kind of SIMULATED.redGreen) {
        expect(deltaE(DANGER_RED, warm, kind)).toBeLessThan(45);
        expect(deltaE(DANGER_MAGENTA, warm, kind)).toBeGreaterThan(60);
      }
    }
  });

  it('tells its listeners when the palette changes', () => {
    const seen: string[] = [];
    onVision((v) => seen.push(v));
    setVision('redGreen');
    setVision('redGreen');
    expect(vision()).toBe('redGreen');
    expect(seen).toEqual(['redGreen']);
  });
});
