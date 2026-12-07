import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, TEMPLE, VIEW, type RunConfig } from '../config';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import type { PlayerCommand } from '../input';
import { newMob, underground, type Mob } from '../state';
import { downMob, recast } from './combat';
import { dropGem } from './drops';
import { standing } from './ghost';
import { contactSystem } from './players';
import { jarBreaks, ratTide, ratWave } from './temple';
import { openingShare } from './waves';
import { beginWave } from './waveStep';

// Chapter 1's temple mobs (docs/content.md "Enemies"): ghost jars, rat tides, hungry ghosts,
// night crows and tomb beasts, and the temple map's horde taking in the wave's newcomers.

const TEMPLE_RUN: RunConfig = { ...DEFAULT_RUN, waves: 50, chapter: 1 };

function still(e: Engine): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0 };
}

/** A temple run with only the hero (not kicking) and the mobs `ms`. */
function alone(...ms: Mob[]): Engine {
  const e = new Engine(TEMPLE_RUN);
  e.state.mobs = ms;
  e.state.players[0].kickCd = 1e6;
  return e;
}

function steps(e: Engine, n: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < n; i++) events.push(...e.step([still(e)]));
  return events;
}

describe('temple horde', () => {
  it('recasts the opening crowd as it comes back: fox runners, ghost jars, night crows, hungry ghosts and tomb beasts', () => {
    const e = new Engine(TEMPLE_RUN);
    const s = e.state;
    const count = (k: string) => s.mobs.filter((m) => m.kind === k).length;
    expect(count('chaser')).toBe(s.mobs.length);
    // the whole opening crowd rested (as it does through a boss fight) and comes back on wave 13
    for (const m of s.mobs) m.hp = 0;
    beginWave(s, 13);
    for (const k of ['runner', 'jar', 'crow', 'hungry', 'beast']) expect(count(k)).toBeGreaterThan(0);
    const m = newMob(0, 0, 10, 'chaser');
    s.wave = 13;
    recast(s, m, 23);
    expect(m.kind).toBe('beast');
    recast(s, m, 44);
    expect(m.kind).toBe('hungry');
    recast(s, m, 0);
    expect(m.kind).toBe('chaser');
    // pack mobs keep their kind, the marsh recasts too, and maps 4 and 5 and the sandbox do not
    const wisp = newMob(0, 0, 10, 'swarm');
    recast(s, wisp, 23);
    expect(wisp.kind).toBe('swarm');
    const marsh = new Engine({ ...TEMPLE_RUN, chapter: 2 }).state;
    marsh.wave = 13;
    recast(marsh, m, 23);
    expect(m.kind).toBe('leech');
    m.kind = 'chaser';
    const ghosts = new Engine({ ...TEMPLE_RUN, chapter: 4 }).state;
    ghosts.wave = 13;
    recast(ghosts, m, 23);
    expect(m.kind).toBe('chaser');
    const sandbox = new Engine({ ...TEMPLE_RUN, waves: 0 }).state;
    recast(sandbox, m, 23);
    expect(m.kind).toBe('chaser');
  });

  it('a ghost jar breaks into wisps as it falls, up to a cap', () => {
    const e = alone(newMob(1_000_000, 0, 30, 'jar'));
    const s = e.state;
    downMob(s, [], 0, s.players[0], false);
    e.step([still(e)]);
    expect(standing(s, 'swarm')).toBe(TEMPLE.jar.wisps);
    for (let k = 0; k < TEMPLE.jar.maxWisps; k++) jarBreaks(s, 1_000_000, 0);
    e.step([still(e)]);
    expect(standing(s, 'swarm')).toBe(TEMPLE.jar.maxWisps);
  });
});

describe('rat tides', () => {
  it('come every few waves of the temple map from wave 4, never in the sandbox nor elsewhere', () => {
    const s = new Engine(TEMPLE_RUN).state;
    const waves = [...Array(16).keys()].filter((w) => ratWave(s, w));
    expect(waves).toEqual([4, 7, 10, 13]);
    expect(ratWave(new Engine({ ...TEMPLE_RUN, chapter: 2 }).state, 4)).toBe(false);
    expect(ratWave(new Engine({ ...TEMPLE_RUN, waves: 0 }).state, 4)).toBe(false);
  });

  it('run a line of rats across the screen and go once past', () => {
    const e = alone();
    const s = e.state;
    const p = s.players[0];
    const events: SimEvent[] = [];
    ratTide(s, p, events);
    const rats = s.mobs.filter((m) => m.kind === 'rat');
    expect(rats).toHaveLength(TEMPLE.rats.count);
    expect(events).toEqual([expect.objectContaining({ type: 'rats' })]);
    const side = Math.sign(rats[0].x - p.x);
    for (const r of rats) {
      expect(Math.abs(r.x - p.x)).toBeGreaterThan(VIEW.halfW);
      expect(Math.sign(r.vx)).toBe(-side);
    }
    const life = rats[0].t;
    steps(e, life - 1);
    // all still running, now past the far side of the screen
    expect(rats.every((r) => r.hp > 0)).toBe(true);
    for (const r of rats) expect((r.x - p.x) * side).toBeLessThan(-VIEW.halfW);
    steps(e, 1);
    expect(rats.every((r) => underground(r))).toBe(true);
    // the next tide takes the fallen rats again
    ratTide(s, p, null);
    expect(s.mobs.filter((m) => m.kind === 'rat')).toHaveLength(TEMPLE.rats.count);
  });
});

describe('night crow', () => {
  it('stares along its line at the hero, dives down it and starts over; a stun holds it', () => {
    const crow = newMob(400_000, 0, 30, 'crow');
    const e = alone(crow);
    const k = TEMPLE.crow;
    crow.t = k.warn + 1;
    steps(e, 1);
    expect(crow.t).toBe(k.warn);
    expect(crow.vx).toBe(-k.diveSpeed);
    expect(crow.vy).toBe(0);
    const x = crow.x;
    crow.stun = 5;
    steps(e, 1);
    expect(crow.t).toBe(k.warn);
    crow.stun = 0;
    const stare = steps(e, k.warn);
    expect(crow.x).toBe(x);
    expect(crow.t).toBe(-k.diveTicks);
    expect(stare.filter((ev) => ev.type === 'dive')).toHaveLength(1);
    steps(e, k.diveTicks);
    expect(crow.x).toBe(x - k.diveTicks * k.diveSpeed);
    expect(crow.t).toBeGreaterThanOrEqual(k.cooldown);
    expect(crow.t).toBeLessThanOrEqual(k.cooldown + k.spread);
  });

  it('waits while the hero is out of range', () => {
    const crow = newMob(2_000_000, 0, 30, 'crow');
    const e = alone(crow);
    crow.t = TEMPLE.crow.warn + 1;
    e.state.players[0].x = 0;
    // walking in, it stops counting down until it is within range
    steps(e, 1);
    expect(crow.t).toBe(TEMPLE.crow.warn + 1);
  });
});

describe('hungry ghost', () => {
  it('eats the nearest gem and drops what it ate and half again when it falls', () => {
    const ghost = newMob(1_000_000, 0, 30, 'hungry');
    const e = alone(ghost);
    const s = e.state;
    dropGem(s, 1_100_000, 0, 6);
    const events = steps(e, 30);
    expect(s.gems).toHaveLength(0);
    expect(ghost.ate).toBe(6);
    expect(events.filter((ev) => ev.type === 'gulp')).toHaveLength(1);
    downMob(s, [], 0, s.players[0], false);
    expect(s.gems.map((g) => g.value)).toEqual([9]);
    expect(ghost.ate).toBe(0);
  });
});

describe('tomb beast', () => {
  it('drops three gems and hits half again as hard as a chaser', () => {
    const e = alone(newMob(1_000_000, 0, 30, 'beast'));
    const s = e.state;
    s.wave = 30;
    expect(openingShare(s.wave, 1)).toBeGreaterThanOrEqual(100);
    downMob(s, [], 0, s.players[0], true);
    expect(s.gems.reduce((n, g) => n + g.value, 0)).toBe(TEMPLE.beast.gems);
    const hit = (kind: 'beast' | 'chaser') => {
      const t = alone(newMob(0, 0, 30, kind)).state;
      t.wave = 30;
      const before = t.players[0].hp;
      contactSystem(t, []);
      return before - t.players[0].hp;
    };
    expect(hit('beast')).toBe(Math.trunc((hit('chaser') * TEMPLE.beast.hurtPercent) / 100));
  });

  it('shoves through a crowd that holds a chaser back', () => {
    /** How close a mob of `kind` gets to the hero in 90 ticks, behind a crowd already at him. */
    const reach = (kind: 'beast' | 'chaser') => {
      const crowd = [...Array(7).keys()].map((i) => newMob(90_000, (i - 3) * 50_000, 30, 'chaser'));
      const e = alone(newMob(250_000, 0, 30, kind), ...crowd);
      steps(e, 90);
      return e.state.mobs[0].x;
    };
    expect(reach('beast')).toBeLessThan(reach('chaser'));
  });
});
