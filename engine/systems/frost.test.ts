import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, FROST, MOB_KINDS, type RunConfig } from '../config';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import type { PlayerCommand } from '../input';
import { dist } from '../math/fixed';
import { newMob, type Mob } from '../state';
import { damage, targetAt } from './combat';
import { frozen, mobSpeed, rolled } from './frost';
import { contactSystem } from './players';

// Chapter 3's snow mobs (docs/content.md "Enemies"): snowballs, frost children and ice tombs.

const SNOW_RUN: RunConfig = { ...DEFAULT_RUN, waves: 50, chapter: 3 };

function still(e: Engine): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0 };
}

function right(e: Engine): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 127 };
}

/** A snow run with only the hero (not kicking) and the mobs `ms`. */
function alone(...ms: Mob[]): Engine {
  const e = new Engine(SNOW_RUN);
  e.state.mobs = ms;
  e.state.players[0].kickCd = 1e6;
  return e;
}

function steps(e: Engine, n: number, cmd = still): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < n; i++) events.push(...e.step([cmd(e)]));
  return events;
}

describe('snowball', () => {
  it('rolls faster the longer it rolls, up to its top speed', () => {
    const m = newMob(9_000_000, 0, 50, 'snowball', 0);
    const e = alone(m);
    expect(mobSpeed(m)).toBe(MOB_KINDS.snowball.speed);
    const half = FROST.snowball.grow / 2;
    steps(e, half);
    expect(rolled(m)).toBe(50);
    expect(mobSpeed(m)).toBeGreaterThan(MOB_KINDS.snowball.speed);
    m.x = 9_000_000;
    steps(e, half + 10);
    expect(m.t).toBe(FROST.snowball.grow);
    expect(mobSpeed(m)).toBe(Math.trunc((MOB_KINDS.snowball.speed * FROST.snowball.topPercent) / 100));
  });

  it('a stun stops its roll from growing', () => {
    const m = newMob(9_000_000, 0, 50, 'snowball', 10);
    const e = alone(m);
    m.stun = 20;
    steps(e, 10);
    expect(m.t).toBe(10);
  });

  it('hits harder rolled, bursts on the hero and rolls in again small from afar', () => {
    const hit = (t: number) => {
      const s = alone(newMob(0, 0, 50, 'snowball', t)).state;
      s.wave = 30;
      const before = s.players[0].hp;
      const events: SimEvent[] = [];
      contactSystem(s, events);
      return { hurt: before - s.players[0].hp, events, m: s.mobs[0], p: s.players[0] };
    };
    const fresh = hit(0);
    const big = hit(FROST.snowball.grow);
    // the blow scales the raw damage before it is truncated, so it can come out one under fresh × blowPercent
    expect(Math.abs(big.hurt - Math.trunc((fresh.hurt * FROST.snowball.blowPercent) / 100))).toBeLessThanOrEqual(1);
    expect(big.events.map((ev) => ev.type)).toContain('snowburst');
    expect(big.m.t).toBe(0);
    expect(big.m.hp).toBeGreaterThan(0);
    expect(dist(big.m.x - big.p.x, big.m.y - big.p.y)).toBeGreaterThan(500_000);
  });

  it('does not burst on a hero still untouchable from the last blow', () => {
    const s = alone(newMob(0, 0, 50, 'snowball', 30)).state;
    s.players[0].hurtCd = 10;
    const events: SimEvent[] = [];
    contactSystem(s, events);
    expect(events.map((ev) => ev.type)).not.toContain('snowburst');
    expect(s.mobs[0].t).toBe(30);
  });
});

describe('frost child', () => {
  it('slows a hero within its breath', () => {
    const walk = (child: boolean) => {
      const e = alone(...(child ? [newMob(0, 0, 50, 'frostchild')] : []));
      if (child) e.state.mobs[0].stun = 1e6; // stays put by the hero's start
      steps(e, 6, right);
      return e.state.players[0].x;
    };
    const slow = walk(true);
    const free = walk(false);
    expect(slow).toBeLessThan(free);
    expect(slow).toBeGreaterThan(0);
  });
});

describe('ice tomb', () => {
  it('stands frozen, cannot be hit nor hurt, until the hero comes near; then bursts out fast', () => {
    const k = FROST.icetomb;
    const m = newMob(k.wake + 200_000, 0, 50, 'icetomb', k.wait);
    const e = alone(m);
    const s = e.state;
    const p = s.players[0];
    steps(e, 30);
    expect(frozen(m)).toBe(true);
    expect(m.x).toBe(k.wake + 200_000);
    expect(targetAt(s, 0)).toBeNull();
    damage(s, [], 0, p, null);
    expect(m.hp).toBe(50);
    const events = steps(e, 60, right);
    expect(events.map((ev) => ev.type)).toContain('thaw');
    expect(frozen(m)).toBe(false);
    expect(targetAt(s, 0)).toBe(m);
    expect(mobSpeed(m)).toBeGreaterThan(MOB_KINDS.icetomb.speed);
  });

  it('bursts out on its own once its wait runs out', () => {
    const m = newMob(3_000_000, 0, 50, 'icetomb', 10);
    const e = alone(m);
    const events = steps(e, 10);
    expect(events.map((ev) => ev.type)).toContain('thaw');
    expect(frozen(m)).toBe(false);
  });

  it('a frozen tomb by the hero does not hurt him', () => {
    const s = alone(newMob(0, 0, 50, 'icetomb', 100)).state;
    const before = s.players[0].hp;
    contactSystem(s, []);
    expect(s.players[0].hp).toBe(before);
  });
});
