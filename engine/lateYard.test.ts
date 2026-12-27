import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, extraKind, LATE, lateKind, type MobKind, type RunConfig } from './config';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { quantizeMove, type PlayerCommand } from './input';
import { terrainOf } from './obstacles';
import { PLANS } from './plans';
import { takeSnapshot } from './snapshot';
import { lateYard, STAGE, stageConfig } from './stage';
import { newMob, type Mob, type SimState } from './state';
import { crossTicks, serpentGate } from './systems/late';
import { LEFT, RIGHT } from './systems/setPiece';
import { startAt } from './systems/waves';
import { wallLimit } from './walls';
import { YARD, yardGates } from './yard';

// The late mobs in a stage's yards (systems/late.ts, docs/yard-late-mobs.md).

const SCREENS = [false, true];
const LATE_KINDS: MobKind[] = ['mask', 'serpent', 'fuse'];
/** A wave of the second yard with no set wave, elite or doors of its own. */
const WAVE = 6;

/** A stage of `chapter` at `wave`, in an open yard with no sign, its horde on. */
function at(chapter: number, wave = WAVE, more: Partial<RunConfig> = {}): Engine {
  const e = new Engine({ ...DEFAULT_RUN, seed: 9, revives: 9, firstRun: false, ...stageConfig(chapter, 3), ...more });
  startAt(e.state, wave);
  play(e, YARD.pauseTicks * 2, () => e.state.wave < wave || e.state.yard!.pause > 0 || e.state.yard!.stage!.entering);
  expect(e.state.wave).toBe(wave);
  e.state.yard!.stage!.sign = null;
  delete e.state.yard!.plot;
  return e;
}

type Steer = (tick: number) => [number, number];
const still: Steer = () => [0, 0];
/** Round and round, inside the walls. */
const round: Steer = (t) => [Math.cos(t * 0.03), Math.sin(t * 0.03)];

/** Plays up to `n` ticks while `on` holds, the heroes kept alive and no level in the way; every tick's events go to `on`. */
function play(e: Engine, n: number, on: (events: readonly SimEvent[]) => boolean, steer = still): void {
  let events: readonly SimEvent[] = [];
  for (let i = 0; i < n && on(events); i++) {
    for (const p of e.state.players) {
      p.hp = p.maxHp;
      p.xp = 0;
    }
    const tick = e.nextTick;
    events = e.step(e.state.players.map((p): PlayerCommand => ({ owner: p.owner, tick, ...quantizeMove(...steer(tick)) })));
  }
}

const standing = (s: SimState, kind: MobKind) => s.mobs.filter((m) => m.kind === kind && m.hp > 0).length;
const counts = (s: SimState) => LATE_KINDS.map((k) => standing(s, k));

/** Plays `ticks` in the yard and gives the most of each late kind that ever stood. */
function most(e: Engine, ticks: number, steer = still): number[] {
  const top = [0, 0, 0];
  play(e, ticks, () => {
    counts(e.state).forEach((n, i) => top[i] = Math.max(top[i], n));
    return true;
  }, steer);
  return top;
}

/** The late mob `m` alone with a hero, in the yard of `e`; nothing joins and nobody is kicked. */
function alone(e: Engine, m: Mob): void {
  e.state.mobs = [m];
  e.state.spawns = [];
}

/** Plays with only the late mob `m` on the field. */
function duel(e: Engine, m: Mob, n: number, on: (events: readonly SimEvent[]) => boolean, steer: Steer): void {
  const [p] = e.state.players;
  play(e, n, (events) => {
    if (!on(events)) return false;
    alone(e, m);
    p.kickCd = 1_000_000;
    return true;
  }, steer);
}

const HARD = 1_000_000_000;

describe('which yards have them', () => {
  it('are the second to the fourth of every stage from chapter 11, never the hall', () => {
    for (let chapter = 1; chapter <= 20; chapter++) {
      const { state: s } = new Engine({ ...DEFAULT_RUN, seed: 9, ...stageConfig(chapter, 3) });
      const on = [1, 2, 3, 4, 5].filter((n) => lateYard(s.config, { ...s.yard!, n }));
      expect([chapter, on]).toEqual([chapter, chapter >= LATE.mask.from ? [2, 3, 4] : []]);
    }
  });

  it('are none behind a door that gives the yard an event of its own', () => {
    const { state: s } = at(16);
    for (const sign of ['coin', 'bell', 'mark'] as const) {
      s.yard!.stage!.sign = sign;
      expect(lateYard(s.config, s.yard!)).toBe(false);
    }
    s.yard!.stage!.sign = 'blood';
    expect(lateYard(s.config, s.yard!)).toBe(true);
  });

  it('bring the kinds of their chapter, no more of each than stand there', () => {
    const { mask, fuse } = LATE;
    const { serpents } = STAGE.late;
    for (const [chapter, caps] of [[11, [mask.cap, 0, 0]], [13, [mask.cap, serpents, 0]], [16, [mask.cap2, serpents, fuse.cap]]] as const)
      expect([chapter, most(at(chapter), 300)]).toEqual([chapter, caps]);
  });

  it('are the same however long a hero runs, and for four heroes', () => {
    const caps = [LATE.mask.cap2, STAGE.late.serpents, LATE.fuse.cap];
    const ran = at(16);
    ran.state.ground!.runs[0].t = LATE.chaseEvery * 4;
    expect(most(ran, 90, round)).toEqual(caps);
    const four = at(16, WAVE, { players: 4 });
    expect(most(four, 300)).toEqual(caps);
    expect(() => JSON.stringify(takeSnapshot(four.state))).not.toThrow();
  });

  it('leave chapter 10 with no late mob and no ground', () => {
    const e = at(10);
    expect(most(e, 300, round)).toEqual([0, 0, 0]);
    expect(e.state.ground).toBeUndefined();
  });
});

describe.each(SCREENS)('coming in (landscape: %s)', (wide) => {
  it("is by a gate of the horde's side, and they keep inside the walls", () => {
    const e = at(16, WAVE, { wide });
    const s = e.state;
    const lim = wallLimit(s.config);
    s.mobs = s.mobs.filter((m) => !lateKind(m.kind));
    const seen = new Set(s.mobs);
    let came = 0;
    play(e, 600, () => {
      if (s.yard!.pause > 0) return false;
      for (const m of s.mobs) {
        if (!lateKind(m.kind)) continue;
        // a serpent's last step may end a little into the far wall's shade
        if (Math.abs(m.x) > lim.w + LATE.serpent.speed || Math.abs(m.y) > lim.h) throw new Error(`${m.kind} outside`);
        if (seen.has(m)) continue;
        seen.add(m);
        came++;
        const deep = YARD.inset + YARD.gateDepth + YARD.gateHalf;
        // none sets off across the yard before it is in
        const near = yardGates(wide).filter((o) => Math.abs(m.x - o.x) <= deep && Math.abs(m.y - o.y) <= deep);
        expect([m.kind, near.some((o) => o.side === s.yard!.side)]).toEqual([m.kind, true]);
      }
      return true;
    }, round);
    expect(came).toBeGreaterThanOrEqual(LATE.mask.cap2 + STAGE.late.serpents + LATE.fuse.cap);
  });

  it('puts a mask mark inside the walls, for a hero who runs along one', () => {
    const e = at(11, WAVE, { wide });
    const lim = wallLimit(e.state.config);
    const [p] = e.state.players;
    const m = newMob(0, 0, HARD, 'mask');
    const marks: { x: number; y: number }[] = [];
    duel(e, m, 200, (events) => {
      p.x = lim.w - 20_000;
      p.y = 0;
      for (const ev of events) if (ev.type === 'maskMark') marks.push(ev);
      return marks.length === 0;
    }, () => [1, 0]);
    expect(marks).toHaveLength(1);
    expect(Math.abs(marks[0].x)).toBeLessThanOrEqual(lim.w);
  });

  it('ends a fuse ghost’s dash at the wall it meets', () => {
    const e = at(16, WAVE, { wide });
    const s = e.state;
    const lim = wallLimit(s.config);
    const m = newMob(lim.w - 30_000, 0, HARD, 'fuse');
    // off already, straight at the wall and nowhere near the hero
    m.t = -LATE.fuse.dash + 1;
    m.vx = 20_000;
    s.players[0].x = -lim.w;
    duel(e, m, 10, () => m.hp > 0, still);
    expect(m.hp).toBe(0);
    expect(m.x).toBe(lim.w);
  });
});

describe.each(SCREENS)('the trail serpent (landscape: %s)', (wide) => {
  it('waits at a gate away from the hero, which is lit, then crosses to the one opposite', () => {
    const e = at(13, WAVE, { wide });
    const s = e.state;
    const m = newMob(0, 0, HARD, 'serpent');
    let from: SimEvent | undefined;
    duel(e, m, 200, (events) => {
      from = events.find((ev) => ev.type === 'serpent');
      return !from;
    }, round);
    expect(from).toBeDefined();
    const lit = serpentGate(s)!;
    const g = yardGates(wide)[lit.gate];
    expect(lit.t).toBeGreaterThan(STAGE.late.warn - 2);
    expect(Math.sign(g.x)).not.toBe(Math.sign(s.players[0].x) || 1);
    expect(m.y).toBe(g.y);
    const { x } = m;
    duel(e, m, lit.t, () => serpentGate(s) !== null, round);
    expect(serpentGate(s)).toBeNull();
    expect(Math.abs(m.x - x)).toBeLessThanOrEqual(LATE.serpent.speed);
    duel(e, m, crossTicks(s) + 1, () => m.t < 0, round);
    expect(m.t).toBeGreaterThan(0);
    expect(m.y).toBe(g.y);
    expect(Math.abs(m.x + x)).toBeLessThan(LATE.serpent.speed);
    expect(s.ground!.hazards.some((h) => h.kind === 'trail')).toBe(true);
  });

  it('meets no stone or pond on its way, in every plan', () => {
    const { state: s } = at(13, WAVE, { wide });
    PLANS.forEach((plan, i) => {
      for (const mirror of [false, true]) {
        s.yard!.plot = { plan: i, mirror, jars: [] };
        const { blocks } = terrainOf(s)!;
        for (const [side, x] of [[RIGHT, -900_000], [LEFT, 900_000]]) {
          for (const y of [-900_000, 0, 900_000]) {
            const m = newMob(0, 0, HARD, 'serpent');
            const e = at(13, WAVE, { wide });
            e.state.yard!.plot = { plan: i, mirror, jars: [] };
            Object.assign(e.state.players[0], { x, y });
            Object.assign(e.state.ground!.runs[0], { x: 0, y: 10_000, t: LATE.serpent.run });
            alone(e, m);
            play(e, 2, () => m.t === 0, () => [0, 1]);
            const { gate } = serpentGate(e.state)!;
            expect(Math.floor(gate / 3) * 3).toBe(side);
            const clear = !blocks.some((b) => Math.abs(b.y - m.y) < b.h + LATE.serpent.radius);
            expect([plan.id, mirror, y, clear]).toEqual([plan.id, mirror, y, true]);
          }
        }
      }
    });
  });
});

describe('beside the horde and a set wave', () => {
  it('stand in for none of it and count for no kill', () => {
    const e = at(16);
    const s = e.state;
    play(e, 300, () => counts(s).some((n) => n === 0));
    for (const m of s.mobs) if (lateKind(m.kind)) expect(extraKind(m.kind)).toBe(true);
    const { quota } = s.yard!;
    const kills = s.waveKills;
    s.mobs = s.mobs.filter((m) => lateKind(m.kind));
    for (const m of s.mobs) m.hp = 0;
    play(e, 1, () => true);
    expect([s.yard!.quota, s.waveKills]).toEqual([quota, kills]);
  });

  it('those who stand stay, but none joins until it is over', () => {
    const e = at(16, 7);
    const s = e.state;
    play(e, STAGE.set.at + 2, () => !s.yard!.set);
    expect(s.yard!.set).toBeDefined();
    const [mask] = [newMob(0, -600_000, HARD, 'mask')];
    s.mobs = [...s.mobs.filter((m) => !lateKind(m.kind)), mask];
    play(e, 300, () => s.yard!.set !== undefined);
    expect(mask.hp).toBeGreaterThan(0);
    if (s.yard!.set) expect(counts(s)).toEqual([1, 0, 0]);
    // it is over
    s.yard!.set!.left = 0;
    for (const m of s.mobs) if (m.kind === 'rat') m.hp = 0;
    play(e, 60, () => s.yard!.set !== undefined);
    expect(s.yard!.set).toBeUndefined();
    expect(most(e, 90)).toEqual([LATE.mask.cap2, STAGE.late.serpents, LATE.fuse.cap]);
  });

  it('are gone with their marks and trails as the doors open', () => {
    const e = at(16, 8);
    const s = e.state;
    play(e, YARD.sideTicks * 12, () => s.yard!.pause === 0, round);
    expect(s.yard!.pause).toBeGreaterThan(0);
    play(e, 2, () => true);
    expect(counts(s)).toEqual([0, 0, 0]);
    expect(s.ground!.hazards).toEqual([]);
  });
});
