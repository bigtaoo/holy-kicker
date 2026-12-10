import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, MAP_RULES, type RunConfig } from '../config';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import { hashState } from '../hash';
import { circle, inHazard, type Hazard } from '../hazard';
import { quantizeMove, type PlayerCommand } from '../input';
import { TRIG_ONE } from '../math/trig';
import { resumeEngine, takeSnapshot } from '../snapshot';
import { newMob, type Mob } from '../state';
import { groundOn } from './hazards';
import { ventBusy } from './props';

// The late ground (docs/content.md "Map mechanics"): hazards, props, the altar, the heroes' running.

const BIG = 1_000_000_000;

const run = (chapter: number, more: Partial<RunConfig> = {}): RunConfig => ({ ...DEFAULT_RUN, waves: 50, chapter, ...more });
const still = (e: Engine): PlayerCommand => ({ owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0 });
const east = (e: Engine): PlayerCommand => ({ owner: 0, tick: e.nextTick, ...quantizeMove(1, 0) });

/** A chapter run with only the hero (not kicking, hard to kill) and the mobs `ms`, none joining. */
function alone(chapter: number, ...ms: Mob[]): Engine {
  const e = new Engine(run(chapter));
  e.state.mobs = ms;
  const p = e.state.players[0];
  p.kickCd = BIG;
  p.maxHp = p.hp = BIG;
  // the kicker's own regen would heal a blow back at once
  p.bonus = { ...p.bonus, regen: 0 };
  return e;
}

function steps(e: Engine, n: number, cmd = still, ms?: Mob[]): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    events.push(...e.step([cmd(e)]));
    if (ms) {
      e.state.mobs = e.state.mobs.filter((m) => ms.includes(m));
      e.state.spawns = [];
    }
  }
  return events;
}

describe('hazard shapes', () => {
  it('a circle holds what is within its radius, and a body pad more', () => {
    const h = circle('gas', 0, 0, 100, 0, 1, 1, 1, 1);
    expect(inHazard(h, 70, 70)).toBe(true);
    expect(inHazard(h, 100, 20)).toBe(false);
    expect(inHazard(h, 100, 20, 10)).toBe(true);
  });

  it('a band holds `len` along its way and `radius` either side', () => {
    const h: Hazard = { ...circle('soldiers', 0, 0, 100, 0, 1, 1, 1, 1), dx: TRIG_ONE, dy: 0, len: 1000 };
    expect(inHazard(h, 900, 90)).toBe(true);
    expect(inHazard(h, 0, 150)).toBe(false);
    expect(inHazard(h, 1100, 0)).toBe(false);
    expect(inHazard({ ...h, dx: 0, dy: TRIG_ONE }, 90, 900)).toBe(true);
  });
});

describe('the late ground', () => {
  it('comes from act 2 on a chapter, never in the sandbox or the arena', () => {
    expect(groundOn(run(5))).toBe(false);
    expect(groundOn(run(6))).toBe(true);
    expect(groundOn(run(16))).toBe(true);
    expect(groundOn({ ...DEFAULT_RUN, chapter: 9 })).toBe(false);
    expect(groundOn(run(9, { arena: true }))).toBe(false);
    expect(new Engine(run(5)).state.ground).toBeUndefined();
    expect(new Engine(run(6)).state.ground).toBeDefined();
  });

  it('counts a hero running and not one standing; a slow holds him back', () => {
    const e = alone(6);
    steps(e, 100, east, []);
    const r = e.state.ground!.runs[0];
    expect(r.t).toBeGreaterThan(60);
    steps(e, 40, still, []);
    expect(r.t).toBe(0);
    const p = e.state.players[0];
    steps(e, 30, east, []);
    let x = p.x;
    steps(e, 1, east, []);
    const free = p.x - x;
    r.slow = 5;
    x = p.x;
    steps(e, 1, east, []);
    expect(p.x - x).toBeLessThan(free);
  });

  it('keeps its hazards and props through a snapshot', () => {
    const e = new Engine(run(7));
    for (let i = 0; i < 300; i++) e.step([east(e)]);
    expect(e.state.ground!.props.length).toBeGreaterThan(0);
    const copy = resumeEngine(takeSnapshot(e.state))!;
    for (let i = 0; i < 120; i++) {
      e.step([still(e)]);
      copy.step([still(copy)]);
    }
    expect(hashState(copy.state)).toBe(hashState(e.state));
  });
});

describe('map 1, the incense altar', () => {
  it('lights on its wave and pays for standing in it', () => {
    const e = alone(6);
    const s = e.state;
    s.wave = MAP_RULES.altar.from;
    s.waveT = MAP_RULES.altar.at;
    const lit = steps(e, 1, still, []).find((v) => v.type === 'mapEvent' && v.kind === 'altar');
    expect(lit).toBeDefined();
    const a = s.ground!.altar!;
    const p = s.players[0];
    p.x = a.x;
    p.y = a.y;
    const done = steps(e, MAP_RULES.altar.need + 1, still, []);
    expect(done.some((v) => v.type === 'mapEvent' && v.kind === 'altarDone')).toBe(true);
    expect(s.ground!.altars).toBe(1);
    expect(s.ground!.altar).toBeNull();
  });

  it('burns down outside and goes out after its life', () => {
    const e = alone(6);
    const g = e.state.ground!;
    g.altar = { x: 900_000, y: 0, t: 10, life: 20 };
    steps(e, 5, still, []);
    expect(g.altar.t).toBe(5);
    steps(e, 20, still, []);
    expect(g.altar).toBeNull();
    expect(g.altars).toBe(0);
  });
});

describe('map 2, marsh gas', () => {
  it('floats bubbles that let out gas when kicked, hurting the horde', () => {
    const e = alone(7);
    const g = e.state.ground!;
    steps(e, MAP_RULES.bubble.every * MAP_RULES.bubble.max + 2, still, []);
    expect(g.props.filter((q) => q.kind === 'bubble').length).toBe(MAP_RULES.bubble.max);
    const q = g.props[0];
    const mob = newMob(q.x + 100_000, q.y, BIG, 'chaser');
    e.state.mobs = [mob];
    const p = e.state.players[0];
    p.x = q.x;
    p.y = q.y;
    const events = steps(e, MAP_RULES.kick + MAP_RULES.bubble.warn + 2, still, [mob]);
    expect(events.some((v) => v.type === 'propBreak' && v.kind === 'bubble')).toBe(true);
    expect(events.some((v) => v.type === 'burst' && v.kind === 'gas')).toBe(true);
    expect(mob.hp).toBeLessThan(BIG);
  });
});

describe('the lead hero', () => {
  it('keeps the mechanic going round a hero still standing when the first one is down', () => {
    const e = new Engine(run(7, { players: 2 }));
    e.state.mobs = [];
    const [down, up] = e.state.players;
    down.dead = true;
    up.maxHp = up.hp = BIG;
    up.kickCd = BIG;
    up.x = 5_000_000;
    steps(e, MAP_RULES.bubble.every * MAP_RULES.bubble.max + 2, still, []);
    const g = e.state.ground!;
    expect(g.props.length).toBe(MAP_RULES.bubble.max);
    for (const q of g.props) expect(Math.hypot(q.x - up.x, q.y - up.y)).toBeLessThanOrEqual(MAP_RULES.far);
  });
});

describe('map 3, ice pillars', () => {
  it('stand solid, and freeze the mobs round when broken', () => {
    const e = alone(8);
    const g = e.state.ground!;
    steps(e, 2, still, []);
    const q = g.props[0];
    expect(q.kind).toBe('pillar');
    // a mob walked into it is put back out
    const inside = newMob(q.x, q.y + 10_000, BIG, 'chaser');
    const near = newMob(q.x + 150_000, q.y, BIG, 'chaser');
    e.state.mobs = [inside, near];
    steps(e, 1, still, [inside, near]);
    expect(Math.hypot(inside.x - q.x, inside.y - q.y)).toBeGreaterThanOrEqual(q.radius + MAP_RULES.body - 1);
    const p = e.state.players[0];
    p.x = q.x + q.radius + MAP_RULES.touch;
    p.y = q.y;
    const events = steps(e, MAP_RULES.kick + 1, still, [inside, near]);
    expect(events.some((v) => v.type === 'propBreak' && v.kind === 'pillar')).toBe(true);
    expect(near.stun).toBeGreaterThan(0);
  });

  it("break under a late mob's strike too, though it spares the horde", () => {
    const e = alone(8);
    const g = e.state.ground!;
    steps(e, 2, still, []);
    const q = g.props[0];
    const p = e.state.players[0];
    p.x = q.x + q.radius + 300_000;
    p.y = q.y;
    g.hazards.push(circle('mask', q.x, q.y, 100_000, 1, 3, 3, 1, 0));
    const events = steps(e, 3, still, []);
    expect(events.some((v) => v.type === 'propBreak' && v.kind === 'pillar')).toBe(true);
  });
});

describe('map 4, the ghost soldiers', () => {
  it('march through on their wave, cutting down the horde in the way', () => {
    const e = alone(9);
    const s = e.state;
    s.wave = MAP_RULES.soldiers.from;
    s.waveT = MAP_RULES.soldiers.at;
    const p = s.players[0];
    const events = steps(e, 1, still, []);
    expect(events.some((v) => v.type === 'mapEvent' && v.kind === 'soldiers')).toBe(true);
    const band = s.ground!.hazards.find((h) => h.kind === 'soldiers')!;
    // a mob standing just past the hero on the band's way
    const mob = newMob(p.x + Math.trunc((band.dx * 300_000) / TRIG_ONE), p.y + Math.trunc((band.dy * 300_000) / TRIG_ONE), band.mobHurt,
      'chaser');
    s.mobs = [mob];
    const hp0 = p.hp;
    const march = steps(e, MAP_RULES.soldiers.warn + MAP_RULES.soldiers.march, still, [mob]);
    // one blow fells it (the ghost market may bring it back as a newcomer)
    expect(march.some((v) => v.type === 'hit' && v.kind === 'mob' && v.value === band.mobHurt)).toBe(true);
    expect(p.hp).toBeLessThan(hp0);
    expect(s.ground!.hazards.some((h) => h.kind === 'soldiers')).toBe(false);
  });

  it('miss a hero who steps out of their lane', () => {
    const e = alone(9);
    const s = e.state;
    s.wave = MAP_RULES.soldiers.from;
    s.waveT = MAP_RULES.soldiers.at;
    steps(e, 1, still, []);
    const band = s.ground!.hazards.find((h) => h.kind === 'soldiers')!;
    const p = s.players[0];
    // a side step across the lane
    p.x += Math.trunc((-band.dy * (band.radius + MAP_RULES.body + 50_000)) / TRIG_ONE);
    p.y += Math.trunc((band.dx * (band.radius + MAP_RULES.body + 50_000)) / TRIG_ONE);
    const hp0 = p.hp;
    steps(e, MAP_RULES.soldiers.warn + MAP_RULES.soldiers.march, still, []);
    expect(p.hp).toBe(hp0);
  });
});

describe('map 5, vents', () => {
  it('stand round the hero and erupt on their beats; they cannot break', () => {
    const e = alone(10);
    const g = e.state.ground!;
    steps(e, 1, still, []);
    expect(g.props.length).toBe(MAP_RULES.vent.count);
    const q = g.props[0];
    const p = e.state.players[0];
    p.x = q.x;
    p.y = q.y;
    const events = steps(e, MAP_RULES.vent.beat + MAP_RULES.vent.warn + 1, still, []);
    expect(events.filter((v) => v.type === 'burst' && v.kind === 'vent').length).toBeGreaterThanOrEqual(MAP_RULES.vent.count);
    expect(events.some((v) => v.type === 'propBreak')).toBe(false);
    expect(g.props).toContain(q);
  });

  it('start a full wind-up from their first eruption, so none looks due', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const e = new Engine(run(10, { seed }));
      e.state.mobs = [];
      steps(e, 1, still, []);
      const g = e.state.ground!;
      // busy (glowing) only over a real eruption, one that went off on its first tick
      for (const q of g.props) expect(ventBusy(q)).toBe(g.hazards.some((h) => h.kind === 'vent' && h.x === q.x && h.y === q.y));
    }
  });

  it('stay over an eruption until it has died down, then come back near the hero', () => {
    const e = alone(10);
    const g = e.state.ground!;
    steps(e, 1, still, []);
    const q = g.props[0];
    q.t = 1;
    steps(e, 1, still, []);
    expect(g.hazards.some((h) => h.kind === 'vent' && h.x === q.x && h.y === q.y)).toBe(true);
    // the hero is suddenly far away: the vent waits out its blast and glow where it is
    const p = e.state.players[0];
    p.x = q.x + 3 * MAP_RULES.far;
    const at = { x: q.x, y: q.y };
    steps(e, 2 * MAP_RULES.vent.warn - 2, still, []);
    expect({ x: q.x, y: q.y }).toEqual(at);
    steps(e, 3, still, []);
    expect(q.x).not.toBe(at.x);
  });
});
