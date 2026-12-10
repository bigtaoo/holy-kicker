import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, LATE, type RunConfig } from '../config';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import { quantizeMove, type PlayerCommand } from '../input';
import { dist } from '../math/fixed';
import { newMob, type Mob } from '../state';
import { lateStill } from './still';

// The late mobs (docs/enemies.md "Late mobs"): mask dancers, trail serpents and fuse ghosts come
// for a hero who keeps running and leave one who stands.

const BIG = 1_000_000_000;

function run(chapter: number): RunConfig {
  return { ...DEFAULT_RUN, waves: 50, chapter };
}

const still = (e: Engine): PlayerCommand => ({ owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0 });
const east = (e: Engine): PlayerCommand => ({ owner: 0, tick: e.nextTick, ...quantizeMove(1, 0) });

/** A chapter run with only the hero (not kicking, hard to kill) and the mobs `ms`, no more joining. */
function alone(chapter: number, ...ms: Mob[]): Engine {
  const e = new Engine(run(chapter));
  const s = e.state;
  s.mobs = ms;
  const p = s.players[0];
  p.kickCd = BIG;
  p.maxHp = p.hp = BIG;
  // the kicker's own regen would heal a blow back at once
  p.bonus = { ...p.bonus, regen: 0 };
  return e;
}

function steps(e: Engine, n: number, cmd = still, keep?: (e: Engine) => void): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    events.push(...e.step([cmd(e)]));
    keep?.(e);
  }
  return events;
}

/** Keeps only the mobs given (the late kinds join on their own every second). */
const only = (ms: Mob[]) => (e: Engine) => {
  e.state.mobs = e.state.mobs.filter((m) => ms.includes(m));
  e.state.spawns = [];
};

describe('mask dancer', () => {
  it('marks where a running hero will be and strikes there, slowing him', () => {
    const m = newMob(300_000, 300_000, BIG, 'mask');
    const e = alone(11, m);
    const p = e.state.players[0];
    let marked: { x: number; y: number } | undefined;
    let hpBefore = 0;
    for (let i = 0; i < 200 && !marked; i++) {
      hpBefore = p.hp;
      const ev = e.step([east(e)]).find((v) => v.type === 'maskMark');
      only([m])(e);
      if (ev && ev.type === 'maskMark') marked = { x: ev.x, y: ev.y };
    }
    expect(marked).toBeDefined();
    // ahead of him on his way
    expect(marked!.x).toBeGreaterThan(p.x);
    expect(lateStill(m)).toBe(true);
    // he stops dead in the mark and takes the strike
    p.x = marked!.x;
    p.y = marked!.y;
    const events = steps(e, LATE.mask.warn + 1, still, only([m]));
    expect(events.some((v) => v.type === 'burst' && v.kind === 'mask')).toBe(true);
    expect(p.hp).toBeLessThan(hpBefore);
    expect(e.state.ground!.runs[0].slow).toBeGreaterThan(0);
    // it rests where it struck
    expect(m.x).toBe(marked!.x);
    expect(m.t).toBeGreaterThan(0);
  });

  it('lands with its strike even when stunned while marking', () => {
    const m = newMob(300_000, 300_000, BIG, 'mask');
    const e = alone(11, m);
    let marked: { x: number; y: number } | undefined;
    for (let i = 0; i < 200 && !marked; i++) {
      const ev = e.step([east(e)]).find((v) => v.type === 'maskMark');
      only([m])(e);
      if (ev && ev.type === 'maskMark') marked = { x: ev.x, y: ev.y };
    }
    expect(marked).toBeDefined();
    // an ice pillar's nova (or a spell) freezes it for longer than its wind-up
    m.stun = 3 * LATE.mask.warn;
    let struck = -1;
    let landed = -1;
    for (let i = 0; i <= LATE.mask.warn && landed < 0; i++) {
      if (e.step([still(e)]).some((v) => v.type === 'burst' && v.kind === 'mask')) struck = i;
      only([m])(e);
      if (m.x === marked!.x && m.y === marked!.y) landed = i;
    }
    expect(struck).toBeGreaterThanOrEqual(0);
    expect(landed).toBe(struck);
    expect(lateStill(m)).toBe(false);
  });

  it('strikes a hero who has kept running harder, a quarter more each 20 s', () => {
    const hurtAfter = (ran: number) => {
      const m = newMob(300_000, 300_000, BIG, 'mask');
      const e = alone(11, m);
      for (let i = 0; i < 200; i++) {
        e.state.ground!.runs[0].t = Math.max(e.state.ground!.runs[0].t, ran);
        if (e.step([east(e)]).some((v) => v.type === 'maskMark')) break;
        only([m])(e);
      }
      return e.state.ground!.hazards.find((h) => h.kind === 'mask')!.hurt;
    };
    const fresh = hurtAfter(0);
    expect(hurtAfter(4 * LATE.chaseEvery)).toBe(fresh * 2);
  });

  it('leaves a hero who stands alone', () => {
    const m = newMob(300_000, 300_000, BIG, 'mask');
    const e = alone(11, m);
    const types = steps(e, 200, still, only([m])).map((v) => v.type);
    expect(types).not.toContain('maskMark');
  });

  it('does not come before act 3', () => {
    const e = alone(10);
    steps(e, 60);
    expect(e.state.spawns.some((sp) => sp.kind === 'mask') || e.state.mobs.some((m) => m.kind === 'mask')).toBe(false);
  });

  it('joins from chapter 11', () => {
    const e = alone(11);
    steps(e, LATE.joinEvery + 1);
    expect(e.state.mobs.some((m) => m.kind === 'mask') || e.state.spawns.some((sp) => sp.kind === 'mask')).toBe(true);
  });
});

describe('trail serpent', () => {
  it('comes up ahead of a running hero and crosses his line, leaving a trail', () => {
    const m = newMob(-600_000, 0, BIG, 'serpent');
    const e = alone(13, m);
    const p = e.state.players[0];
    let seen = false;
    for (let i = 0; i < 200 && !seen; i++) {
      seen = e.step([east(e)]).some((v) => v.type === 'serpent');
      only([m])(e);
    }
    expect(seen).toBe(true);
    // ahead of him and off his line
    expect(m.x).toBeGreaterThan(p.x);
    expect(Math.abs(m.y - p.y)).toBeGreaterThan(LATE.serpent.side / 2);
    const y0 = m.y;
    steps(e, LATE.serpent.cross, still, only([m]));
    expect(Math.sign(m.y - p.y)).not.toBe(Math.sign(y0 - p.y));
    expect(e.state.ground!.hazards.filter((h) => h.kind === 'trail').length).toBeGreaterThan(5);
    expect(m.t).toBe(LATE.serpent.cooldown);
  });
});

describe('fuse ghost', () => {
  it('lights behind a running hero, dashes and blows up on him', () => {
    const m = newMob(-350_000, 0, BIG, 'fuse');
    const e = alone(16, m);
    const p = e.state.players[0];
    const hp0 = p.hp;
    const events: SimEvent[] = [];
    for (let i = 0; i < 400 && !events.some((v) => v.type === 'burst'); i++) {
      events.push(...e.step([east(e)]));
      only([m])(e);
      // it keeps behind him until it lights
      if (!events.some((v) => v.type === 'fuseLit')) m.x = p.x - 350_000;
    }
    expect(events.some((v) => v.type === 'fuseLit')).toBe(true);
    const burst = events.find((v) => v.type === 'burst');
    expect(burst && burst.type === 'burst' && burst.kind).toBe('fuse');
    expect(p.hp).toBeLessThan(hp0);
    expect(m.hp).toBe(0);
  });

  it('marks a hero who stands near and blows up where it is, the horde round it hurt', () => {
    const m = newMob(150_000, 0, BIG, 'fuse');
    const near = newMob(150_000, 100_000, BIG, 'chaser');
    const e = alone(16, m, near);
    const events = steps(e, LATE.fuse.mark + 3, still, only([m, near]));
    expect(events.some((v) => v.type === 'fuseLit')).toBe(true);
    const burst = events.find((v) => v.type === 'burst');
    expect(burst && burst.type === 'burst' && dist(burst.x - m.x, burst.y - m.y)).toBe(0);
    expect(near.hp).toBeLessThan(BIG);
  });
});
