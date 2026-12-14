import { describe, expect, it } from 'vitest';
import { BOSS, DEFAULT_RUN, ELITE, HERO, HORDE, HURT, SHRINE, WAVES, type RunConfig } from '../config';
import { MONK_STATS } from '../content';
import { Engine } from '../Engine';
import { TICK_RATE, toFp } from '../math/fixed';
import { dropGem } from './drops';
import { hashState } from '../hash';
import type { PlayerCommand } from '../input';
import { openingShare, hordeSize, isBossWave, isEliteWave, isMidBoss, isShrineWave, mobHp, twinHp, waveFoeHp } from './waves';

const CHAPTER: RunConfig = { ...DEFAULT_RUN, waves: 50 };

function still(e: Engine, extra: Partial<PlayerCommand> = {}): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0, ...extra };
}

/** Steps n ticks with the stick at rest, taking the first card of any level-up; returns the event types. */
function idle(e: Engine, n: number): string[] {
  const out: string[] = [];
  const pick = () => (e.state.players[0].offer.length > 0 ? { pick: 0 } : {});
  for (let i = 0; i < n; i++) out.push(...e.step([still(e, pick())]).map((ev) => ev.type));
  return out;
}

/** Puts a mob on the hero, so the next tick's contact lands. */
function touch(e: Engine): void {
  const p = e.state.players[0];
  e.state.mobs[0].x = p.x + 1000;
  e.state.mobs[0].y = p.y;
}

describe('wave plan', () => {
  it("sweeps the field's gems to the hero at a wave's end", () => {
    const e = new Engine({ ...CHAPTER, chapter: 2 });
    idle(e, WAVES.ticks - 2);
    const p = e.state.players[0];
    for (let i = 0; i < 5; i++) dropGem(e.state, p.x + toFp(1500 + 400 * i), p.y - toFp(900), 1);
    expect(e.state.resting).toBeGreaterThanOrEqual(5);
    idle(e, 3);
    expect(e.state.wave).toBe(2);
    expect(e.state.resting).toBe(0);
  });

  it('grows the horde every wave up to its cap', () => {
    expect(hordeSize(1, 2)).toBe(WAVES.hordeBase);
    expect(hordeSize(2, 2)).toBe(WAVES.hordeBase + WAVES.hordeStep);
    expect(hordeSize(1000, 2)).toBe(WAVES.hordeMax);
  });

  it('opens chapter 1 with a bigger horde that drops gems only at the usual rate', () => {
    expect(hordeSize(1)).toBe(WAVES.openingHorde);
    expect(openingShare(1, 1)).toBe(Math.trunc((WAVES.hordeBase * 100) / WAVES.openingHorde));
    expect(openingShare(1, 2)).toBe(100);
    expect(openingShare(0, 1)).toBe(100);
    // past the opening the horde grows as in any chapter
    expect(hordeSize(30)).toBe(hordeSize(30, 2));
    expect(openingShare(30, 1)).toBe(100);
  });

  it("brings a first run's opening horde in packs, each bunched around its own point of the ring", () => {
    const e = new Engine({ ...DEFAULT_RUN, waves: 20, firstRun: true });
    const p = e.state.players[0];
    const mobs = e.state.mobs;
    expect(mobs).toHaveLength(WAVES.openingHorde);
    for (let k = 0; k < WAVES.openingPacks; k++) {
      const pack = mobs.filter((_, n) => n % WAVES.openingPacks === k);
      const cx = pack.reduce((a, m) => a + m.x, 0) / pack.length;
      const cy = pack.reduce((a, m) => a + m.y, 0) / pack.length;
      const r = Math.hypot(cx - p.x, cy - p.y);
      expect(r).toBeGreaterThan(WAVES.openingRingMin - WAVES.openingPackSpread);
      expect(r).toBeLessThan(WAVES.openingRingMax + WAVES.openingPackSpread);
      // bunched: every mob of the pack within the spread of its centre
      for (const m of pack) expect(Math.hypot(m.x - cx, m.y - cy)).toBeLessThan(3 * WAVES.openingPackSpread);
    }
  });

  it('toughens the horde faster in later waves; the sandbox horde dies in one hit', () => {
    expect(mobHp(0)).toBe(1);
    expect(mobHp(1, 'chaser', 2)).toBe(HORDE.hp);
    // chapter 1's bigger opening horde has the wave's own share of that health
    expect(mobHp(1)).toBe(Math.trunc((HORDE.hp * openingShare(1, 1)) / 100));
    const gain = (w: number) => mobHp(w + 10) - mobHp(w);
    expect(gain(1)).toBeGreaterThan(0);
    expect(gain(40)).toBeGreaterThan(gain(1) * 3);
  });

  it('puts elites on every fifth wave and bosses on the mid and last waves', () => {
    const elites = Array.from({ length: 50 }, (_, i) => i + 1).filter((w) => isEliteWave(w, 50));
    const bosses = Array.from({ length: 50 }, (_, i) => i + 1).filter((w) => isBossWave(w, 50));
    expect(elites).toEqual([5, 10, 15, 25, 30, 40, 45]);
    expect(bosses).toEqual([...WAVES.midBosses, 50]);
    // a run that ends on a mid-boss wave has that mid-boss as its last boss; a shorter one has none
    expect(isMidBoss(WAVES.midBosses[0], WAVES.midBosses[0])).toBe(true);
    expect(isMidBoss(WAVES.midBosses[0], WAVES.midBosses[0] - 1)).toBe(false);
    expect(isEliteWave(20, 20)).toBe(false);
  });
});

describe('chapter run', () => {
  it('starts on wave 1 with a small horde and moves on after a wave length', () => {
    const e = new Engine(CHAPTER);
    const s = e.state;
    expect(s).toMatchObject({ wave: 1, elites: [], boss: null, outcome: 'playing' });
    expect(s.mobs.length).toBe(hordeSize(1));
    // full health: the kicker's own +15 % on the base (MONK_STATS)
    expect(s.players[0]).toMatchObject({ hp: s.players[0].maxHp, revives: 1 });
    expect(s.players[0].maxHp).toBe(Math.trunc((HERO.hp * (100 + (MONK_STATS.kicker.maxHp ?? 0))) / 100));
    // a level-up stands the sim still for the tick of its pick
    const types = idle(e, WAVES.ticks + 10);
    expect(types.filter((t) => t === 'wave')).toEqual(['wave']);
    expect(s.wave).toBe(2);
    expect(s.mobs.length).toBe(hordeSize(2));
  });

  it('holds a boss wave until the boss falls, and wins on the last one', () => {
    const e = new Engine({ ...CHAPTER, waves: 1 });
    const s = e.state;
    expect(s.boss).toMatchObject({ hp: BOSS.hp, maxHp: BOSS.hp });
    s.players[0].hurtCd = 1e6;
    idle(e, WAVES.ticks + 5);
    expect(s).toMatchObject({ wave: 1, outcome: 'playing' });
    s.boss!.hp = 0;
    s.boss!.phase = 'down';
    expect(idle(e, 1)).toContain('cleared');
    expect(s.outcome).toBe('won');
    // a finished run stands still
    const h = hashState({ ...s, tick: 0 });
    idle(e, 10);
    expect(hashState({ ...s, tick: 0 })).toBe(h);
  });

  it('brings the twin big jiangshi as the mid-boss, holding the wave until both fall', () => {
    const e = new Engine(CHAPTER);
    const s = e.state;
    const p = s.players[0];
    p.hurtCd = 1e6;
    s.wave = WAVES.midBosses[0] - 1;
    s.waveT = WAVES.ticks - 1;
    expect(idle(e, 1)).toContain('wave');
    expect(s.boss).toBeNull();
    expect(s.elites).toHaveLength(2);
    const [a, b] = s.elites;
    expect(a).toMatchObject({ hp: twinHp(1, WAVES.midBosses[0], false) });
    expect(b.cd - a.cd).toBe(WAVES.twinDelay);
    expect(a.id).not.toBe(b.id);
    // from opposite sides of the hero
    expect(Math.sign(a.x - p.x) * Math.sign(b.x - p.x) + Math.sign(a.y - p.y) * Math.sign(b.y - p.y)).toBeLessThan(0);
    s.waveT = WAVES.ticks * 3;
    idle(e, 1);
    expect(s.wave).toBe(WAVES.midBosses[0]);
    s.elites.splice(0, 1);
    idle(e, 1);
    expect(s.wave).toBe(WAVES.midBosses[0]);
    s.elites.length = 0;
    expect(idle(e, 1)).toContain('wave');
    expect(s.wave).toBe(WAVES.midBosses[0] + 1);
  });

  it('ends a run whose last wave is a mid-boss wave as a win once that mid-boss falls', () => {
    for (const chapter of [1, 2]) {
      const e = new Engine({ ...CHAPTER, chapter, waves: WAVES.midBosses[0] });
      const s = e.state;
      s.players[0].hurtCd = 1e6;
      s.wave = WAVES.midBosses[0] - 1;
      s.waveT = WAVES.ticks - 1;
      idle(e, 1);
      // the twins in chapter 1, the previous chapter's boss empowered after it; never the chapter boss
      if (chapter === 1) expect([s.elites.length, s.boss]).toEqual([2, null]);
      else expect(s.boss).toMatchObject({ empowered: true, kind: 'abbot' });
      // they outlive the hero's spells meanwhile (the kicker's crit could fell the twins)
      for (const foe of [...s.elites, ...(s.boss ? [s.boss] : [])]) foe.hp = 1e9;
      idle(e, WAVES.ticks * 2);
      expect(s.outcome).toBe('playing');
      s.elites.length = 0;
      if (s.boss) Object.assign(s.boss, { hp: 0, phase: 'down' });
      expect(idle(e, 1)).toContain('cleared');
      expect(s).toMatchObject({ wave: WAVES.midBosses[0], outcome: 'won' });
    }
  });

  it('brings an elite that can fall on every fifth wave', () => {
    const e = new Engine(CHAPTER);
    const s = e.state;
    s.players[0].hurtCd = 1e6;
    s.wave = 9;
    s.waveT = WAVES.ticks - 1;
    idle(e, 1);
    expect(s.elites).toHaveLength(1);
    expect(s.elites[0]).toMatchObject({ hp: waveFoeHp(ELITE.hp, 1, 10, false) });
  });

  it('loses health on contact, goes down at 0 and comes back once with a revive', () => {
    const e = new Engine(CHAPTER);
    const s = e.state;
    const p = s.players[0];
    touch(e);
    // the opening crowd hits for its share (openingShare)
    expect(e.step([still(e)])).toContainEqual(
      expect.objectContaining({ type: 'hurt', owner: 0, value: Math.trunc((HURT.mob * openingShare(1, 1)) / 100) }),
    );
    p.hp = HERO.hp;
    p.hurtCd = 0;
    // past the opening the full blow, grown once by wave 15 (HURT.mobPerTenWaves)
    s.wave = 15;
    touch(e);
    const ev = e.step([still(e)]);
    const blow = HURT.mob + HURT.mobPerTenWaves;
    expect(ev).toContainEqual(expect.objectContaining({ type: 'hurt', owner: 0, value: blow }));
    expect(p.hp).toBe(HERO.hp - blow);

    p.hp = 1;
    p.hurtCd = 0;
    touch(e);
    expect(idle(e, 1)).toContain('heroDown');
    expect(s.outcome).toBe('lost');
    const x = s.mobs.map((m) => m.x);
    idle(e, 5);
    expect(s.mobs.map((m) => m.x)).toEqual(x);

    touch(e);
    expect(e.step([still(e, { revive: true })]).map((v) => v.type)).toContain('revive');
    expect(p).toMatchObject({ dead: false, hp: p.maxHp, revives: 0 });
    expect(s.outcome).toBe('playing');
    // the mob on him was sent back to the ring, and he is untouchable for a moment
    expect(Math.hypot(s.mobs[0].x - p.x, s.mobs[0].y - p.y)).toBeGreaterThan(HERO.reviveClear);

    p.hp = 1;
    p.hurtCd = 0;
    touch(e);
    idle(e, 1);
    e.step([still(e, { revive: true })]);
    expect(s.outcome).toBe('lost');
  });

  it('keeps the sandbox hero on his feet and its elite standing', () => {
    const e = new Engine({ ...DEFAULT_RUN, waves: 0 });
    const s = e.state;
    touch(e);
    const ev = e.step([still(e)]);
    expect(ev).toContainEqual(expect.objectContaining({ type: 'hurt', owner: 0, value: 0 }));
    expect(s.players[0].hp).toBe(s.players[0].maxHp);
    expect(s.wave).toBe(0);
    expect(s.elites[0].hp).toBe(ELITE.hp);
  });
});

describe('a first run', () => {
  // the client starts it live, input or not (ui/shell/run/runWatch.ts): a player who never touches the
  // controls must see kills at once and must not go down in the opening minute
  it('kills within a second and keeps an idle hero standing for a minute', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const e = new Engine({ ...CHAPTER, seed, firstRun: true });
      const first = idle(e, TICK_RATE).filter((t) => t === 'mobDown').length;
      expect(first).toBeGreaterThan(0);
      expect(idle(e, 59 * TICK_RATE)).not.toContain('heroDown');
      expect(e.state.outcome).toBe('playing');
    }
  });
});

describe('shrines', () => {
  /** A chapter about to start wave `wave`, the hero untouchable. */
  function before(wave: number): Engine {
    const e = new Engine(CHAPTER);
    e.state.players[0].hurtCd = 1e6;
    e.state.wave = wave - 1;
    e.state.waveT = WAVES.ticks - 1;
    return e;
  }

  const kinds = (e: Engine) => e.state.players[0].offer.map((c) => `${c.kind}:${c.id}`);

  it('come on waves 5, 15, ... 45', () => {
    expect(Array.from({ length: 50 }, (_, i) => i + 1).filter((w) => isShrineWave(w, 50))).toEqual([5, 15, 25, 35, 45]);
  });

  it('pause the run on three cards; heal restores half the health', () => {
    const e = before(SHRINE.first);
    const s = e.state;
    const p = s.players[0];
    p.hp = 10;
    e.step([still(e)]);
    expect(s.wave).toBe(SHRINE.first);
    expect(kinds(e)).toEqual(['shrine:heal', 'shrine:insight', 'shrine:offering']);
    const tick = s.waveT;
    e.step([still(e)]);
    expect(s.waveT).toBe(tick);
    e.step([still(e, { pick: 0 })]);
    expect(p.hp).toBe(10 + Math.trunc((p.maxHp * SHRINE.healPercent) / 100));
    expect(p.offer).toEqual([]);
  });

  it('insight deals a level-up offer without a level', () => {
    const e = before(SHRINE.first);
    const p = e.state.players[0];
    e.step([still(e)]);
    e.step([still(e, { pick: 1 })]);
    expect(p.level).toBe(1);
    expect(p.offer.length).toBe(3);
    expect(p.offer.every((c) => c.kind !== 'shrine')).toBe(true);
  });

  it('an offering is paid when the hero reaches the next shrine up', () => {
    const e = before(SHRINE.first);
    const s = e.state;
    const p = s.players[0];
    e.step([still(e)]);
    e.step([still(e, { pick: 2 })]);
    expect(p).toMatchObject({ bet: true, offerings: 0 });
    s.wave = SHRINE.first + SHRINE.every - 1;
    s.waveT = WAVES.ticks - 1;
    e.step([still(e)]);
    expect(p).toMatchObject({ bet: false, offerings: 1 });
  });
});
