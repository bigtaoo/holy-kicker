import { Engine, hashState, type LocalInputSource, type SimState } from '@hk/engine';
import { Bot, suggestCard } from '@hk/engine/bot/bot';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../../../i18n';
import { keepRun, loadRun } from '../../../../meta/runKeep';
import type { MemoryStore } from '../../../../meta/saveStore';
import { newStages, stageCleared, stageNumber } from '../../../../meta/stages';
import { setStagesLive } from '../../../../meta/stagesLive';
import { liveRun, TICK_MS, type LiveRun } from '../../../../testkit/liveRun';
import { deviceWith, endRun, rawKeys, rigShell, tapWhenUp, type ShellRig } from '../../../../testkit/testShell';

// A stage of the save's own path closed halfway (meta/resume.ts), on the real Shell: offered at the next launch by its yard,
// gone on with to the tick, and paid once whichever moment the page was closed in.

afterEach(() => {
  setStagesLive(false);
  vi.unstubAllGlobals();
});

const NUMBER = stageNumber(2, 2);

/** A player whose next stage is 2-2. */
function device(): MemoryStore {
  setStagesLive(true);
  const stages = newStages();
  return deviceWith({ firstRunDone: true, cleared: 1, chapter: 2, runs: 3, level: 3, best: [50], stars: [3],
    stages: { ...stages, stars: stages.stars.map((_, i) => (i < NUMBER - 1 ? 3 : 0)) } });
}

/** 2-2 started from the lobby. */
async function playing(storage = device()): Promise<LiveRun> {
  const run = await liveRun({ storage });
  run.steer('still');
  expect(run.sim().config).toMatchObject({ chapter: 2, stage: 2, yard: 'five' });
  return run;
}

/** The next launch on that device. */
async function launch(storage: MemoryStore): Promise<ShellRig> {
  const rig = await rigShell({ storage });
  await rig.shell.start();
  await rig.tick(3);
  return rig;
}

const store = (rig: ShellRig) => rig.platform.storage as MemoryStore;
const strip = (rig: ShellRig) => rig.until(() => rig.texts().includes(t('results.nextStage')));

describe('a stage closed halfway', { timeout: 120_000 }, () => {
  it('goes on from its third yard and from its hall to the hash of the run that was never closed', async () => {
    // one run played by the bot, never closed; its two moments are kept, opened and played on in the shell
    const whole = new Engine({ ...(await playing()).sim().config, seed: 6 });
    const bot = new Bot(0, 'skilled', 6);
    const moments: [string, (s: SimState) => boolean][] = [
      [t('run.yard', { n: 3, total: 5 }), (s) => s.yard!.n === 3 && s.wave === 10 && s.waveKills > 50],
      [t('run.hall', { n: 5, total: 5 }), (s) => s.yard!.n === 5 && (s.elites.length > 0 || s.boss !== null)],
    ];
    for (const [reached, at] of moments) {
      // with no card open: the sim would stand until one is picked
      const there = (s: SimState) => at(s) && s.players[0].offer.length === 0;
      for (let i = 0; i < 12_000 && !there(whole.state); i++) {
        whole.state.players[0].hp = whole.state.players[0].maxHp;
        whole.step([bot.command(whole.state)]);
      }
      expect(there(whole.state)).toBe(true);
      const storage = device();
      keepRun(storage, { state: whole.state, freeRevives: 0, kills: 700, elites: 1, bosses: 0 });
      const rig = await launch(storage);
      expect(rig.texts()).toContain(t('results.stage', { n: '2-2' }));
      expect(rig.texts()).toContain(reached);
      expect(rawKeys(rig.texts())).toEqual([]);
      await tapWhenUp(rig, 'common.continue');
      await rig.until(() => rig.shell.place() === 'run');
      const game = rig.shell.run!;
      // a resumed run opens paused, for the thumb to find the stick
      await tapWhenUp(rig, 'run.resume');
      const back = game.engine.state;
      for (let i = 0; i < 30 && back.tick < whole.state.tick + 90; i++) {
        if (back.players[0].offer.length > 0) game.pick(suggestCard(back.players[0]));
        await rig.tick(10, TICK_MS);
      }
      expect(back.tick).toBeGreaterThanOrEqual(whole.state.tick + 90);
      // the run that was never closed takes the same commands
      const { history } = game.engine.input as LocalInputSource;
      while (whole.state.tick < back.tick) whole.step(history.filter((c) => c.tick === whole.state.tick + 1));
      expect(hashState(back)).toBe(hashState(whole.state));
      expect(rig.faults).toEqual([]);
    }
  });

  it("is kept at a wave's start and when the page is hidden, and is gone once its results are in", async () => {
    const run = await playing();
    await run.ticks(5);
    expect(loadRun(store(run))?.state.config).toMatchObject({ chapter: 2, stage: 2, yard: 'five' });
    run.sim().wave = 9;
    run.platform.hide();
    await run.tick(1);
    expect(loadRun(store(run))!.state.wave).toBe(9);
    endRun(run, 'won');
    await strip(run);
    expect(loadRun(store(run))).toBeNull();
    const paid = run.store.load();
    expect(stageCleared(paid, NUMBER, false)).toBe(true);
    // closed while the strip shows: nothing is kept again, so nothing is paid again
    run.platform.hide();
    await run.tick(1);
    expect(loadRun(store(run))).toBeNull();
    const next = await launch(store(run));
    await next.until(() => next.shell.place() === 'lobby');
    expect(next.store.load()).toMatchObject({ runs: paid.runs, copper: paid.copper, stages: paid.stages });
  });

  it('won in the moment the page closed, is paid at the next launch, once', async () => {
    const run = await playing();
    run.sim().wave = 17;
    run.sim().outcome = 'won';
    keepRun(store(run), { state: run.sim(), freeRevives: 0, kills: 900, elites: 1, bosses: 1 });
    const next = await launch(store(run));
    await next.until(() => next.shell.place() === 'results');
    await next.tick(60);
    expect(next.texts()).not.toContain(t('run.unfinished'));
    const paid = next.store.load();
    expect(stageCleared(paid, NUMBER, false)).toBe(true);
    expect(paid.runs).toBe(4);
    expect(loadRun(store(next))).toBeNull();
    const last = await launch(store(next));
    await last.until(() => last.shell.place() === 'lobby');
    expect(last.store.load().copper).toBe(paid.copper);
    // its results lead on along the path
    await tapWhenUp(next, 'results.nextStage');
    await next.until(() => next.shell.run?.engine.state.config.stage === 3);
    expect(next.shell.run!.engine.state.config).toMatchObject({ yard: 'five', chapter: 2 });
    expect(next.faults).toEqual([]);
  });

  it('gone on with and won, pays and clears its own stage', async () => {
    const run = await playing();
    run.sim().wave = 9;
    run.platform.hide();
    await run.tick(1);
    const next = await launch(store(run));
    await tapWhenUp(next, 'common.continue');
    await next.until(() => next.shell.place() === 'run');
    endRun(next, 'won');
    await strip(next);
    const save = next.store.load();
    expect(stageCleared(save, NUMBER, false)).toBe(true);
    expect(save.runs).toBe(4);
    expect(loadRun(store(next))).toBeNull();
    expect(next.faults).toEqual([]);
  });

  it('given up, is a lost run with its yards paid: the stage stays open', async () => {
    const run = await playing();
    Object.assign(run.sim(), { wave: 9, kills: 1500 });
    run.sim().yard!.stage!.cleared = 2;
    run.platform.hide();
    await run.tick(1);
    const before = run.store.load();
    const next = await launch(store(run));
    await tapWhenUp(next, 'run.giveUp');
    await next.until(() => next.shell.place() === 'results');
    await next.tick(60);
    const save = next.store.load();
    expect(stageCleared(save, NUMBER, false)).toBe(false);
    expect(save.copper).toBeGreaterThan(before.copper);
    expect(save.runs).toBe(4);
    expect(loadRun(store(next))).toBeNull();
    expect(next.texts()).toContain('2-2');
    expect(next.faults).toEqual([]);
  });

  it("leaves a dev link's stage unkept, as it pays nothing", async () => {
    const rig = await liveRun({ storage: device(), query: '?direct&yard=2-2' });
    rig.sim().wave = 9;
    rig.platform.hide();
    await rig.tick(1);
    expect(rig.sim().config.stage).toBe(2);
    expect(loadRun(store(rig))).toBeNull();
  });
});
