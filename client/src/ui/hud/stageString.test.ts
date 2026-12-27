import { describe, expect, it } from 'vitest';
import { stageString } from './stageString';

const states = (n: number, done: number | null) => stageString(n, 5, done).stations.map((s) => s.state);

describe('stageString', () => {
  it('ticks the yards behind, fills the one he is in and keeps the rest dark, the hall last', () => {
    expect(states(1, 0)).toEqual(['ahead', 'ahead', 'ahead', 'ahead']);
    expect(states(3, 40)).toEqual(['done', 'done', 'ahead', 'ahead']);
    expect(states(5, null)).toEqual(['done', 'done', 'done', 'done', 'now']);
    for (const n of [1, 2, 3, 4, 5])
      expect(stageString(n, 5, 0).stations.filter((s) => s.hall)).toEqual([stageString(n, 5, 0).stations.at(-1)]);
  });

  it("lights the yard's beads with its quota, all of them only when it is met", () => {
    const beads = stageString(2, 5, 0).beads.length;
    expect(beads).toBeGreaterThanOrEqual(10);
    expect(stageString(2, 5, 0).lit).toBe(0);
    expect(stageString(2, 5, 99).lit).toBe(beads - 1);
    expect(stageString(2, 5, 100).lit).toBe(beads);
    expect(stageString(5, 5, null).beads).toEqual([]);
  });

  it('strings everything left to right with no two beads touching, on the same length in every yard', () => {
    for (const n of [1, 2, 3, 4]) {
      const s = stageString(n, 5, 50);
      expect(s.w).toBe(470);
      const all = [...s.stations, ...s.beads].sort((a, b) => a.x - b.x);
      expect(all[0].x - all[0].r).toBeGreaterThanOrEqual(0);
      expect(all.at(-1)!.x + all.at(-1)!.r).toBeLessThanOrEqual(s.w);
      for (let i = 1; i < all.length; i++) expect(all[i].x - all[i].r).toBeGreaterThan(all[i - 1].x + all[i - 1].r);
      // the yard he is in lies between the last cleared one and the next
      expect(s.stations.filter((q) => q.x < s.beads[0].x)).toHaveLength(n - 1);
    }
    expect(stageString(5, 5, null).w).toBeLessThan(470);
  });
});
