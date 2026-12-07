import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, MARKET, MOB_KINDS, VIEW, type RunConfig } from '../config';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import type { PlayerCommand } from '../input';
import { dist } from '../math/fixed';
import { newMob, underground, type Mob } from '../state';
import { downMob } from './combat';
import { inView } from './horde';
import { cameBack, chainOf, marketStill, pairUp, pairWave, peddlerComes, peddlerWave, raging } from './market';
import { nearLine } from './marketStep';

// Chapter 4's ghost-market mobs (docs/content.md "Enemies"): Wuchang pairs, paper umbrellas and the ghost peddler.

const MARKET_RUN: RunConfig = { ...DEFAULT_RUN, waves: 50, chapter: 4 };

function still(e: Engine): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0 };
}

/** A ghost-market run with only the hero (not kicking) and the mobs `ms`. */
function alone(...ms: Mob[]): Engine {
  const e = new Engine(MARKET_RUN);
  e.state.mobs = ms;
  e.state.players[0].kickCd = 1e6;
  return e;
}

function steps(e: Engine, n: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < n; i++) events.push(...e.step([still(e)]));
  return events;
}

describe('market waves', () => {
  it('brings pairs and the peddler on their own waves of the ghost market only, never with a boss', () => {
    const s = alone().state;
    expect(pairWave(s, MARKET.pair.from)).toBe(true);
    expect(pairWave(s, MARKET.pair.from + 1)).toBe(false);
    expect(peddlerWave(s, MARKET.peddler.from)).toBe(true);
    expect(pairWave(s, 50)).toBe(false);
    for (const chapter of [3, 5]) expect(pairWave(new Engine({ ...MARKET_RUN, chapter }).state, MARKET.pair.from)).toBe(false);
    expect(pairWave(new Engine({ ...MARKET_RUN, chapter: 9 }).state, MARKET.pair.from)).toBe(true);
    expect(peddlerWave(new Engine({ ...MARKET_RUN, waves: 0 }).state, MARKET.peddler.from)).toBe(false);
  });
});

describe('Wuchang pair', () => {
  it('comes in chained, the chain hurts a hero across it, and felling one leaves the other raging', () => {
    const e = alone();
    const s = e.state;
    const p = s.players[0];
    const events: SimEvent[] = [];
    pairUp(s, p, events);
    expect(events.map((ev) => ev.type)).toEqual(['pair']);
    expect(s.mobs.map((m) => m.kind)).toEqual(['wuchang', 'wuchang']);
    expect(chainOf(s.mobs, 0)).toBe(1);
    expect(chainOf(s.mobs, 1)).toBe(0);
    expect(s.mobs.map((m) => m.vy)).toEqual([0, 1]);
    // the pair across the hero: the chain runs through him
    s.mobs[0].x = p.x - 250_000;
    s.mobs[0].y = p.y;
    s.mobs[1].x = p.x + 250_000;
    s.mobs[1].y = p.y;
    const hp = p.hp;
    steps(e, 1);
    expect(p.hp).toBeLessThan(hp);
    // felled, the white one lies for good; the black one rages
    downMob(s, [], 0, p, false);
    expect(underground(s.mobs[0])).toBe(true);
    const types = steps(e, 1).map((ev) => ev.type);
    expect(types).toContain('rage');
    expect(raging(s.mobs[1])).toBe(true);
    expect(chainOf(s.mobs, 1)).toBe(-1);
    expect(s.mobs[1].haste).toBeGreaterThan(0);
  });

  it('a stretched chain pulls the two together', () => {
    const a = newMob(-1_000_000, 2_000_000, 50, 'wuchang');
    const b = newMob(1_000_000, 2_000_000, 50, 'wuchang');
    a.vx = 1;
    b.vx = 0;
    b.vy = 1;
    const e = alone(a, b);
    const before = dist(b.x - a.x, b.y - a.y);
    steps(e, 5);
    expect(dist(b.x - a.x, b.y - a.y)).toBeLessThan(before);
  });

  it('a new pair never links to a survivor of the last one', () => {
    const e = alone();
    const s = e.state;
    const p = s.players[0];
    pairUp(s, p, null);
    downMob(s, [], 0, p, false);
    pairUp(s, p, null);
    // the old black one now rages; the fallen white one rose in the new pair
    expect(raging(s.mobs[1])).toBe(true);
    expect(chainOf(s.mobs, 0)).toBe(2);
    expect(chainOf(s.mobs, 2)).toBe(0);
  });

  it("coming back, one brings its partner along just beyond it, off a wide screen too", () => {
    const e = new Engine({ ...MARKET_RUN, wide: true });
    const s = e.state;
    s.mobs = [];
    const p = s.players[0];
    pairUp(s, p, null);
    const [a, b] = s.mobs;
    // a came back just off the screen's side, where the old fixed offset put b on screen
    for (const [x, y] of [[-1_000_000, 0], [0, 600_000], [-950_000, -560_000]]) {
      a.x = a.px = p.x + x;
      a.y = a.py = p.y + y;
      cameBack(s, p, a);
      expect(dist(b.x - a.x, b.y - a.y)).toBeLessThanOrEqual(MARKET.pair.gap + 1);
      expect(dist(b.x - p.x, b.y - p.y)).toBeGreaterThan(dist(a.x - p.x, a.y - p.y));
      expect(inView(s, p, b.x, b.y)).toBe(false);
    }
  });

  it('no more than MARKET.pair.maxStanding stand at once', () => {
    const s = alone().state;
    for (let k = 0; k < 5; k++) pairUp(s, s.players[0], null);
    expect(s.mobs.filter((m) => m.kind === 'wuchang' && m.hp > 0)).toHaveLength(MARKET.pair.maxStanding);
  });

  it('nearLine measures to the segment, ends included', () => {
    expect(nearLine(50, 10, 100, 0, 20)).toBe(true);
    expect(nearLine(50, 30, 100, 0, 20)).toBe(false);
    expect(nearLine(-15, 0, 100, 0, 20)).toBe(true);
    expect(nearLine(130, 0, 100, 0, 20)).toBe(false);
  });
});

describe('paper umbrella', () => {
  it('flies straight on, past the hero, and turns back at the edge of his screen', () => {
    const m = newMob(0, -400_000, 50, 'umbrella');
    expect(marketStill(m)).toBe(true);
    const e = alone(m);
    steps(e, 1);
    // aimed at the hero, give or take its jitter
    expect(m.vy).toBeGreaterThan(0);
    const vy = m.vy;
    let turned = false;
    for (let i = 0; i < 200 && !turned; i++) {
      steps(e, 1);
      turned = m.vy < 0;
    }
    expect(turned).toBe(true);
    expect(m.y).toBeGreaterThan(VIEW.halfH);
    expect(Math.abs(m.vy)).toBe(Math.abs(vy));
    expect(dist(m.vx, m.vy)).toBeLessThanOrEqual(MOB_KINDS.umbrella.speed + 1);
  });
});

describe('ghost peddler', () => {
  it('turns up near the hero, flees him and gets away once its time runs out', () => {
    const e = alone();
    const s = e.state;
    const p = s.players[0];
    const events: SimEvent[] = [];
    peddlerComes(s, p, events);
    peddlerComes(s, p, events);
    expect(s.mobs).toHaveLength(1);
    const m = s.mobs[0];
    expect(Math.abs(dist(m.x - p.x, m.y - p.y) - MARKET.peddler.near)).toBeLessThan(1000);
    steps(e, 30);
    expect(dist(m.x - p.x, m.y - p.y)).toBeGreaterThan(MARKET.peddler.near);
    const types = steps(e, MARKET.peddler.escape).map((ev) => ev.type);
    expect(types).toContain('escape');
    expect(underground(m)).toBe(true);
    expect(s.gems).toHaveLength(0);
  });

  it('caught, it spills its pile of gems', () => {
    const e = alone();
    const s = e.state;
    const p = s.players[0];
    peddlerComes(s, p, null);
    downMob(s, [], 0, p, true);
    expect(s.mobs[0].hp).toBe(0);
    // its pile on top of a mob's own gem
    expect(s.gems.reduce((n, g) => n + g.value, 0)).toBeGreaterThanOrEqual(MARKET.peddler.gems * MARKET.peddler.value);
  });

  it('stunned, it stands but its time still runs out', () => {
    const e = alone();
    const s = e.state;
    const p = s.players[0];
    peddlerComes(s, p, null);
    const m = s.mobs[0];
    m.stun = 2 * MARKET.peddler.escape;
    const x = m.x;
    const y = m.y;
    steps(e, 10);
    expect([m.x, m.y]).toEqual([x, y]);
    const types = steps(e, MARKET.peddler.escape).map((ev) => ev.type);
    expect(types).toContain('escape');
    expect(underground(m)).toBe(true);
  });
});
