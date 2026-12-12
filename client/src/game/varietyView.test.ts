import { AFFIX, AFFIXES, FP, newElite, VARIETY, type Affix, type Elite, type SimState, type Site } from '@hk/engine';
import { Container, type Graphics } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { installHeadless } from '../testkit/headless';
import { VarietyView } from './varietyView';
import type { Viewport } from './viewport';

// Run variety in the world (varietyView.ts): a site's sticker and ring, its fill while stood in, the
// arrow on the screen's edge while it is off screen, and the cold marks of the frost and blink affixes.

installHeadless();

const VP = { playW: 1080, playH: 1920, scale: 1 } as unknown as Viewport;

function state(site: Site | null, elites: Elite[] = []): SimState {
  return { elites, boss: null, variety: site ? { site } : undefined } as unknown as SimState;
}

function site(kind: Site['kind'], x: number, more: Partial<Site> = {}): Site {
  return { kind, x: x * FP, y: 0, t: 0, life: VARIETY.site.life, goods: [], ...more };
}

function elite(...affixes: Affix[]): Elite {
  const e = newElite(0, 0);
  e.affixes = affixes.reduce((m, a) => m | (1 << AFFIXES.indexOf(a)), 0);
  return e;
}

function view() {
  const world = new Container();
  const v = new VarietyView(world, 1, 9);
  const [floor, sticker, arrow] = world.children as Graphics[];
  return { v, floor, sticker, arrow };
}

describe('VarietyView', () => {
  it('draws nothing without a site or a marked elite', () => {
    const { v, floor, sticker } = view();
    v.draw(state(null, [elite()]), 1, 1 / 60, 0, 0, VP);
    expect(sticker.visible).toBe(false);
    expect(floor.getLocalBounds().width).toBe(0);
  });

  it('stands every kind of site in its ring, with no arrow while it is on screen', () => {
    const { v, floor, sticker, arrow } = view();
    for (const kind of ['merchant', 'blood', 'bell', 'stele'] as const) {
      v.draw(state(site(kind, 200)), 1, 1 / 60, 0, 0, VP);
      expect(sticker.visible).toBe(true);
      expect(sticker.getLocalBounds().width).toBeGreaterThan(0);
      expect(floor.getLocalBounds().width).toBeGreaterThanOrEqual((2 * VARIETY.site.radius) / FP);
      expect(arrow.getLocalBounds().width).toBe(0);
    }
  });

  it('fills the ring while stood in and fades the sticker in its last seconds', () => {
    const { v, floor, sticker } = view();
    v.draw(state(site('bell', 0, { t: VARIETY.site.need / 2 })), 1, 1 / 60, 0, 0, VP);
    expect(floor.getLocalBounds().width).toBeGreaterThan(0);
    v.draw(state(site('bell', 0, { life: 1 })), 1, 0, 0, 0, VP);
    expect(sticker.alpha).toBeLessThan(1);
  });

  it('points an arrow at a site off screen', () => {
    const { v, arrow } = view();
    v.draw(state(site('merchant', 5000)), 1, 1 / 60, 0, 0, VP);
    expect(arrow.getLocalBounds().width).toBeGreaterThan(0);
  });

  it('rings a frost elite as wide as its chill and marks where a blink elite lands', () => {
    const { v, floor } = view();
    v.draw(state(null, [elite('frost')]), 1, 1 / 60, 0, 0, VP);
    expect(floor.getLocalBounds().width).toBeGreaterThanOrEqual((2 * AFFIX.frostRadius) / FP);
    const b = elite('blink');
    Object.assign(b, { blinkW: AFFIX.blinkWarn / 2, blinkX: 300 * FP, blinkY: 0 });
    v.draw(state(null, [b]), 1, 1 / 60, 0, 0, VP);
    expect(floor.getLocalBounds().width).toBeGreaterThan(0);
  });
});
