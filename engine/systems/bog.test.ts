import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, MARSH, type RunConfig } from '../config';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import type { PlayerCommand } from '../input';
import { dist } from '../math/fixed';
import { atan2B, BRAD_FULL, normBrad } from '../math/trig';
import { newMob, type Mob } from '../state';
import { clamShut, latched, mosquitoRing, mosquitoWave } from './bog';
import { aimTarget, damage, downMob, nearestTarget } from './combat';
import { kickable } from './holyKick';
import { standing } from './ghost';

// Chapter 2's marsh mobs (docs/content.md "Enemies"): clams, leeches and mosquito rings.

const MARSH_RUN: RunConfig = { ...DEFAULT_RUN, waves: 50, chapter: 2 };

function still(e: Engine): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0 };
}

/** The hero walking right at full stick. */
function right(e: Engine): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 127 };
}

/** A marsh run with only the hero (not kicking) and the mobs `ms`. */
function alone(...ms: Mob[]): Engine {
  const e = new Engine(MARSH_RUN);
  e.state.mobs = ms;
  e.state.players[0].kickCd = 1e6;
  return e;
}

function steps(e: Engine, n: number, cmd = still): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < n; i++) events.push(...e.step([cmd(e)]));
  return events;
}

describe('clam', () => {
  it('crawls shut and takes no hurt, then sits open and can be hurt, then shuts again', () => {
    const m = newMob(2_000_000, 0, 50, 'clam', 0);
    const e = alone(m);
    const s = e.state;
    const p = s.players[0];
    steps(e, 1);
    expect(clamShut(m)).toBe(true);
    const events: SimEvent[] = [];
    damage(s, events, 0, p, null);
    expect(m.hp).toBe(50);
    expect(events.map((ev) => ev.type)).toContain('block');
    // it crawls while shut
    const x = m.x;
    steps(e, 10);
    expect(m.x).toBeLessThan(x);
    // open: still, and a hit lands
    steps(e, MARSH.clam.shut + MARSH.clam.spread);
    expect(m.t).toBeLessThan(0);
    const at = m.x;
    steps(e, 5);
    expect(m.x).toBe(at);
    damage(s, [], 0, p, null);
    expect(m.hp).toBeLessThan(50);
    steps(e, MARSH.clam.open);
    expect(clamShut(m)).toBe(true);
  });

  it('aimed attacks and the kick pass a shut clam over; what only touches still meets it', () => {
    const clam = newMob(100_000, 0, 50, 'clam', 0);
    const chaser = newMob(300_000, 0, 50, 'chaser', 0);
    const e = alone(clam, chaser);
    const s = e.state;
    const p = s.players[0];
    clam.t = 50;
    expect(nearestTarget(s, p.x, p.y, 1_000_000)).toBe(0);
    expect(aimTarget(s, p.x, p.y, 1_000_000)).toBe(1);
    expect(kickable(s, p)).toBe(1);
    clam.t = -5;
    expect(aimTarget(s, p.x, p.y, 1_000_000)).toBe(0);
  });

  it('drops its pearl: several gems', () => {
    const e = alone(newMob(1_000_000, 0, 50, 'clam', -5));
    const s = e.state;
    s.wave = 30;
    downMob(s, [], 0, s.players[0], true);
    expect(s.gems.reduce((n, g) => n + g.value, 0)).toBe(MARSH.clam.gems);
  });
});

describe('leech', () => {
  it('latches on in reach and rides along as the hero runs, until it falls', () => {
    const k = MARSH.leech;
    const m = newMob(k.reach - 10_000, 0, 50, 'leech');
    const e = alone(m);
    const s = e.state;
    const p = s.players[0];
    const events = steps(e, 1);
    expect(latched(m)).toBe(true);
    expect(events.map((ev) => ev.type)).toContain('latch');
    steps(e, 60, right);
    expect(p.x).toBeGreaterThan(200_000);
    expect(dist(m.x - p.x, m.y - p.y)).toBeLessThanOrEqual(k.hold + 1000);
    // knocked away (a revive's blast), it lets go
    m.x += k.slip * 2;
    steps(e, 1);
    expect(latched(m)).toBe(false);
  });

  it('holds on while stunned, and no more than a few ride one hero', () => {
    const k = MARSH.leech;
    const ms = [...Array(k.max + 2).keys()].map((i) => newMob(20_000, (i - 2) * 10_000, 50, 'leech'));
    const e = alone(...ms);
    steps(e, 1);
    expect(ms.filter(latched)).toHaveLength(k.max);
    const rider = ms.find(latched)!;
    rider.stun = 30;
    steps(e, 20, right);
    expect(latched(rider)).toBe(true);
  });
});

describe('mosquito ring', () => {
  it('comes every few waves of the marsh map, never with a boss, in the sandbox nor elsewhere', () => {
    const s = new Engine(MARSH_RUN).state;
    const waves = [...Array(30).keys()].filter((w) => mosquitoWave(s, w));
    expect(waves[0]).toBe(MARSH.mosquito.from);
    expect(waves[1] - waves[0]).toBe(MARSH.mosquito.every);
    expect(waves).not.toContain(20);
    expect(mosquitoWave(new Engine({ ...MARSH_RUN, chapter: 1 }).state, MARSH.mosquito.from)).toBe(false);
    expect(mosquitoWave(new Engine({ ...MARSH_RUN, waves: 0 }).state, MARSH.mosquito.from)).toBe(false);
  });

  it('rings the hero, hovers, then closes in; a hit fells one and the ring is capped', () => {
    const k = MARSH.mosquito;
    const e = alone();
    const s = e.state;
    const p = s.players[0];
    const events: SimEvent[] = [];
    mosquitoRing(s, p, events);
    expect(events.map((ev) => ev.type)).toEqual(['mosquitoes']);
    expect(standing(s, 'mosquito')).toBe(k.count);
    for (const m of s.mobs) expect(Math.abs(dist(m.x - p.x, m.y - p.y) - k.radius)).toBeLessThan(2000);
    const m = s.mobs[0];
    const at = [m.x, m.y];
    steps(e, k.hover - 1);
    expect([m.x, m.y]).toEqual(at);
    steps(e, 20);
    expect(dist(m.x - p.x, m.y - p.y)).toBeLessThan(k.radius - 50_000);
    damage(s, [], 0, p, null);
    expect(m.hp).toBe(0);
    for (let i = 0; i < 5; i++) mosquitoRing(s, p, null);
    expect(standing(s, 'mosquito')).toBe(k.maxStanding);
  });

  it('a ring the cap cuts short still closes all round the hero', () => {
    const k = MARSH.mosquito;
    const e = alone();
    const s = e.state;
    const p = s.players[0];
    // all but half a ring already stand
    for (let i = 0; i < k.maxStanding - Math.trunc(k.count / 2); i++) s.mobs.push(newMob(9_000_000, 0, 5, 'mosquito', 100));
    const before = s.mobs.length;
    mosquitoRing(s, p, null);
    const ring = s.mobs.slice(before).map((m) => normBrad(atan2B(m.y - p.y, m.x - p.x))).sort((a, b) => a - b);
    expect(ring.length).toBe(Math.trunc(k.count / 2));
    // no gap between neighbours much wider than an even share of the circle
    const gaps = ring.map((a, j) => (j + 1 < ring.length ? ring[j + 1] : ring[0] + BRAD_FULL) - a);
    expect(Math.max(...gaps)).toBeLessThan(Math.trunc((BRAD_FULL * 3) / (2 * ring.length)));
  });
});
