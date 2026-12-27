import { afterEach, describe, expect, it, vi } from 'vitest';
import { API, boardServer } from '../../../../testkit/boardServer';
import { liveRun, type LiveOptions, type LiveRun } from '../../../../testkit/liveRun';
import { reload } from '../../../../testkit/lobbyRig';
import { sentPosts } from '../../../../testkit/sentPosts';
import { endRun, findTap, tap, tapWhenUp } from '../../../../testkit/testShell';
import { t } from '../../../../i18n';
import { newStages, stageCleared, stageNumber, type StageTrack } from '../../../../meta/stages';
import { setStagesLive } from '../../../../meta/stagesLive';

// The yard stages from the lobby, behind their dev switch (meta/stagesLive.ts), on the real Shell: PLAY starts the
// picked stage, a won one is kept as its strip comes up and moves the path on, now and after a reload.

afterEach(() => {
  setStagesLive(false);
  vi.unstubAllGlobals();
});

const play = (stage: string) => `${t('lobby.play')} ${stage}`;

/** A track with the first `n` stages of the ladder won with three stars. */
function won(n: number): StageTrack {
  const track = newStages();
  return { ...track, stars: track.stars.map((_, i) => (i < n ? 3 : 0)) };
}

/** A player with chapter 1 done and the first `more` stages of chapter 2, whose lobby's PLAY has started the next. */
async function stageRun(more: number, o: LiveOptions = {}): Promise<LiveRun> {
  setStagesLive(true);
  boardServer();
  const run = await liveRun({ api: API, ...o,
    save: { firstRunDone: true, cleared: 1, chapter: 2, runs: 3, level: 3, best: [50], stars: [3], stages: won(5 + more), ...o.save } });
  run.steer('still');
  return run;
}

const at = (run: LiveRun) => {
  const { chapter, stage, hard } = run.sim().config;
  return { chapter, stage, hard: !!hard };
};
const strip = (run: LiveRun) => run.until(() => run.texts().includes(t('results.nextStage')));
async function toLobby(run: LiveRun): Promise<void> {
  await tapWhenUp(run, 'results.lobby');
  await run.until(() => run.shell.place() === 'lobby');
  await run.tick(5);
}

describe('a stage from the lobby', { timeout: 60_000 }, () => {
  it('is kept as its strip comes up, moves the path on, and is still there after a reload', async () => {
    const run = await stageRun(1);
    expect(at(run)).toEqual({ chapter: 2, stage: 2, hard: false });
    run.sim().tick = 3000;
    endRun(run, 'won');
    await strip(run);
    const n = stageNumber(2, 2);
    // a page closed on the strip has it already
    expect(run.store.load().stages.stars[n - 1]).toBe(3);
    expect(run.store.load().stages.times[n - 1]).toBeGreaterThanOrEqual(1000);
    await toLobby(run);
    expect(run.texts()).toContain(play('2-3'));
    expect(findTap(run.app.stage, 'stage_chest_2')).not.toBeNull();

    const again = await reload(run, { api: API });
    expect(again.texts()).toContain(play('2-3'));
    expect(stageCleared(again.store.load(), n, false)).toBe(true);
    expect(run.faults).toEqual([]);
  });

  it('takes a star for a revive and one for health under half', async () => {
    const run = await stageRun(0);
    run.sim().players[0].revives--;
    run.sim().players[0].lowest = 400;
    endRun(run, 'won');
    await strip(run);
    expect(run.store.load().stages.stars[stageNumber(2, 1) - 1]).toBe(1);
  });

  it('goes on to the next stage with the save, and keeps that one too', async () => {
    const run = await stageRun(0);
    endRun(run, 'won');
    await tapWhenUp(run, 'results.nextStage');
    await run.until(() => run.shell.run?.engine.state.config.stage === 2);
    endRun(run, 'won');
    await strip(run);
    expect([1, 2, 3].map((k) => stageCleared(run.store.load(), stageNumber(2, k), false))).toEqual([true, true, false]);
  });

  it('clears the chapter with its fifth stage, on the stage board, and ends on the results', async () => {
    const run = await stageRun(4);
    const sent = sentPosts(API);
    expect(at(run)).toEqual({ chapter: 2, stage: 5, hard: false });
    run.sim().tick = 9000; // a board takes no run faster than its waves can be
    endRun(run, 'won');
    await run.until(() => run.shell.place() === 'results');
    await run.tick(10);
    await run.net.flush();
    const save = run.store.load();
    expect(save.cleared).toBe(2);
    expect(save.chapter).toBe(3);
    expect(save.stars[1]).toBe(3);
    expect(sent.to('/v1/runs')).toHaveLength(1);
    expect(sent.events('run_end')).toEqual([expect.objectContaining({ chapter: 2, stage: 5, won: true })]);
    // the main button goes on to chapter 3; the other one leads here
    const collect = run.texts().find((x) => x.startsWith('Collect '));
    tap(findTap(run.app.stage, collect!)!);
    await run.until(() => run.shell.place() === 'lobby');
    await run.tick(5);
    expect(run.texts()).toContain(play('3-1'));
  });

  it('plays hard mode, and leaves the normal track alone', async () => {
    const run = await stageRun(5, { save: { cleared: 2, chapter: 2, best: [50, 50], stars: [3, 3], hard: true } });
    expect(at(run)).toEqual({ chapter: 2, stage: 1, hard: true });
    const { stages } = run.store.load();
    endRun(run, 'won');
    await strip(run);
    const save = run.store.load();
    expect(stageCleared(save, stageNumber(2, 1), true)).toBe(true);
    expect(save.stages).toEqual(stages);
  });

  it('keeps nothing of a lost one', async () => {
    const run = await stageRun(2);
    const { stages, cleared, best } = run.store.load();
    run.sim().players[0].revives = 0;
    endRun(run, 'lost');
    await run.until(() => run.shell.place() === 'results');
    const save = run.store.load();
    expect([save.stages, save.cleared, save.best]).toEqual([stages, cleared, best]);
  });

  it('leaves the open field as it was once the switch is off', async () => {
    const run = await stageRun(0);
    endRun(run, 'won');
    await strip(run);
    await toLobby(run);
    setStagesLive(false);
    const plain = await reload(run, { api: API });
    expect(plain.texts()).toContain(t('lobby.play'));
    tap(findTap(plain.app.stage, 'play')!);
    await plain.until(() => plain.shell.place() === 'run');
    expect(plain.shell.run!.engine.state.config.stage).toBeFalsy();
    expect(plain.shell.run!.engine.state.yard).toBeFalsy();
  });
});

describe('a stage from a link', { timeout: 60_000 }, () => {
  it('keeps nothing', async () => {
    const run = await liveRun({ query: '?direct&yard=8-3' });
    const before = run.store.load();
    endRun(run, 'won');
    await strip(run);
    expect(run.store.load()).toEqual(before);
  });
});
