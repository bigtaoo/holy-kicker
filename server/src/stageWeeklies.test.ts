import { ENGINE_VERSION, MONK_IDS, RELIC_IDS, SUTRA_IDS } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { WEEK_MS, misfit, weekIdOf, weekStart, weeklyOf } from './challenge';
import { STAGES, STAGE_SEEDS, STAGE_WEEKLIES, WEEKLY_STAGE, stageWeekly, weeklySeed, type Challenge } from './protocol';
import { playRun } from './testPlay';
import { WEEKLIES } from './weeklies';

// The stage weekly's own list of loadouts (docs/live-ops.md "As stages"), and the open field's weeks beside it.

/** The Monday of w2026-52, whose list index is 3. */
const MONDAY = Date.parse('2026-12-21T00:00:00Z');
const weeks = (from: number, n: number, stages: boolean) =>
  Array.from({ length: n }, (_, k) => weeklyOf(from + k * WEEK_MS, ENGINE_VERSION, stages));
const inWords = ({ loadout: l }: Pick<Challenge, 'loadout'>) => `${l!.chapter} ${l!.relic} ${l!.monk} ${l!.sutras.join('+')}`;

const TEN = [
  '1 fish fat lotus+roar+focus',
  '2 fish kicker halo+roar+focus',
  '1 beads novice lotus+roar+focus',
  '3 staff kicker halo+roar+focus',
  '1 ball fat halo+roar+focus',
  '2 bowl kicker halo+roar+focus',
  '2 staff kicker halo+roar+focus',
  '1 staff novice lotus+roar+focus',
  '3 bowl kicker halo+roar+focus',
  '4 staff kicker halo+roar+focus',
];

describe("the stage weekly's loadouts", () => {
  it('are the ten picked, in their order, with every relic and monk', () => {
    expect(STAGE_WEEKLIES.map((loadout) => inWords({ loadout: { ...loadout, sutras: [...loadout.sutras] } }))).toEqual(TEN);
    expect(new Set(STAGE_WEEKLIES.map((l) => l.relic))).toEqual(new Set(RELIC_IDS));
    expect(new Set(STAGE_WEEKLIES.map((l) => l.monk))).toEqual(new Set(MONK_IDS));
    for (const { sutras } of STAGE_WEEKLIES) expect(SUTRA_IDS.filter((s) => sutras.includes(s))).toEqual(sutras);
  });

  it('take turns a week each, over the new year and from the top again', () => {
    const list = weeks(MONDAY, 27, true);
    expect(list.map(inWords)).toEqual(list.map((_, k) => TEN[(3 + k) % TEN.length]));
    for (const c of list) {
      expect(c).toMatchObject({ kind: 'weekly', stage: WEEKLY_STAGE, waves: STAGES.waves, chapter: c.loadout!.chapter, mutator: null,
        engine: ENGINE_VERSION });
      expect(c.end - c.start).toBe(WEEK_MS);
    }
    // any moment of the week answers the same record, and a caller's changes stay out of the list
    expect(weeklyOf(list[0].end - 1, ENGINE_VERSION, true)).toEqual(list[0]);
    list[0].loadout!.sutras.pop();
    expect(inWords(weeklyOf(MONDAY, ENGINE_VERSION, true))).toBe(TEN[3]);
  });

  it('are runs the board takes', () => {
    for (const c of weeks(MONDAY, TEN.length, true)) {
      const { run, replay } = playRun(c, 30);
      expect(misfit(c, run, replay), c.id).toBeNull();
    }
  });

  it('give way to a week picked by hand, on the open field and as a stage', () => {
    const [id, pick] = Object.entries(WEEKLIES)[0];
    const at = Date.parse('2026-10-21T00:00:00Z');
    for (const stages of [false, true]) {
      expect(weeklyOf(at, ENGINE_VERSION, stages)).toMatchObject({ id, chapter: pick.chapter,
        loadout: { relic: pick.relic, monk: pick.monk, sutras: pick.sutras } });
    }
    expect(stageWeekly(at, ENGINE_VERSION).loadout).not.toEqual(weeklyOf(at, ENGINE_VERSION, true).loadout);
  });

  it("leave the open field's weeks as they were before the list, on the same seeds", () => {
    const field = weeks(MONDAY, 10, false);
    expect(field.map((c) => [c.id, c.seed, inWords(c)])).toEqual([
      ['w2026-52', 779397805, '2 beads kicker lotus+roar+focus'],
      ['w2026-53', 1443473347, '3 bowl fat lotus+halo+focus'],
      ['w2027-01', 1175466392, '3 ball novice lotus+halo+roar'],
      ['w2027-02', 67068935, '4 staff kicker halo+roar+focus'],
      ['w2027-03', 1354884124, '4 fish fat lotus+roar+focus'],
      ['w2027-04', 1576826641, '5 beads novice lotus+halo+focus'],
      ['w2027-05', 1532340059, '5 bowl kicker lotus+halo+roar'],
      ['w2027-06', 1894348483, '1 ball fat halo+roar+focus'],
      ['w2027-07', 852503393, '1 staff novice lotus+roar+focus'],
      ['w2027-08', 1695750110, '2 fish kicker lotus+halo+focus'],
    ]);
    for (const c of field) {
      expect(c).toMatchObject({ waves: 50, mutator: null });
      expect(c).not.toHaveProperty('stage');
    }
  });
});

describe("the stage weekly's seeds", () => {
  /** Two years of weeks, more than the list reaches. */
  const YEARS = 104;

  it("are the listed one for a week in STAGE_SEEDS and the week's own for every other", () => {
    const list = weeks(MONDAY, YEARS, true);
    for (const c of list) {
      expect(c.seed, c.id).toBe(c.id in STAGE_SEEDS ? STAGE_SEEDS[c.id] : weeklySeed(c.id));
      // the client makes the same record up from the shared file
      expect(stageWeekly(c.start, ENGINE_VERSION), c.id).toEqual(c);
    }
    // every line of the list names a week that comes, so none is a slip of the pen
    const ids = new Set(list.map((c) => c.id));
    expect(Object.keys(STAGE_SEEDS).filter((id) => !ids.has(id))).toEqual([]);
  });

  it('are seeds a run takes, each for one week alone, and not the one the week had', () => {
    const seeds = Object.entries(STAGE_SEEDS);
    expect(new Set(seeds.map(([, seed]) => seed)).size).toBe(seeds.length);
    for (const [id, seed] of seeds) {
      expect(Number.isInteger(seed) && seed > 0 && seed < 0x7fffffff, id).toBe(true);
      expect(seed, id).not.toBe(weeklySeed(id));
    }
  });

  it('leave the open field on the seed of its week', () => {
    for (const c of weeks(weekStart(MONDAY), YEARS, false)) expect(c.seed, c.id).toBe(weeklySeed(weekIdOf(c.start)));
  });
});
