import { DEFAULT_RUN, DOORS, Engine, LocalInputSource, STAGE, stageConfig, startAt, yardGates, yardHalf, type Door,
  type SimState } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { eliteBar } from '../../game/eliteBar';
import { t } from '../../i18n';
import { eliteKills, goalStep, hallFoes, stageBar, stageGoal } from './stageGoal';

/** A stage of `chapter` run on from wave `wave` until `done`: its cards passed over, the hero stood in each door as it opens. */
function run(chapter: number, stage: number, wave: number, done: (s: SimState) => boolean): SimState {
  const e = new Engine({ ...DEFAULT_RUN, seed: 7, ...stageConfig(chapter, stage) }, new LocalInputSource());
  const s = e.state;
  startAt(s, wave);
  for (let i = 0; i < 1200 && !done(s); i++) {
    const [hero] = s.players;
    hero.offer = [];
    const door = s.yard!.stage!.doors[0];
    if (door) Object.assign(hero, { x: yardGates(false)[door.gate].x, y: DOORS.depth - yardHalf(false).h });
    e.step([]);
  }
  expect(done(s)).toBe(true);
  return s;
}

/** That stage as its wave `wave` has begun. */
const at = (chapter: number, stage: number, wave: number) => run(chapter, stage, wave, (s) => s.wave === wave && s.yard!.quota > 0);

/** The hall of that stage with its foe in. */
const hall = (chapter: number, stage: number) =>
  run(chapter, stage, STAGE.waves + 1, (s) => s.wave > STAGE.waves && (!!s.boss || s.elites.length > 0));

describe('stageGoal', () => {
  it("fills the bar with the wave's kills and names no elite waves away", () => {
    const s = at(1, 2, 1);
    const from = stageBar(s)!;
    s.waveKills = Math.trunc(s.yard!.quota / 2);
    expect(stageBar(s)!).toBeGreaterThan(from);
    expect(stageGoal(s)).toBeNull();
  });

  it('counts the kills still needed on the wave before the elite, not seconds', () => {
    const s = at(1, 2, 9);
    s.waveKills = s.yard!.quota - 12;
    expect(eliteKills(s)).toBe(12);
    expect(stageGoal(s)).toEqual({ line: t('run.eliteKills', { n: 20 }), n: 20 });
    s.waveKills += 3;
    expect(stageGoal(s)).toEqual({ line: t('run.eliteKills', { n: 9 }), n: 9 });
    s.wave = 10;
    expect(eliteKills(s)).toBeNull();
  });

  it('steps the count in tens, then one by one from ten', () => {
    expect([43, 41, 40, 31, 30, 21, 20, 11].map(goalStep)).toEqual([50, 50, 40, 40, 30, 30, 20, 20]);
    expect([10, 9, 1, 0].map(goalStep)).toEqual([10, 9, 1, 0]);
  });

  it("counts towards the one the Elite's sign brings, in that yard alone", () => {
    const s = at(1, 2, 5);
    expect(eliteKills(s)).toBeNull();
    s.yard!.stage!.sign = 'elite';
    s.waveKills = 0;
    expect(eliteKills(s)).toBe(s.yard!.quota);
  });

  it('says which way on while doors stand open', () => {
    const s = at(1, 2, 3);
    const say = (...doors: Door[]) => {
      s.yard!.stage!.doors = doors;
      return stageGoal(s)?.line;
    };
    expect(say({ gate: 0, sign: 'sutra' }, { gate: 2, sign: 'coin' })).toBe(t('run.doors'));
    expect(say({ gate: 1, sign: 'sutra' })).toBe(t('run.door'));
    expect(say({ gate: 1, sign: 'hall' })).toBe(t('run.toHall'));
  });

  it.each([[1, 1], [1, 2], [1, 3], [1, 5], [8, 3], [8, 4], [8, 5]])("names the hall's foe of %i-%i and gives it one bar",
    (chapter, stage) => {
      const s = hall(chapter, stage);
      expect(s.yard!.n).toBe(STAGE.count);
      expect(stageBar(s)).toBeNull();
      expect(stageGoal(s)).toBeNull();
      const names = hallFoes(s);
      expect(names).not.toBe('');
      expect(names).not.toMatch(/\b(boss|foe)\./);
      if (chapter === 1 && stage === 2) expect(names).toBe(t('boss.twins'));
      expect(eliteBar(s)?.name).toBe(s.boss ? undefined : names === t('boss.twins') ? 'boss.twins' : 'run.eliteBar');
    });
});
