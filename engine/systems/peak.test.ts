import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, PEAK, type RunConfig } from '../config';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import type { PlayerCommand } from '../input';
import { dist } from '../math/fixed';
import { BRAD_QUARTER } from '../math/trig';
import { newMob, type Mob } from '../state';
import { resetMob } from './marsh';
import { beamOf, hookLine, peakStill } from './peak';

// Chapter 5's Demon Peak mobs (docs/content.md "Enemies"): drum demons, eye pillars and soul hooks.

const PEAK_RUN: RunConfig = { ...DEFAULT_RUN, waves: 50, chapter: 5 };

function still(e: Engine): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0 };
}

/** A Demon Peak run with only the hero (not kicking) and the mobs `ms`. */
function alone(...ms: Mob[]): Engine {
  const e = new Engine(PEAK_RUN);
  e.state.mobs = ms;
  e.state.players[0].kickCd = 1e6;
  for (const m of ms) resetMob(e.state, m);
  return e;
}

function steps(e: Engine, n: number, cmd = still): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < n; i++) events.push(...e.step([cmd(e)]));
  return events;
}

describe('drum demon', () => {
  it('beats with the hero in range, and the mobs around it run fast', () => {
    const drum = newMob(0, 600_000, 50, 'drum');
    const near = newMob(150_000, 600_000, 50, 'chaser');
    const far = newMob(0, -1_400_000, 50, 'chaser');
    const e = alone(drum, near, far);
    const events = steps(e, PEAK.drum.beat + PEAK.drum.spread + 1);
    const beat = events.find((ev) => ev.type === 'drum');
    expect(beat).toBeDefined();
    expect(near.haste).toBeGreaterThan(0);
    expect(far.haste).toBe(0);
  });

  it('keeps quiet with no hero in range', () => {
    const e = alone(newMob(0, 3_000_000, 50, 'drum'));
    e.state.players[0].x = 0;
    const types = steps(e, PEAK.drum.beat + PEAK.drum.spread + 1).map((ev) => ev.type);
    expect(types).not.toContain('drum');
  });
});

describe('eye pillar', () => {
  it('walks in, plants itself and sweeps its beam round; the beam hurts', () => {
    const m = newMob(0, 1_200_000, 300, 'eyepillar');
    const e = alone(m);
    const s = e.state;
    const p = s.players[0];
    expect(beamOf(m)).toBeNull();
    let n = 0;
    while (!peakStill(m) && n++ < 300) steps(e, 1);
    expect(peakStill(m)).toBe(true);
    expect(dist(m.x - p.x, m.y - p.y)).toBeLessThanOrEqual(PEAK.eyepillar.plant);
    const a0 = beamOf(m)!;
    const at = [m.x, m.y];
    steps(e, 5);
    expect(beamOf(m)).not.toBe(a0);
    expect([m.x, m.y]).toEqual(at);
    // it started turned away; within a full turn it sweeps over the hero
    const hp = p.hp;
    steps(e, PEAK.eyepillar.turn);
    expect(p.hp).toBeLessThan(hp);
  });

  it('a stunned pillar holds its beam still and shows none', () => {
    const m = newMob(0, 400_000, 300, 'eyepillar');
    const e = alone(m);
    steps(e, 1);
    const a = m.vx;
    m.stun = 10;
    steps(e, 3);
    expect(m.vx).toBe(a);
    expect(beamOf(m)).toBeNull();
  });
});

describe('soul hook', () => {
  it('stares, throws and pulls a hero on its line toward it', () => {
    const m = newMob(0, 340_000, 50, 'hook');
    const e = alone(m);
    const s = e.state;
    const p = s.players[0];
    m.t = PEAK.hook.warn + 1;
    const warned = steps(e, 1).map((ev) => ev.type);
    expect(warned).toContain('hookWarn');
    const line = hookLine(m)!;
    expect(line.pulling).toBe(false);
    // the hero lies below it
    expect(line.dy).toBeLessThan(-900);
    const hp = p.hp;
    const types = steps(e, PEAK.hook.warn).map((ev) => ev.type);
    expect(types).toContain('hooked');
    expect(p.hp).toBeLessThan(hp);
    expect(hookLine(m)!.pulling).toBe(true);
    const d0 = dist(m.x - p.x, m.y - p.y);
    steps(e, PEAK.hook.pullTicks);
    const d1 = dist(m.x - p.x, m.y - p.y);
    expect(d1).toBeLessThan(d0);
    expect(d1).toBeGreaterThanOrEqual(PEAK.hook.near - 1);
    expect(hookLine(m)).toBeNull();
  });

  it('misses a hero who steps off its line', () => {
    const m = newMob(0, 340_000, 50, 'hook');
    const e = alone(m);
    const p = e.state.players[0];
    m.t = PEAK.hook.warn + 1;
    steps(e, 1);
    const side = (x: Engine): PlayerCommand => ({ owner: 0, tick: x.nextTick, moveBrad: BRAD_QUARTER * 2, moveMag: 127 });
    const hp = p.hp;
    const types = steps(e, PEAK.hook.warn, side).map((ev) => ev.type);
    expect(types).not.toContain('hooked');
    expect(p.hp).toBe(hp);
  });

  it('does not stare from off the screen, in range or not', () => {
    // in its range but past a phone screen's side
    const m = newMob(530_000, 0, 50, 'hook');
    const e = alone(m);
    m.t = PEAK.hook.warn + 1;
    expect(steps(e, 5).map((ev) => ev.type)).not.toContain('hookWarn');
    expect(hookLine(m)).toBeNull();
  });

  it('is not held back by a hook that fell while pulling', () => {
    const dead = newMob(-200_000, 340_000, 50, 'hook');
    const m = newMob(0, 340_000, 50, 'hook');
    const e = alone(dead, m);
    // as a boss fight leaves a fallen mob: health 0, its state as it was
    dead.hp = 0;
    dead.t = -3;
    m.t = PEAK.hook.warn + 1;
    const types = steps(e, PEAK.hook.warn + 1).map((ev) => ev.type);
    expect(types).toContain('hooked');
  });
});
