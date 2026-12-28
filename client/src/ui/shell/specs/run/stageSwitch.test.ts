import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../../../i18n';
import { loadRun } from '../../../../meta/runKeep';
import type { SaveData } from '../../../../meta/save';
import type { MemoryStore } from '../../../../meta/saveStore';
import { newStages, stageCleared, stageNumber } from '../../../../meta/stages';
import { setSentBack, setStagesLive } from '../../../../meta/stagesLive';
import { liveRun, type LiveRun } from '../../../../testkit/liveRun';
import { clearedChapterOne, deviceWith, endRun, findTap, rigShell, tap, tapWhenUp, type ShellRig } from '../../../../testkit/testShell';

// The yard stages turned off and on between two launches (meta/stagesLive.ts), on the real Shell: a run kept halfway in
// one form is offered, paid as what it is, and leads on in the form played now. setStagesLive(true) stands in for the
// release switch, setSentBack for the operator's rule.

afterEach(() => {
  setSentBack(false);
  setStagesLive(false);
  vi.unstubAllGlobals();
});

/** Chapter 1 done and the first `more` stages of chapter 2. */
function onStages(more: number): Partial<SaveData> {
  const stages = newStages();
  return { ...clearedChapterOne(), stars: [3], stages: { ...stages, stars: stages.stars.map((_, i) => (i < 5 + more ? 3 : 0)) } };
}

const store = (rig: ShellRig) => rig.platform.storage as MemoryStore;
const config = (rig: ShellRig) => rig.shell.run!.engine.state.config;

/** A run from the lobby's PLAY, left at `wave` as the page went away. */
async function left(save: Partial<SaveData>, wave: number): Promise<LiveRun> {
  const run = await liveRun({ storage: deviceWith(save) });
  run.steer('still');
  await run.tick(3);
  run.sim().wave = wave;
  run.platform.hide();
  await run.tick(1);
  expect(loadRun(store(run))?.state.wave).toBe(wave);
  return run;
}

async function launch(storage: MemoryStore): Promise<ShellRig> {
  const rig = await rigShell({ storage });
  await rig.shell.start();
  await rig.tick(3);
  return rig;
}

async function goOn(rig: ShellRig): Promise<void> {
  expect(rig.texts()).toContain(t('run.unfinished'));
  await tapWhenUp(rig, 'common.continue');
  await rig.until(() => rig.shell.place() === 'run');
  await tapWhenUp(rig, 'run.resume');
}

/** Taps a results button and waits for the run it starts. */
async function into(rig: ShellRig, key: string): Promise<void> {
  const was = rig.shell.run;
  await tapWhenUp(rig, key);
  await rig.until(() => rig.shell.place() === 'run' && rig.shell.run !== was);
}

describe('a stage kept halfway, the player sent back since', { timeout: 120_000 }, () => {
  it('goes on as the stage, is paid as one, and ends on results that lead to no next stage', async () => {
    setStagesLive(true);
    const run = await left(onStages(1), 9);
    setSentBack(true);
    const rig = await launch(store(run));
    await goOn(rig);
    expect(config(rig)).toMatchObject({ chapter: 2, stage: 2, yard: 'five' });
    endRun(rig, 'won');
    // the way to the lobby names what waits there
    const lobby = () => rig.texts().find((s) => s.endsWith('in the lobby'));
    await rig.until(() => lobby() !== undefined);
    expect(rig.texts()).not.toContain(t('results.nextStage'));
    const paid = rig.store.load();
    expect(stageCleared(paid, stageNumber(2, 2), false)).toBe(true);
    expect(paid.best[1]).toBe(20);
    expect(loadRun(store(rig))).toBeNull();
    tap(findTap(rig.app.stage, lobby()!)!);
    await rig.until(() => rig.shell.place() === 'lobby');
    expect(rig.faults).toEqual([]);

    // brought back in, his path goes on behind it
    setSentBack(false);
    const back = await launch(store(rig));
    await back.until(() => back.shell.place() === 'lobby');
    expect(back.texts()).toContain(`${t('lobby.play')} 2-3`);
  });

  it('played again after a loss is the open field', async () => {
    setStagesLive(true);
    const run = await left(onStages(1), 9);
    setSentBack(true);
    const rig = await launch(store(run));
    await goOn(rig);
    rig.shell.run!.engine.state.players[0].revives = 0;
    endRun(rig, 'lost');
    await into(rig, 'results.again');
    expect(config(rig)).toMatchObject({ chapter: 2 });
    expect(config(rig).yard).toBeUndefined();
    expect(rig.faults).toEqual([]);
  });

  it('that wins its chapter leads on to the next one on the open field', async () => {
    setStagesLive(true);
    const run = await left(onStages(4), 9);
    setSentBack(true);
    const rig = await launch(store(run));
    await goOn(rig);
    expect(config(rig)).toMatchObject({ chapter: 2, stage: 5 });
    endRun(rig, 'won');
    await into(rig, 'results.nextChapter');
    expect(rig.store.load()).toMatchObject({ cleared: 2, chapter: 3 });
    expect(config(rig).chapter).toBe(3);
    expect(config(rig).yard).toBeUndefined();
    expect(rig.faults).toEqual([]);
  });
});

describe('an open-field run kept halfway, the stages turned on since', { timeout: 120_000 }, () => {
  it('goes on as it was, is paid as one, and played again is the stage his path goes on with', async () => {
    const run = await left(clearedChapterOne(), 12);
    setStagesLive(true);
    const rig = await launch(store(run));
    await goOn(rig);
    expect(config(rig).yard).toBeUndefined();
    expect(rig.shell.run!.engine.state.wave).toBe(12);
    rig.shell.run!.engine.state.players[0].revives = 0;
    endRun(rig, 'lost');
    await into(rig, 'results.powerAgain');
    // the waves it cleared are the chapter's first stage
    expect(stageCleared(rig.store.load(), stageNumber(2, 1), false)).toBe(true);
    expect(config(rig)).toMatchObject({ chapter: 2, stage: 2, yard: 'five' });
    expect(rig.faults).toEqual([]);
  });
});
