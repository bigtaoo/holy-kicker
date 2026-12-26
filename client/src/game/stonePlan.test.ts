import { describe, expect, it } from 'vitest';
import { FP } from '@hk/engine';
import { blockRect, courses, seams, stoneLook, stoneShape, TALL } from './stonePlan';

const wall = { kind: 'wall', x: 100 * FP, y: 200 * FP, w: 240 * FP, h: 80 * FP } as const;

describe('stoneShape', () => {
  it('stands the face on the near edge and lifts the top by its height', () => {
    const s = stoneShape(wall);
    const ground = blockRect(wall, 6);
    expect(s.foot).toBe(ground.y + ground.h);
    expect(s.face.y + s.face.h).toBe(s.foot);
    expect(s.top.y).toBe(ground.y - TALL.wall);
    expect(s.top.y + s.top.h).toBe(s.face.y);
  });

  it('hides less than two thirds of a mob that stands behind it', () => {
    // a mob's feet get 36 near a stone, and it is drawn 80 tall
    for (const up of [TALL.wall, TALL.pillar]) expect(up - 6 - 36).toBeLessThan((80 * 2) / 3);
  });
});

describe('blockRect', () => {
  it('is the ground the engine keeps bodies out of', () => {
    expect(blockRect(wall)).toEqual({ x: -140, y: 120, w: 480, h: 160 });
  });
});

describe('courses', () => {
  it('lay every other row half a slab over', () => {
    expect(courses({ x: 0, y: 0, w: 360, h: 240 }, 120)).toEqual([
      { high: 120, seams: [120, 240] },
      { high: 120, seams: [60, 180, 300] },
    ]);
  });
});

describe('seams', () => {
  it('parts a wall evenly and leaves a short one whole', () => {
    expect(seams(0, 480, 120)).toEqual([120, 240, 360]);
    expect(seams(0, 100, 120)).toEqual([]);
  });
});

it('gives every map its own stones', () => {
  expect(new Set([1, 2, 3, 4, 5].map((m) => stoneLook(m).top)).size).toBe(5);
  expect(stoneLook(6)).toBe(stoneLook(1));
});
