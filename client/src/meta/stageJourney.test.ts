import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN } from '@hk/engine';
import { BALANCE } from './balance';
import { loadout } from './loadout';
import { newSave } from './save';
import { botPlays, modelPlays, type StageJourney, stageJourney, type StageModel, type StagePlan, STAGES,
  type StageTry } from './stageJourney';

const PLAN: StagePlan = { runsPerSession: 4, stars: 2, days: 60, seed: 3, lobby: true, ads: true };
const model = (win: number): StageModel => ({
  win: Array.from({ length: BALANCE.chapters }, () => Array(BALANCE.stages.perChapter).fill(win)),
  grit: 1,
  clean: 100,
});
const tries = (j: StageJourney) => j.clears.reduce((n, c) => n + c.tries, 0);

describe('the stage journey', () => {
  it('clears the hundred stages in order, and stops there', () => {
    const j = stageJourney({ ...PLAN, stars: 0 }, modelPlays(model(100), 3));
    const order = j.clears.map((c) => (c.chapter - 1) * BALANCE.stages.perChapter + c.stage);
    expect(order).toEqual(Array.from({ length: STAGES }, (_, i) => i + 1));
    expect(j.days.at(-1)).toMatchObject({ runs: tries(j), stars: 3 * STAGES });
    // the first run comes before the lobby: he brings what a new save holds
    expect(j.clears[0].bonus).toEqual(loadout(newSave()).bonus);
  });

  it('comes out the same from the same seed, and takes more tries at harder stages', () => {
    const [once, again, hard] = [60, 60, 30].map((win) => stageJourney(PLAN, modelPlays(model(win), 3)));
    expect(again).toEqual(once);
    expect(tries(hard) / hard.clears.length).toBeGreaterThan(tries(once) / once.clears.length);
  });

  it('brings the grit of the losses to the first uncleared stage alone', () => {
    const seen: StageTry[] = [];
    // no lobby, no copper spent: nothing but the grit and the drops changes what he brings
    stageJourney({ ...PLAN, days: 2, lobby: false }, (run) => {
      seen.push(run);
      // clears the first stage without its third star, and never the second
      const won = run.stage === 1;
      return { won, yards: won ? 5 : 1, seconds: 300, lowest: 10, kills: 100, elites: 1, bosses: 0, wayside: 0 };
    });
    const at = (stage: number) => seen.filter((r) => r.stage === stage);
    expect(at(2).map((r) => r.tries)).toEqual(at(2).map((_, i) => i));
    expect(at(2).at(-1)!.bonus.maxHp! - at(1).at(-1)!.bonus.maxHp!).toBeGreaterThanOrEqual(
      at(2).at(-1)!.tries * BALANCE.stages.grit.maxHp!,
    );
  });

  it("pays the doors' copper into the journey", () => {
    const copperIn = (wayside: number) =>
      stageJourney({ ...PLAN, days: 1, lobby: false },
        () => ({ won: true, yards: 5, seconds: 300, lowest: 60, kills: 100, elites: 1, bosses: 1, wayside })).days[0].copperIn;
    expect(copperIn(4)).toBeGreaterThan(copperIn(0));
    expect(copperIn(-4)).toBeLessThan(copperIn(0));
  });

  it('has the bot play a stage for real, with what the player brings', () => {
    const [weak, strong] = [30, 2000].map((maxHp) =>
      botPlays('still')({ seed: 5, chapter: 3, stage: 1, tries: 0, first: false, bonus: { maxHp }, sutras: [], relic: 'staff',
        monk: DEFAULT_RUN.monk })
    );
    expect(weak).toMatchObject({ won: false, lowest: 0 });
    expect(strong.seconds).toBeGreaterThan(weak.seconds);
    expect(strong.yards).toBeGreaterThanOrEqual(weak.yards);
    expect(strong.kills).toBeGreaterThan(weak.kills);
  });
});
