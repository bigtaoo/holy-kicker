import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, type RunConfig } from '../config';
import { MAX_LEVEL, OPENING_DEAL, SPELL_CAST, xpToNext, type SpellId } from '../content';
import { Engine } from '../Engine';
import { hashState } from '../hash';
import type { PlayerCommand } from '../input';
import { balanceReport } from '../bot/balance';
import { cardPool, techniqueOf } from './build';

// The technique (RunConfig.technique, docs/mastery.md "Techniques"): a spell the hero starts the run with.

const CHAPTER: RunConfig = { ...DEFAULT_RUN, waves: 50, chapter: 1 };

function cmd(e: Engine, extra: Partial<PlayerCommand> = {}): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveMag: 0, moveBrad: 0, ...extra };
}

function engine(extra: Partial<RunConfig>): Engine {
  return new Engine({ ...CHAPTER, ...extra });
}

describe('technique', () => {
  it('starts the run with the spell at level 1, cast at the first cooldown', () => {
    const p = engine({ technique: 'bomb' }).state.players[0];
    expect(p.spells).toEqual([{ id: 'bomb', level: 1, cd: SPELL_CAST.first, evolved: false }]);
  });

  it('is the first level-up: the hero starts at level 2, the next level at its usual cost', () => {
    expect(engine({}).state.players[0].level).toBe(1);
    expect(engine({ technique: 'bomb', firstRun: true }).state.players[0].level).toBe(1);
    const e = engine({ technique: 'bomb' });
    const p = e.state.players[0];
    expect(p.level).toBe(2);
    e.state.mobs.length = 0;
    p.xp = xpToNext(2) - 1;
    e.step([cmd(e)]);
    expect(p.offer).toEqual([]);
    p.xp = xpToNext(2);
    e.step([cmd(e)]);
    expect(p.level).toBe(3);
    expect(p.offer.length).toBeGreaterThan(0);
  });

  it('leaves a run without one as it was, bit for bit', () => {
    const plain = engine({});
    const none = engine({ technique: undefined });
    for (let i = 0; i < 300; i++) {
      plain.step([cmd(plain, { moveMag: 200 })]);
      none.step([cmd(none, { moveMag: 200 })]);
    }
    expect(hashState(none.state)).toBe(hashState(plain.state));
    expect(plain.state.players[0].spells.length).toBeLessThanOrEqual(1);
  });

  it('is never on a first run', () => {
    expect(engine({ technique: 'bomb', firstRun: true }).state.players[0].spells).toEqual([]);
  });

  it("takes a sutra's spell only with its sutra", () => {
    expect(engine({ technique: 'lotus' }).state.players[0].spells).toEqual([]);
    expect(engine({ technique: 'lotus', sutras: ['lotus'] }).state.players[0].spells.map((s) => s.id)).toEqual(['lotus']);
    expect(engine({ technique: 'nope' as SpellId }).state.players[0].spells).toEqual([]);
  });

  it('names the technique a run does start with, as telemetry reports it', () => {
    expect(techniqueOf({ ...CHAPTER, technique: 'bomb' })).toBe('bomb');
    expect(techniqueOf({ ...CHAPTER, technique: 'bomb', firstRun: true })).toBeNull();
    expect(techniqueOf({ ...CHAPTER, technique: 'lotus' })).toBeNull();
    expect(techniqueOf({ ...CHAPTER, technique: 'lotus', sutras: ['lotus'] })).toBe('lotus');
    expect(techniqueOf(CHAPTER)).toBeNull();
  });

  it("refuses a balance report's technique the runs would not start with", () => {
    expect(() => balanceReport(1, ['still'], 1, 'ball', [], 1, {}, 'kicker', false, 'knife' as SpellId)).toThrow(/knife/);
    expect(() => balanceReport(1, ['still'], 1, 'ball', [], 1, {}, 'kicker', false, 'lotus')).toThrow(/lotus/);
  });

  it('casts from the start', () => {
    const e = engine({ technique: 'incense' });
    const kinds: string[] = [];
    for (let i = 0; i < 60; i++) for (const v of e.step([cmd(e)])) if (v.type === 'cast') kinds.push(v.kind);
    expect(kinds.length).toBeGreaterThan(0);
  });

  it('is raised by level-ups as usual and never dealt as new in the opening', () => {
    const e = engine({ technique: 'cymbal' });
    e.state.mobs.length = 0;
    const p = e.state.players[0];
    p.hurtCd = 1e6;
    expect(cardPool(p)).toContainEqual({ kind: 'spell', id: 'cymbal' });
    // the technique took the first deal's place, so one opening deal is left
    for (let deal = 2; deal <= OPENING_DEAL.deals; deal++) {
      p.xp = xpToNext(p.level);
      e.step([cmd(e)]);
      // the opening deals new attack spells only: the technique is owned, so not among them
      expect(p.offer.some((c) => c.id === 'cymbal')).toBe(false);
      e.step([cmd(e, { pick: 0 })]);
    }
    expect(p.spells[0]).toMatchObject({ id: 'cymbal', level: 1 });
    expect(p.spells).toHaveLength(OPENING_DEAL.deals);
    p.spells[0].level = MAX_LEVEL;
    expect(cardPool(p)).not.toContainEqual({ kind: 'spell', id: 'cymbal' });
  });
});
