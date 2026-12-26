import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, type RunConfig } from './config';
import { drawOffers, SIGN_IDS, signOpen, SIGNS, type SignId } from './doors';
import { STAGE, stageConfig } from './stage';

// The signs over a stage's doors (doors.ts): which hang where, and the rules of a pair.

const stage = (chapter: number, n: number, seed: number, more: Partial<RunConfig> = {}): RunConfig => ({
  ...DEFAULT_RUN,
  seed,
  firstRun: false,
  ...stageConfig(chapter, n),
  ...more,
});

const SEEDS = Array.from({ length: 400 }, (_, i) => i * 7919 + 1);
const STAGES = [[1, 1], [1, 2], [1, 5], [2, 1], [7, 3]] as const;

/** The signs open in a stage. */
const openIn = (chapter: number, n: number): SignId[] => SIGN_IDS.filter((id) => signOpen(stage(chapter, n, 1), id));

describe('the signs over the doors', () => {
  it('start at their stage', () => {
    expect(openIn(1, 1)).toEqual(['sutra', 'medicine', 'coin']);
    expect(openIn(1, 2).sort()).toEqual(['coin', 'elite', 'medicine', 'merchant', 'sutra']);
    expect(openIn(1, 5)).toHaveLength(5);
    // the map's rule comes with act 2
    expect(openIn(2, 1).sort()).toEqual(SIGN_IDS.filter((id) => id !== 'mark').sort());
    expect(openIn(6, 1)).toHaveLength(SIGN_IDS.length);
  });

  it('come in pairs that differ, a safe one among them, each risky one once a stage at most', () => {
    for (const [chapter, n] of STAGES) {
      const open = openIn(chapter, n);
      const seen = new Set<SignId>();
      for (const seed of SEEDS) {
        const offers = drawOffers(stage(chapter, n, seed));
        expect(offers).toHaveLength(STAGE.doors);
        for (const [a, b, ...rest] of offers) {
          expect(rest).toEqual([]);
          expect(a).not.toBe(b);
          expect(open).toContain(a);
          expect(open).toContain(b);
          expect([a, b].some((id) => ['sutra', 'medicine', 'coin'].includes(id))).toBe(true);
          seen.add(a).add(b);
        }
        const risky = offers.flat().filter((id) => SIGNS[id].risky);
        expect(new Set(risky).size).toBe(risky.length);
      }
      expect([...seen].sort()).toEqual([...open].sort());
    }
  });

  it('hang left and right alike', () => {
    const left = SEEDS.flatMap((seed) => drawOffers(stage(2, 1, seed))).filter(([a]) => SIGNS[a].risky).length;
    const right = SEEDS.flatMap((seed) => drawOffers(stage(2, 1, seed))).filter(([, b]) => SIGNS[b].risky).length;
    expect(Math.abs(left - right)).toBeLessThan((left + right) / 5);
  });

  it('are fixed by the seed', () => {
    for (const seed of SEEDS.slice(0, 20)) expect(drawOffers(stage(3, 2, seed))).toEqual(drawOffers(stage(3, 2, seed)));
    expect(new Set(SEEDS.map((seed) => JSON.stringify(drawOffers(stage(3, 2, seed))))).size).toBeGreaterThan(100);
  });

  it('are single doors on the first run', () => {
    for (const seed of SEEDS.slice(0, 20))
      expect(drawOffers(stage(1, 1, seed, { firstRun: true }))).toEqual([['sutra'], ['medicine'], ['sutra']]);
  });
});
