import { describe, expect, it } from 'vitest';
import { FP } from '@hk/engine';
import { PLANS } from '@hk/engine/plans';
import { layTerrain } from '@hk/engine/terrain';
import { readPublicText } from '../testkit/headless';
import { blockRect, STONE_ART, stonePicture, stoneShade } from './stonePlan';
import { YARD_SETS } from './yardSets';

const wall = { kind: 'wall', x: 100 * FP, y: 200 * FP, w: 240 * FP, h: 80 * FP } as const;
const blocks = PLANS.flatMap((p) => layTerrain(p.pieces, false, false).blocks);

describe.each(YARD_SETS.map((set) => set.dir))("%s's stones and ponds", (dir) => {
  const { frames } = JSON.parse(readPublicText(`${dir}/stones.json`)) as { frames: { name: string; w: number; h: number }[] };

  it('have a picture for every piece of every plan, exactly on its ground', () => {
    for (const b of blocks) {
      const art = frames.find((f) => f.name === stonePicture(b))!;
      const ground = blockRect(b);
      expect(art.w * STONE_ART).toBeCloseTo(ground.w, 6);
      const up = art.h * STONE_ART - ground.h;
      if (b.kind === 'pond') expect(up).toBeCloseTo(0, 6);
      else {
        expect(up).toBeGreaterThan(40);
        // a mob's feet get 36 near a stone and it is drawn 80 tall: its top third shows over every one
        expect(up - 36).toBeLessThan((80 * 2) / 3);
      }
    }
  });

  it('have the thing that breaks, no larger than a mob', () => {
    const jar = frames.find((f) => f.name === 'breakable')!;
    expect(Math.max(jar.w, jar.h) * STONE_ART).toBeLessThanOrEqual(80);
  });
});

describe('blockRect', () => {
  it('is the ground the engine keeps bodies out of', () => {
    expect(blockRect(wall)).toEqual({ x: -140, y: 120, w: 480, h: 160 });
  });
});

it('throws the shadow to the lower right, clear of the stone at its foot', () => {
  const [r, s] = [blockRect(wall), stoneShade(blockRect(wall))];
  expect([s.x - r.x, s.y - r.y]).toEqual([-4, 20]);
  expect([s.x + s.w - (r.x + r.w), s.y + s.h - (r.y + r.h)]).toEqual([10, 12]);
});
