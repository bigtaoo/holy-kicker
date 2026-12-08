import { describe, expect, it } from 'vitest';
import softshell from '../../public/art/ch2/mobs/softshell.json';
import { MOB_HEIGHT } from './hordeView';
import { BOSS_SIZE, NIGHT_SCALE, flippedEyes } from './nightSize';

describe('flippedEyes', () => {
  it("puts the softshell's baked eye on its head once it lies on its back", () => {
    // a re-bake without the spec's "eyes" would leave the flipped body without its crossed-out eye
    expect(softshell.eyes).toHaveLength(1);
    const [[x, y]] = flippedEyes(true, softshell.eyes as [number, number][], 1);
    // in front (facing left, as baked) and about a third of its height up
    expect(x).toBeCloseTo(-0.586, 3);
    expect(y).toBeCloseTo(-0.324, 3);
    // facing right, mirrored
    expect(flippedEyes(true, softshell.eyes as [number, number][], -1)[0][0]).toBeCloseTo(0.586, 3);
  });

  it('gives the stand-in its two front eyes and an own sheet without eyes none', () => {
    expect(flippedEyes(false, undefined, 1)).toEqual([[-0.13, -0.35], [0.13, -0.35]]);
    expect(flippedEyes(true, undefined, 1)).toEqual([]);
  });
});

it("draws the puppeteer's puppets as tall as him", () => {
  expect(MOB_HEIGHT.puppet).toBe(BOSS_SIZE * NIGHT_SCALE.puppeteer);
});
