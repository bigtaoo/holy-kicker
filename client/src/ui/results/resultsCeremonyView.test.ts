import { Container, Text } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { ceremonyPlan, CEREMONY } from './resultsCeremony';
import { REVEALED } from './resultsReveal';
import { ResultsCeremonyView } from './resultsCeremonyView';
import { starRow } from '../widgets/stars';

function setup(sealed = false) {
  const plan = ceremonyPlan({ stars: 3, record: false, seal: sealed, rewardsAt: 0.3, copper: 60, gear: 2 });
  const stars = starRow(3, 120);
  const lit = [...stars.children];
  const part = new Container();
  const chip = new Container();
  const coin = chip.addChild(new Container());
  const copper = chip.addChild(new Text({ text: '+60' }));
  part.addChild(chip);
  const count = new Container();
  const tiles = [0, 1].map((i) => {
    const tile = part.addChild(new Container());
    tile.x = i * 140;
    return { tile, tier: 0, count: i === 1 ? tile.addChild(count) : null };
  });
  const gearName = part.addChild(new Container());
  const seal = sealed ? new Container() : null;
  const view = new ResultsCeremonyView(plan, {
    stars,
    starSize: 120,
    ribbon: null,
    seal,
    part,
    chip,
    coin,
    copper,
    tiles,
    total: 60,
    gearName,
    ring: null,
  }, new Map());
  return { plan, view, lit, copper, count, gearName, seal };
}

describe('results ceremony view', () => {
  it('stamps each star in turn, not the hollows put in under them', () => {
    const { plan, view, lit } = setup();
    // just before the second star lands: the first is down (settling from its squash), the second falling, the third not yet there
    view.set(plan.stars[1] - CEREMONY.stamp / 2);
    expect(lit[0].alpha).toBe(1);
    expect(lit[0].scale.x).toBeLessThanOrEqual(1);
    expect(lit[1].scale.x).toBeGreaterThan(1.2);
    expect(lit[2].alpha).toBe(0);
    view.set(REVEALED);
    expect(lit.every((s) => s.alpha === 1 && s.scale.x === 1)).toBe(true);
  });

  it('keeps the count, the gear name and a tile\'s "×N" out of sight until their moment', () => {
    const { plan, view, copper, count, gearName } = setup();
    view.set(plan.coins[0] + 0.01);
    expect(copper.visible).toBe(false);
    expect(count.visible).toBe(false);
    expect(gearName.alpha).toBe(0);
    view.set(REVEALED);
    expect(copper.visible).toBe(true);
    expect(copper.text).toBe('+60');
    expect(count.visible).toBe(true);
    expect(gearName.alpha).toBe(1);
  });

  it('brings the seal down on its spot after the stars, and leaves it there', () => {
    const { plan, view, seal } = setup(true);
    const ink = () => seal!.children[0].getChildByLabel('ink')!;
    view.set(plan.stars[2]);
    expect(ink().alpha).toBe(0);
    view.set(REVEALED);
    expect(ink().alpha).toBe(1);
    expect(ink().scale.x).toBeCloseTo(1);
    // no spot, no seal
    expect(setup(false).plan.seal).toBeNull();
  });
});
