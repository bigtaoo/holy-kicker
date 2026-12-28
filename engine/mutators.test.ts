import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, HERO, MOB_KINDS, type RunConfig } from './config';
import { MONK_STATS } from './content';
import { Engine } from './Engine';
import { MUTATOR_IDS, MUTATORS, mutatorBonus, mutatorOf, mutatorSpeed } from './mutators';
import { gainXp } from './systems/build';
import { stageConfig } from './stage';
import { eliteKinds, isEliteWave, startAt } from './systems/waves';
import { beginWave } from './systems/waveStep';

// The challenge mutators (docs/live-ops.md "Challenges"): one rule bent for everyone in the run.

const RUN: RunConfig = { ...DEFAULT_RUN, waves: 50, chapter: 2 };

describe('mutators', () => {
  it('knows its ids and plays an unknown or missing one as none', () => {
    expect(MUTATOR_IDS.map(mutatorOf)).toEqual([...MUTATOR_IDS]);
    expect([mutatorOf('nope'), mutatorOf(null), mutatorOf(undefined)]).toEqual([null, null, null]);
  });

  it('elites: brings one more of the first elite on every elite wave, on top of hard mode', () => {
    expect(eliteKinds(1, 10, 50, false, 'elites')).toEqual(['charger', 'charger']);
    expect(eliteKinds(2, 45, 50, false, 'elites')).toEqual(['toadKing', 'charger', 'toadKing']);
    expect(eliteKinds(1, 10, 50, true, 'elites')).toEqual(['charger', 'charger', 'charger']);
    expect(eliteKinds(1, 10, 50, false, 'swift')).toEqual(['charger']);
    const e = new Engine({ ...RUN, mutator: 'elites' });
    beginWave(e.state, 10);
    expect(e.state.elites).toHaveLength(1 + MUTATORS.elites.more);
  });

  it('elites: a yard of a stage takes one elite and one more of it, in every stage and in no other mutator', () => {
    for (const chapter of [1, 2, 5, 20]) {
      for (const n of [1, 2, 3, 4, 5]) {
        const { waves } = stageConfig(chapter, n);
        // the elites waiting in each elite wave of the yards before the hall
        const comes = (mutator: RunConfig['mutator'], hard: boolean) =>
          Array.from({ length: waves - 1 }, (_, i) => i + 1).filter((w) => isEliteWave(w, waves)).map((wave) => {
            const e = new Engine({ ...DEFAULT_RUN, ...stageConfig(chapter, n), seed: 5, firstRun: false, hard, mutator });
            startAt(e.state, wave);
            beginWave(e.state, wave);
            return e.state.elites.map((b) => b.kind);
          });
        const alone = comes(null, true);
        expect(alone).toHaveLength(3);
        for (const kinds of alone) expect(kinds).toHaveLength(1);
        for (const m of ['swift', 'glass'] as const) expect(comes(m, true)).toEqual(alone);
        for (const hard of [true, false])
          expect(comes('elites', hard)).toEqual(alone.map(([kind]) => new Array(1 + MUTATORS.elites.more).fill(kind)));
      }
    }
  });

  it('swift: the horde walks faster, nothing else does', () => {
    const v = MOB_KINDS.chaser.speed;
    expect(mutatorSpeed(v, 'swift')).toBe(Math.trunc((v * MUTATORS.swift.speedPercent) / 100));
    expect(mutatorSpeed(v, 'swift')).toBeGreaterThan(v);
    expect(mutatorSpeed(v, null)).toBe(v);
    const walked = (mutator: RunConfig['mutator']) => {
      const e = new Engine({ ...RUN, mutator });
      const m = e.state.mobs[0];
      const p = e.state.players[0];
      const before = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);
      for (let i = 0; i < 10; i++) e.step([{ owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0 }]);
      return before - (Math.abs(m.x - p.x) + Math.abs(m.y - p.y));
    };
    expect(walked('swift')).toBeGreaterThan(walked(null));
  });

  it('glass: the hero starts with half the base health and gains double XP', () => {
    expect(mutatorBonus({ maxHp: 20 }, 'glass')).toEqual({ maxHp: -30, xp: 100 });
    expect(mutatorBonus({ maxHp: 20 }, 'elites')).toEqual({ maxHp: 20 });
    const p = new Engine({ ...RUN, mutator: 'glass' }).state.players[0];
    // half the base, and the kicker's own +15 % on top (MONK_STATS)
    const max = Math.trunc((HERO.hp * (50 + (MONK_STATS.kicker.maxHp ?? 0))) / 100);
    expect([p.hp, p.maxHp]).toEqual([max, max]);
    const q = new Engine(RUN).state.players[0];
    gainXp(p, 10);
    gainXp(q, 10);
    expect(p.xp).toBe(2 * q.xp);
  });
});
