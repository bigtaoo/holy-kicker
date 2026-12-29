import { afterEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../../meta/balance';
import { newStages } from '../../../../meta/stages';
import { setStagesLive } from '../../../../meta/stagesLive';
import { t } from '../../../../i18n';
import type { Ads } from '../../../../platform/types';
import { API, boardServer } from '../../../../testkit/boardServer';
import { liveRun, type LiveOptions, type LiveRun } from '../../../../testkit/liveRun';
import { reload } from '../../../../testkit/lobbyRig';
import { endRun, findTap, rawKeys, tap, tapWhenUp } from '../../../../testkit/testShell';

// What a stage from the lobby pays, on the real Shell: the save has it before the strip or the results show it,
// both show what was paid, the ad doubles it once and never holds up the way on. A link's stage pays nothing.

afterEach(() => {
  setStagesLive(false);
  vi.unstubAllGlobals();
});

/** A host with ads whose rewarded one ends when `end` is called. */
function heldAd() {
  let end: (paid: boolean) => void = () => {};
  const shown = { n: 0 };
  const ads: Ads = { rewardedAvailable: async () => true, midgame: async () => {}, adFree: () => false,
    rewarded: () => {
      shown.n++;
      return new Promise((r) => (end = r));
    } };
  return { ads, shown, end: (paid: boolean) => end(paid) };
}

/** A player in chapter 2 with `more` of its stages won, whose lobby's PLAY has started the next. */
async function stageRun(more: number, o: LiveOptions = {}): Promise<LiveRun> {
  setStagesLive(true);
  boardServer();
  const stages = newStages();
  const run = await liveRun({ api: API, ...o,
    save: { firstRunDone: true, cleared: 1, chapter: 2, runs: 3, level: 3, best: [50], stars: [3],
      stages: { ...stages, stars: stages.stars.map((_, i) => (i < BALANCE.stages.perChapter + more ? 2 : 0)) }, ...o.save } });
  run.steer('still');
  return run;
}

async function lose(run: LiveRun, yards: number): Promise<void> {
  const s = run.sim();
  s.yard!.n = yards + 1;
  s.yard!.stage!.cleared = yards;
  s.players[0].revives = 0;
  endRun(run, 'lost');
  await run.until(() => run.shell.place() === 'results');
  await run.tick(60);
}

const strip = (run: LiveRun) => run.until(() => run.texts().includes(t('results.nextStage')));
/** The strip's button that plays the ad, while it takes a tap. */
const doubler = (run: LiveRun) => findTap(run.app.stage, '×2');
const paid = (n: number) => `+${n}`;

describe('a stage from the lobby pays', { timeout: 60_000 }, () => {
  it('a won one before its strip, which shows just that, and a reload keeps it', async () => {
    const run = await stageRun(1);
    const before = run.store.load();
    endRun(run, 'won');
    await strip(run);
    const save = run.store.load();
    const copper = save.copper - before.copper;
    expect(copper).toBeGreaterThan(0);
    expect(save.runs).toBe(before.runs + 1);
    await run.tick(120);
    expect(run.texts()).toContain(paid(copper));
    expect(run.texts()).toContain(t('gear.count', { n: 1 }));
    expect(rawKeys(run.texts())).toEqual([]);
    // no ad on this host: nothing offers to double it
    expect(doubler(run)).toBeNull();
    const again = await reload(run, { api: API });
    expect(again.store.load().copper).toBe(save.copper);
    expect(run.faults).toEqual([]);
  });

  it('twice the copper for an ad, once', async () => {
    const { ads, shown, end } = heldAd();
    const run = await stageRun(1, { ads });
    const before = run.store.load().copper;
    endRun(run, 'won');
    await strip(run);
    await run.until(() => doubler(run) !== null);
    const copper = run.store.load().copper - before;
    const button = doubler(run)!;
    tap(button);
    tap(button);
    await run.tick(5);
    expect(shown.n).toBe(1);
    expect(run.store.load().copper - before).toBe(copper);
    end(true);
    await run.until(() => run.store.load().copper - before === copper * 2);
    await run.tick(120);
    expect(run.texts()).toContain(paid(copper * 2));
    expect(doubler(run)).toBeNull();
    expect(run.faults).toEqual([]);
  });

  it('nothing more for an ad closed early, which may be tried again', async () => {
    const { ads, end } = heldAd();
    const run = await stageRun(1, { ads });
    endRun(run, 'won');
    await strip(run);
    await run.until(() => doubler(run) !== null);
    const { copper } = run.store.load();
    tap(doubler(run)!);
    end(false);
    await run.tick(5);
    expect(run.store.load().copper).toBe(copper);
    expect(doubler(run)).not.toBeNull();
  });

  it('a lost one for its yards, on the results, where the ad doubles it and Again plays it', async () => {
    const { ads, end } = heldAd();
    const run = await stageRun(2, { ads });
    const before = run.store.load();
    await lose(run, 2);
    const save = run.store.load();
    const copper = save.copper - before.copper;
    expect(copper).toBeGreaterThan(0);
    expect([save.grit, save.runs, save.stages]).toEqual([before.grit + 1, before.runs + 1, before.stages]);
    const texts = run.texts();
    expect(texts).toContain('2-3');
    expect(texts).toContain(t('results.yards', { n: 2, total: BALANCE.stages.perChapter - 1 }));
    expect(texts).toContain(t('results.grit', { n: save.grit }));
    expect(texts).toContain(paid(copper));
    expect(texts).not.toContain(t('results.waves'));
    expect(rawKeys(texts)).toEqual([]);
    await tapWhenUp(run, 'results.double');
    end(true);
    await run.until(() => run.store.load().copper === before.copper + copper * 2);
    await tapWhenUp(run, 'results.powerAgain');
    await run.until(() => run.shell.place() === 'run');
    expect(run.sim().config).toMatchObject({ chapter: 2, stage: 3 });
    expect(run.faults).toEqual([]);
  });

  it('and never holds up the way on while its ad plays, whose copper still comes', async () => {
    const { ads, end } = heldAd();
    const run = await stageRun(1, { ads });
    const before = run.store.load().copper;
    endRun(run, 'won');
    await strip(run);
    await run.until(() => doubler(run) !== null);
    const copper = run.store.load().copper - before;
    tap(doubler(run)!);
    await run.tick(2);
    await tapWhenUp(run, 'results.nextStage');
    await run.until(() => run.shell.run?.engine.state.config.stage === 3);
    end(true);
    await run.until(() => run.store.load().copper - before === copper * 2);
    expect(run.faults).toEqual([]);
  });

  it("the copper of its doors too, on the strip and on the results' line", async () => {
    const won = await stageRun(1);
    const start = won.store.load().copper;
    won.sim().variety!.copper = 4;
    endRun(won, 'won');
    await strip(won);
    await won.tick(120);
    const copper = won.store.load().copper - start;
    // five yards and the Coin's one more
    expect(copper % 6).toBe(0);
    expect(won.texts()).toContain(paid(copper));

    const lost = await stageRun(1);
    const before = lost.store.load().copper;
    lost.sim().variety!.copper = -2;
    await lose(lost, 2);
    // a ware for half a yard, of two yards
    const left = lost.store.load().copper - before;
    expect(left).toBe(copper / 4);
    expect(lost.texts()).toContain(paid(left));
    expect(lost.texts()).toContain(t('site.results.wayside', { n: `${-left / 3}` }));
    expect([...won.faults, ...lost.faults]).toEqual([]);
  });

  it("the fifth on the results, which lead on to the next chapter's first", async () => {
    const run = await stageRun(4);
    const before = run.store.load();
    endRun(run, 'won');
    await run.until(() => run.shell.place() === 'results');
    await run.tick(60);
    expect(run.store.load().copper).toBeGreaterThan(before.copper);
    expect(run.texts()).toContain('2-5');
    expect(run.texts()).toContain(t('results.cleared'));
    await tapWhenUp(run, 'results.nextChapter');
    await run.until(() => run.shell.place() === 'run');
    expect(run.sim().config).toMatchObject({ chapter: 3, stage: 1 });
    expect(run.faults).toEqual([]);
  });

  it('and names hard mode as the twelfth star opens it, with the way on to the next stage', async () => {
    const stages = newStages();
    const run = await stageRun(3, { save: { stages: { ...stages, stars: stages.stars.map((_, i) => (i < 8 ? 3 : 0)) } } });
    expect(run.sim().config).toMatchObject({ chapter: 2, stage: 4 });
    endRun(run, 'won');
    await run.until(() => run.shell.place() === 'results');
    await run.tick(60);
    expect(run.texts()).toContain(t('results.stageCleared'));
    expect(run.texts()).toContain(t('results.hardUnlockedStages', { n: BALANCE.stages.hardStars }));
    await tapWhenUp(run, 'results.nextStage');
    await run.until(() => run.shell.place() === 'run');
    expect(run.sim().config).toMatchObject({ chapter: 2, stage: 5 });
  });
});

describe('a stage from a link', { timeout: 60_000 }, () => {
  it.each(['won', 'lost'] as const)('pays nothing, %s', async (outcome) => {
    const { ads } = heldAd();
    const run = await liveRun({ query: '?direct&yard=8-3', ads });
    const before = run.store.load();
    if (outcome === 'lost') await lose(run, 2);
    else {
      endRun(run, 'won');
      await strip(run);
      await run.tick(30);
    }
    expect(run.store.load()).toEqual(before);
    expect(doubler(run)).toBeNull();
  });
});
