import { describe, expect, it } from 'vitest';
import { CURSE_IDS, DEFAULT_RUN, VARIETY, WARE_IDS, type RunConfig, type Site } from '../config';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import { kickFull } from '../kick';
import { toFp } from '../math/fixed';
import { siteCard, varietySystem } from './variety';

// Run variety's sites over their life (docs/run-variety.md): the stele's waves, a site left behind or
// left alone, and the merchant's other wares.

const VARIED: RunConfig = { ...DEFAULT_RUN, seed: 5, waves: 50, chapter: 3, variety: true };

function quiet(config: RunConfig = VARIED) {
  const s = new Engine(config).state;
  s.mobs.length = 0;
  return s;
}

function site(kind: Site['kind'], x: number, y: number, goods: number[] = []): Site {
  return { kind, x, y, t: 0, life: VARIETY.site.life, goods };
}

describe('run variety sites', () => {
  it('raises a stele on its wave from its chapter, offering curses not yet held', () => {
    const s = quiet();
    const v = s.variety!;
    s.wave = VARIETY.steleWaves[0];
    v.curses = [{ id: CURSE_IDS[0], wave: 1 }];
    varietySystem(s, []);
    expect(v.site!.kind).toBe('stele');
    expect(v.site!.goods).toHaveLength(VARIETY.curse.offer);
    expect(v.site!.goods).not.toContain(0);
    const early = quiet({ ...VARIED, chapter: VARIETY.steleFrom - 1 });
    early.wave = VARIETY.steleWaves[0];
    varietySystem(early, []);
    expect(early.variety!.site).toBeNull();
  });

  it('raises no stele once every curse is held', () => {
    const s = quiet();
    s.wave = VARIETY.steleWaves[0];
    s.variety!.curses = CURSE_IDS.map((id) => ({ id, wave: 1 }));
    varietySystem(s, []);
    expect(s.variety!.site).toBeNull();
  });

  it('a new site wave sweeps away the last site', () => {
    const s = quiet();
    const p = s.players[0];
    s.variety!.site = site('blood', p.x, p.y);
    s.variety!.bag = 1;
    s.wave = VARIETY.siteWaves[0];
    const events: SimEvent[] = [];
    varietySystem(s, events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'wayside', kind: 'blood', result: 'gone' }));
    expect(s.variety!.site.kind).not.toBe('blood');
  });

  it('a site left alone goes; one left far behind follows the hero', () => {
    const s = quiet();
    const p = s.players[0];
    const v = s.variety!;
    v.wave = s.wave;
    v.site = { ...site('merchant', p.x + toFp(300), p.y), life: 1 };
    const events: SimEvent[] = [];
    varietySystem(s, events);
    expect(v.site).toBeNull();
    expect(events).toContainEqual(expect.objectContaining({ type: 'wayside', result: 'gone' }));
    v.site = { ...site('merchant', p.x + VARIETY.site.far * 2, p.y), t: 5 };
    varietySystem(s, []);
    expect(Math.abs(v.site.x - p.x)).toBeLessThan(VARIETY.site.far);
    expect(v.site.t).toBe(0);
  });

  it('wins the unhit trial by taking no blow until its time is up', () => {
    const s = quiet();
    const v = s.variety!;
    v.wave = s.wave;
    v.trial = { kind: 'unhit', left: 1, felled: 0, hp: s.players[0].hp };
    const events: SimEvent[] = [];
    varietySystem(s, events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'wayside', result: 'won' }));
    expect(v.copper).toBe(VARIETY.trial.prize);
  });

  it('sells a spare reroll and the kick wine', () => {
    const s = quiet();
    const p = s.players[0];
    const v = s.variety!;
    const rerolls = p.rerolls;
    p.offer = [{ kind: 'wayside', id: 'reroll' }, { kind: 'wayside', id: 'walk' }];
    siteCard(s, [], p, 0);
    expect(p.rerolls).toBe(rerolls - 1);
    p.charge = 0;
    p.offer = [{ kind: 'wayside', id: 'wine' }, { kind: 'wayside', id: 'walk' }];
    const events: SimEvent[] = [];
    siteCard(s, events, p, 0);
    expect(p.charge).toBe(kickFull(p));
    expect(events).toContainEqual(expect.objectContaining({ type: 'kickReady' }));
    expect(v.copper).toBe(-VARIETY.merchant.price.reroll - VARIETY.merchant.price.wine);
    p.offer = [{ kind: 'wayside', id: 'wine' }];
    siteCard(s, [], p, 0);
    expect(p.charge).toBe(kickFull(p));
    expect(WARE_IDS).toContain('reroll');
  });

  it('ignores a pick off the hand or without variety', () => {
    const s = quiet();
    const p = s.players[0];
    siteCard(s, [], p, 3);
    expect(s.variety!.opened).toBe(0);
    const plain = quiet({ ...VARIED, variety: false });
    plain.players[0].offer = [{ kind: 'wayside', id: 'walk' }];
    siteCard(plain, [], plain.players[0], 0);
    expect(plain.players[0].offer).toHaveLength(1);
  });
});
