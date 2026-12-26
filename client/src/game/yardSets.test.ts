import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Assets } from 'pixi.js';
import { loadYardArt } from '../art';
import { fakePlatform } from '../testkit/fakePlatform';
import { installHeadless, readPublicText } from '../testkit/headless';
import type { Art } from './artTypes';
import { yardField } from './arenaWalls';
import { FRONT_H, LAMP, SIDE_W, YARD_ART } from './yardPlan';
import { YARD_SETS, yardSet } from './yardSets';

const MAPS = [1, 2, 3, 4, 5];
interface Frame {
  name: string;
  w: number;
  h: number;
}

describe.each(MAPS)("map %i's enclosure", (map) => {
  const set = yardSet(map);
  const frames = (JSON.parse(readPublicText(`${set.dir}/props.json`)) as { frames: Frame[] }).frames;
  const frame = (name: string) => frames.find((f) => f.name === name)!;

  it('has the sizes of its pictures', () => {
    expect(frames.map((f) => f.name)).toEqual(['gate', 'post', 'flame']);
    expect(set.gate.w / set.gate.h).toBeCloseTo(frame('gate').w / frame('gate').h, 6);
    expect([set.lamp.w, set.lamp.h]).toEqual([frame('post').w * YARD_ART, frame('post').h * YARD_ART]);
  });

  it("covers the walls' ends at a gate, and keeps its light inside its pictures", () => {
    for (const wide of [false, true]) {
      const { open } = yardField(wide);
      expect(set.gate.w).toBeGreaterThan(open);
      expect(2 * set.arch.half * set.gate.w).toBeLessThan(open);
    }
    expect(set.arch.half + Math.abs(set.arch.x)).toBeLessThan(0.5);
    expect(set.arch.h).toBeLessThan(1);
    expect(Math.abs(set.window.x) + set.window.w).toBeLessThan(set.lamp.w / 2);
    expect(set.window.up + set.window.h).toBeLessThan(LAMP.h);
  });
});

describe('loadYardArt', () => {
  beforeAll(installHeadless);
  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("loads the map's set alone, from its pack, and lets the last one go", async () => {
    expect(YARD_SETS).toHaveLength(MAPS.length);
    const platform = fakePlatform();
    const packs = vi.spyOn(platform, 'loadPack');
    const load = vi.spyOn(Assets, 'load');
    const unload = vi.spyOn(Assets, 'unload').mockResolvedValue(undefined);
    const art = {} as Art;
    const shared = ['art/yard/mist.png', 'art/yard/signs.png'];
    const loaded = () => load.mock.calls.map(([path]) => path as unknown as string).filter((path) => !shared.includes(path)).sort();

    await loadYardArt(platform, art, 1);
    expect(loaded()).toEqual(['art/yard/front.png', 'art/yard/props.png', 'art/yard/side.png', 'art/yard/stones.png']);
    expect(packs).not.toHaveBeenCalled();
    expect(art.yard!.front.height * YARD_ART).toBeCloseTo(FRONT_H, 0);

    load.mockClear();
    await loadYardArt(platform, art, 1);
    expect(load).not.toHaveBeenCalled();
    expect(unload).not.toHaveBeenCalled();

    await loadYardArt(platform, art, 3);
    expect(packs.mock.calls).toEqual([['ch3']]);
    expect(loaded()).toEqual(['art/ch3/yard/front.png', 'art/ch3/yard/props.png', 'art/ch3/yard/side.png', 'art/ch3/yard/stones.png']);
    expect(unload.mock.calls.map(([path]) => path as unknown as string)).toEqual(['art/yard/front.png', 'art/yard/side.png',
      'art/yard/props.png', 'art/yard/stones.png']);
    expect(art.yard!.set).toBe(yardSet(3));
    expect(art.yard!.side.width * YARD_ART).toBeCloseTo(SIDE_W, 0);
    expect([...art.yard!.props.keys()]).toEqual(['gate', 'post', 'flame']);
  });
});
