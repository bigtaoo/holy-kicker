import { describe, expect, it } from 'vitest';
import { BEAD_D, BEADS_PER_GAP, chestBeads } from './chestBeads';

const WAVES = [10, 20, 30, 40, 50];

describe('chestBeads', () => {
  it('strings a few beads in each gap between the chests, centred on the row', () => {
    const beads = chestBeads(WAVES, 0, 160);
    expect(beads).toHaveLength(4 * BEADS_PER_GAP);
    // the middle bead of the first gap sits halfway between the first two chests
    expect(beads[1].x).toBeCloseTo(-240);
    expect(beads[beads.length - 2].x).toBeCloseTo(240);
    // symmetric about the middle chest
    expect(beads[0].x).toBeCloseTo(-beads[beads.length - 1].x);
  });

  it('keeps every bead clear of the chests either side of its gap', () => {
    const beads = chestBeads(WAVES, 0, 160);
    for (const b of beads) {
      const nearest = Math.min(...[-320, -160, 0, 160, 320].map((c) => Math.abs(b.x - c)));
      expect(nearest - BEAD_D / 2).toBeGreaterThanOrEqual(44);
    }
  });

  it('lights the beads up to the best wave and no further', () => {
    expect(chestBeads(WAVES, 0, 160).filter((b) => b.lit)).toHaveLength(0);
    // wave 15 is halfway to the second chest: the first gap's first two beads
    expect(chestBeads(WAVES, 15, 160).map((b) => b.lit).slice(0, 4)).toEqual([true, true, false, false]);
    expect(chestBeads(WAVES, 30, 160).filter((b) => b.lit)).toHaveLength(2 * BEADS_PER_GAP);
    expect(chestBeads(WAVES, 60, 160).every((b) => b.lit)).toBe(true);
  });
});
