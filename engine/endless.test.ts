import { describe, expect, it } from 'vitest';
import { Bot } from './bot/bot';
import { hordeSize, mobHp, runFoeHp, runMobHp } from './systems/waves';
import { DEFAULT_RUN, HERO, WAVES, type RunConfig } from './config';
import { ENDLESS, endlessConfig, endlessGuard, endlessHealth, endlessHurt, endlessRun, endlessSpeed } from './endless';
import { Engine } from './Engine';
import { hashState } from './hash';
import { kickFull, MONK_KICK } from './kick';
import { TICK_RATE, toFp } from './math/fixed';
import type { SimEvent } from './events';
import { HORDE } from './mobs';
import { newMob, type Body, type SimState } from './state';
import { runHurt } from './stage';
import { holyKick } from './systems/holyKick';
import { yardChase, yardMove } from './systems/running';
import { beginWave } from './systems/waveStep';
import { yardHorde, yardOver } from './systems/yardStep';
import { YARD, yardCount, yardHalf, yardProgress } from './yard';

// The endless yard: one yard with the yards' rules, and waves without end (endless.ts).

const RUN: RunConfig = { ...DEFAULT_RUN, seed: 11, revives: 0, ...endlessConfig() };

/** Ends the wave going on by its kills, and starts the next as the engine would. */
function nextWave(s: SimState, events: SimEvent[] = []): boolean {
  s.waveKills = s.yard!.quota;
  const over = yardOver(s, s.yard!, events);
  if (over) beginWave(s, s.wave + 1);
  return over;
}

describe('the endless yard', () => {
  it('is only the runs that ask for it, and leaves no trace on the others', () => {
    expect(endlessRun(RUN)).toBe(true);
    for (const yard of ['five', 'single', undefined] as const) {
      const c: RunConfig = { ...DEFAULT_RUN, ...(yard && { yard }) };
      expect(endlessRun(c)).toBe(false);
      expect(endlessHurt(c, 60)).toBe(100);
      expect(endlessHealth(c, 60)).toBe(100);
      expect(endlessSpeed(c, 60)).toBe(100);
      expect(endlessGuard(c, 60, MONK_KICK.kickGuard)).toBe(MONK_KICK.kickGuard);
      expect(runMobHp(c, 60)).toBe(mobHp(60));
      const s = new Engine(c).state;
      expect(s.yard?.runs).toBeUndefined();
    }
  });

  it('is one yard, and no wave opens its doors', () => {
    const s = new Engine(RUN).state;
    expect(yardCount(s.config)).toBe(1);
    const events: SimEvent[] = [];
    while (s.wave < 60) {
      expect(nextWave(s, events)).toBe(true);
      expect(s.yard!.n).toBe(1);
      expect(s.yard!.pause).toBe(0);
    }
    expect(events.filter((e) => e.type === 'doorsOpen')).toEqual([]);
    expect(s.outcome).toBe('playing');
  });

  it('never holds more than a yard may, however far the waves go', () => {
    for (const wide of [false, true]) {
      const s = new Engine({ ...RUN, wide }).state;
      while (s.wave < 80) nextWave(s);
      const own = hordeSize(s.wave, s.config.chapter);
      expect(yardHorde({ ...s, config: { ...s.config, yard: 'single' } }, s.wave, own)).toBeGreaterThan(YARD.fieldMax);
      expect(yardHorde(s, s.wave, own)).toBe(YARD.fieldMax);
      expect(s.yard!.quota).toBeGreaterThan(0);
    }
  });

  it('fills its bar with the kills of the wave going on', () => {
    const s = new Engine(RUN).state;
    nextWave(s);
    expect(yardProgress(s)).toBe(0);
    s.waveKills = Math.trunc(s.yard!.quota / 2);
    expect(yardProgress(s)).toBeGreaterThan(45);
    expect(yardProgress(s)).toBeLessThanOrEqual(50);
  });

  it('hurts more with every wave from its table on', () => {
    const { from, percent } = ENDLESS.hurt;
    expect(endlessHurt(RUN, from)).toBe(100);
    expect(endlessHurt(RUN, from + 1)).toBe(100 + percent);
    expect(runHurt(RUN, from + 20)).toBeGreaterThan(runHurt({ ...RUN, yard: 'single' }, from + 20));
  });

  it('has tougher mobs and elites with every wave from its table on, in whole numbers to the last wave', () => {
    const { from, percent } = ENDLESS.health;
    const open: RunConfig = { ...RUN, yard: undefined };
    expect(runMobHp(RUN, from)).toBe(runMobHp(open, from));
    expect(endlessHealth(RUN, from + 10)).toBe(100 + 10 * percent);
    expect(runMobHp(RUN, from + 10)).toBe(Math.trunc((runMobHp(open, from + 10) * (100 + 10 * percent)) / 100));
    expect(runFoeHp(RUN, 1000, from + 10)).toBeGreaterThan(runFoeHp(open, 1000, from + 10));
    expect(Number.isSafeInteger(runMobHp(RUN, ENDLESS.waves) * endlessHealth(RUN, ENDLESS.waves))).toBe(true);
  });

  it('has a faster horde with every wave, in the end faster than a hero runs', () => {
    const { from, percent, most } = ENDLESS.speed;
    expect(endlessSpeed(RUN, from)).toBe(100);
    expect(endlessSpeed(RUN, from + 1)).toBe(100 + percent);
    expect(endlessSpeed(RUN, ENDLESS.waves)).toBe(most);
    expect((HORDE.speed * most) / 100).toBeGreaterThan(HERO.speed);
  });

  it('leaves every monk untouchable for less and less after his kick, in the end not at all', () => {
    const { from, percent } = ENDLESS.guard;
    for (const guard of [MONK_KICK.kickGuard, MONK_KICK.ringGuard, MONK_KICK.dashTicks + MONK_KICK.dashGuard]) {
      expect(endlessGuard(RUN, from, guard)).toBe(guard);
      expect(endlessGuard(RUN, from + 10, guard)).toBe(Math.trunc((guard * (100 - 10 * percent)) / 100));
      expect(endlessGuard(RUN, ENDLESS.waves, guard)).toBe(0);
    }
    for (const monk of ['kicker', 'fat', 'novice'] as const) {
      const guardAt = (wave: number) => {
        const s = new Engine({ ...RUN, monk }).state;
        const p = s.players[0];
        s.wave = wave;
        p.charge = kickFull(p);
        p.hurtCd = 0;
        s.mobs = [newMob(p.x + toFp(100), p.y, 1)];
        expect(holyKick(s, [], p)).toBe(true);
        return p.hurtCd;
      };
      expect(guardAt(1)).toBeGreaterThan(0);
      expect(guardAt(ENDLESS.waves)).toBe(0);
    }
  });

  it('hurts a hero more who keeps running round, up to a bound, and less again as he stops', () => {
    const s = new Engine(RUN).state;
    const p = s.players[0];
    const top = 100;
    p.vx = top;
    p.vy = 0;
    expect(yardChase(s, p)).toBe(100);
    for (let i = 0; i < ENDLESS.chase.every + 60; i++) yardMove(s, p, top);
    expect(yardChase(s, p)).toBe(100 + ENDLESS.chase.hurt);
    for (let i = 0; i < ENDLESS.chase.every * (ENDLESS.chase.most + 5); i++) yardMove(s, p, top);
    expect(yardChase(s, p)).toBe(100 + ENDLESS.chase.hurt * ENDLESS.chase.most);
    p.vx = 0;
    for (let i = 0; i < ENDLESS.chase.every * ENDLESS.chase.most; i++) yardMove(s, p, top);
    expect(yardChase(s, p)).toBe(100);
  });

  it('keeps everyone inside its walls through a mid-boss, and plays the same twice', () => {
    const play = () => {
      const e = new Engine({ ...RUN, seed: 5 });
      const s = e.state;
      while (s.wave < WAVES.midBosses[0]) nextWave(s);
      const bot = new Bot(0, 'casual', 5);
      const { w, h } = yardHalf(false);
      const inside = (b: Body) => Math.abs(b.x) <= w && Math.abs(b.y) <= h;
      for (let i = 0; i < 40 * TICK_RATE && s.outcome === 'playing'; i++) {
        e.step([bot.command(s)]);
        if (i % 15 > 0) continue;
        for (const b of [...s.players, ...s.mobs.filter((m) => m.hp > 0), ...s.elites]) expect(inside(b)).toBe(true);
      }
      return hashState(s);
    };
    expect(play()).toBe(play());
  });
});
