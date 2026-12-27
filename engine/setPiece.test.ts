import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, extraKind, mapOf, type RunConfig, TEMPLE } from './config';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { takeSnapshot } from './snapshot';
import { terrainOf } from './obstacles';
import { PLANS } from './plans';
import type { Mob, SimState } from './state';
import { STAGE, stageConfig } from './stage';
import { chainOf } from './systems/market';
import { LANE_HALF, laneOf, setHeld, setOn } from './systems/setPiece';
import { startAt } from './systems/waves';
import { wallLimit } from './walls';
import { YARD, yardGates, YARD_SIDES, type SetKind } from './yard';

// The maps' own set waves in a stage's yards (systems/setPiece.ts, docs/yard-map-waves.md).

const SCREENS = [false, true];
const MOB: Record<SetKind, Mob['kind']> = { rats: 'rat', mosquitoes: 'mosquito', pair: 'wuchang' };
/** A chapter of each map that has a set wave, and its kind. */
const KINDS: [number, SetKind][] = [[6, 'rats'], [7, 'mosquitoes'], [9, 'pair']];

/** A stage of `chapter` at `wave`, in an open yard with no sign. */
function at(chapter: number, wave: number, more: Partial<RunConfig> = {}): Engine {
  const e = new Engine({ ...DEFAULT_RUN, seed: 9, revives: 9, firstRun: false, ...stageConfig(chapter, 3), ...more });
  startAt(e.state, wave);
  play(e, YARD.pauseTicks * 2, () => e.state.wave < wave);
  expect(e.state.wave).toBe(wave);
  e.state.yard!.stage!.sign = null;
  delete e.state.yard!.plot;
  return e;
}

/** Plays up to `n` ticks while `on` holds, the heroes kept alive and no level in the way; every tick's events go to `on`. */
function play(e: Engine, n: number, on: (events: readonly SimEvent[]) => boolean): void {
  let events: readonly SimEvent[] = [];
  for (let i = 0; i < n && on(events); i++) {
    for (const p of e.state.players) {
      p.hp = p.maxHp;
      p.xp = 0;
    }
    events = e.step([]);
  }
}

const count = (s: SimState, kind: Mob['kind']) => s.mobs.filter((m) => m.kind === kind && m.hp > 0).length;
const all = (s: SimState) => s.mobs.filter((m) => m.hp > 0).length;
/** Fells `n` of the horde: a set wave comes in once as many rest. */
function fell(s: SimState, n: number): void {
  s.yard!.set!.rest = n;
}

/** Plays wave `wave` until its set wave has begun to come in, and gives the gates that warned of it. */
function entering(e: Engine): number[] {
  const s = e.state;
  play(e, STAGE.set.at + 2, () => !s.yard!.set);
  const set = s.yard!.set!;
  fell(s, STAGE.set[set.kind].held);
  const { gates } = set;
  play(e, STAGE.set.warn + 2, () => s.yard!.set!.left === STAGE.set[set.kind].count);
  return gates;
}

describe('which waves bring one', () => {
  it('are the seventh and the eleventh of a stage of maps 1, 2 and 4, never of 1-1', () => {
    for (let chapter = 1; chapter <= 20; chapter++) {
      for (const n of [1, 3, 5]) {
        const s = new Engine({ ...DEFAULT_RUN, seed: 9, ...stageConfig(chapter, n) }).state;
        const on = Array.from({ length: 17 }, (_, i) => i + 1).filter((w) => setOn(s, w));
        const has = [1, 2, 4].includes(mapOf(chapter)) && !(chapter === 1 && n === 1);
        expect([chapter, n, on]).toEqual([chapter, n, has ? [7, 11] : []]);
      }
    }
  });

  it('are none on the open field, in the prototype’s yards and on the first run', () => {
    for (const more of [{ chapter: 6 }, { chapter: 6, yard: 'five' as const }, { ...stageConfig(6, 3), firstRun: true }])
      expect(setOn(new Engine({ ...DEFAULT_RUN, ...more }).state, 7)).toBeNull();
  });

  it('are none behind a door that gives the yard an event of its own', () => {
    const { state } = at(6, 7);
    for (const sign of ['coin', 'bell', 'mark'] as const) {
      state.yard!.stage!.sign = sign;
      expect(setOn(state, 7)).toBeNull();
      expect(setHeld(state, 7)).toBe(0);
    }
    state.yard!.stage!.sign = 'blood';
    expect(setOn(state, 7)).toBe('rats');
  });

  it('need as many kills fewer as rest for it', () => {
    for (const [chapter, kind] of KINDS) {
      const waves = STAGE.set.waves;
      const with_ = at(chapter, 7).state.yard!.quota;
      const held = STAGE.set[kind].held;
      waves.length = 0;
      const without = at(chapter, 7).state.yard!.quota;
      waves.push(7, 11);
      expect(without - with_).toBe(held);
    }
  });
});

describe.each(SCREENS)('coming in (landscape: %s)', (wide) => {
  it.each(KINDS)('chapter %i: warns, comes in by the gates it warned at and stays inside the walls', (chapter, kind) => {
    for (const wave of STAGE.set.waves) {
      const e = at(chapter, wave, { wide });
      const s = e.state;
      play(e, STAGE.set.at + 2, () => !s.yard!.set);
      expect(s.waveT).toBe(STAGE.set.at - STAGE.set.warn);
      expect(count(s, MOB[kind])).toBe(0);
      const gates = entering(e).map((i) => yardGates(wide)[i]);
      const news = s.mobs.filter((m) => m.kind === MOB[kind] && m.hp > 0);
      expect(news.length).toBe(kind === 'rats' ? STAGE.set.rats.abreast : STAGE.set[kind].count);
      for (const m of news) {
        const by = gates.some((g) => {
          const [along, deep] = g.side % 2 === 0 ? [m.x - g.x, Math.abs(g.y) - Math.abs(m.y)] : [m.y - g.y, Math.abs(g.x) - Math.abs(m.x)];
          return Math.abs(along) <= YARD.gateHalf && deep >= 0 && deep <= YARD.inset + YARD.gateDepth;
        });
        expect(by).toBe(true);
      }
      // from yard 2 on the hero's own wall has no gates
      for (const g of gates) expect(YARD_SIDES[g.side]).not.toBe('bottom');
      const lim = wallLimit(s.config);
      play(e, 300, () => {
        for (const m of s.mobs) if (m.hp > 0 && (Math.abs(m.x) > lim.w || Math.abs(m.y) > lim.h)) throw new Error(`${m.kind} outside`);
        return true;
      });
    }
  });

  it('waits behind its gates until enough have fallen, and the field never holds more than it may', () => {
    for (const [chapter, kind] of KINDS) {
      const e = at(chapter, 7, { wide });
      const s = e.state;
      const { count: full, held } = STAGE.set[kind];
      let short = 0;
      let came = false;
      play(e, 900, () => {
        const { set } = s.yard!;
        if (all(s) > YARD.fieldMax) throw new Error(`${all(s)} on the field`);
        if (set && !came && set.left === full && set.t === 0) short++;
        if (set && !came && set.left < full) {
          came = true;
          expect(set.rest).toBeGreaterThanOrEqual(held);
        }
        return true;
      });
      // a hero who only stands there fells them slowly: it waited, or is waiting still
      if (kind === 'rats') expect(short).toBeGreaterThan(0);
    }
  });
});

describe('the rat tide', () => {
  it('has a clear way across in every plan', () => {
    const { state: open } = at(6, 7);
    PLANS.forEach((plan, i) => {
      for (const wide of SCREENS) {
        for (const mirror of [false, true]) {
          const state: SimState = { ...open, config: { ...open.config, wide } };
          state.yard!.plot = { plan: i, mirror, jars: [] };
          const { blocks } = terrainOf(state)!;
          const free = (k: number) => !blocks.some((b) => Math.abs(b.y - yardGates(wide)[3 + k].y) < b.h + LANE_HALF);
          expect([plan.id, wide, mirror, free(2), free(laneOf(state))]).toEqual([plan.id, wide, mirror, true, true]);
        }
      }
    });
  });

  it.each(SCREENS)('runs from wall to wall along the lane nearest the hero and is gone (landscape: %s)', (wide) => {
    const e = at(6, 7, { wide });
    const s = e.state;
    const [p] = s.players;
    p.y = yardGates(wide)[3].y;
    const dirs: number[] = [];
    let far = 0;
    const [gate] = entering(e);
    const g = yardGates(wide)[gate];
    expect(g.y).toBe(yardGates(wide)[3].y);
    p.y = -g.y;
    play(e, 600, (events) => {
      for (const ev of events) if (ev.type === 'rats') dirs.push(ev.dir);
      for (const m of s.mobs) if (m.kind === 'rat' && m.hp > 0) far = Math.max(far, -Math.sign(g.x) * m.x);
      return !!s.yard!.set;
    });
    expect(far).toBeGreaterThan(Math.abs(g.x) - YARD.inset - 2 * TEMPLE.rats.speed);
    expect(count(s, 'rat')).toBe(0);
    expect(s.yard!.set).toBeUndefined();
  });
});

describe('the pair', () => {
  it('stays chained as the horde changes sides, and is gone when the doors open', () => {
    const e = at(9, 7);
    const s = e.state;
    entering(e);
    const [a, b] = s.mobs.flatMap((m, i) => (m.kind === 'wuchang' && m.hp > 0 ? [i] : []));
    const { side } = s.yard!;
    play(e, YARD.sideTicks + 10, () => s.yard!.side === side);
    expect(s.yard!.side).not.toBe(side);
    expect([chainOf(s.mobs, a), chainOf(s.mobs, b)]).toEqual([b, a]);
    expect(count(s, 'wuchang')).toBe(2);
    play(e, YARD.sideTicks * 4, () => s.yard!.pause === 0);
    expect(s.yard!.pause).toBeGreaterThan(0);
    expect(count(s, 'wuchang')).toBe(0);
  });
});

describe.each(KINDS)('over (chapter %i)', (chapter, kind) => {
  it('brings back those who rested for it and leaves no trace in the state', () => {
    const e = at(chapter, 7);
    const s = e.state;
    entering(e);
    play(e, 200, () => s.yard!.set!.left > 0);
    const horde = all(s) - count(s, MOB[kind]);
    for (const m of s.mobs) if (m.kind === MOB[kind]) m.hp = 0;
    // four of the horde lie where they fell
    let down = 0;
    for (const m of s.mobs) {
      if (m.hp <= 0 || extraKind(m.kind) || down === 4) continue;
      m.hp = 0;
      down++;
    }
    expect(down).toBe(4);
    s.yard!.set!.rest = down;
    play(e, 1, () => true);
    expect(s.yard!.set).toBeUndefined();
    expect('set' in s.yard!).toBe(false);
    expect(all(s)).toBeGreaterThanOrEqual(horde);
  });

  it('comes to four heroes too, and into a snapshot', () => {
    const e = at(chapter, 11, { players: 4 });
    entering(e);
    expect(count(e.state, MOB[kind])).toBeGreaterThan(0);
    expect(() => JSON.stringify(takeSnapshot(e.state))).not.toThrow();
  });
});
