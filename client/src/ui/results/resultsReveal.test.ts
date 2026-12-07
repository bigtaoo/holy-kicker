import { describe, expect, it } from 'vitest';
import { REVEAL, REVEALED, goalShare, partIn } from './resultsReveal';

describe('results reveal', () => {
  it('brings the parts in one after another', () => {
    expect(partIn(0, 0)).toBe(0);
    expect(partIn(REVEAL.fade, 0)).toBe(1);
    expect(partIn(REVEAL.step, 1)).toBe(0);
    expect(partIn(REVEAL.step + REVEAL.fade / 2, 1)).toBeCloseTo(0.5);
    expect(partIn(REVEALED, 3)).toBe(1);
  });

  it('fills the goal bar by the share of the way there', () => {
    expect(goalShare(29, { kind: 'shrine', wave: 35, n: 5 })).toBeCloseTo(29 / 34);
    expect(goalShare(29, { kind: 'record', wave: 29, n: 0 })).toBe(1);
  });
});
