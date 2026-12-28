import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../../../i18n';
import type { SaveData } from '../../../../meta/save';
import { stageCleared } from '../../../../meta/stages';
import { setStagesLive } from '../../../../meta/stagesLive';
import { loadRun } from '../../../../meta/runKeep';
import { TICK_RATE } from '@hk/engine';
import { liveRun, type LiveOptions, type LiveRun } from '../../../../testkit/liveRun';
import type { MemoryStore } from '../../../../meta/saveStore';
import { endRun, findTap, rawKeys, rigShell, tapNamed, tapWhenUp } from '../../../../testkit/testShell';

// A new save with the yard stages live (meta/stagesLive.ts; docs/yard-design.md section 10), on the real Shell: its first
// run is its own stage 1-1, with the opening's lesson and a real clear; without the switch it is the open field's short run.

afterEach(() => {
  setStagesLive(false);
  vi.unstubAllGlobals();
});

/** A new save's launch with the stages live, or with `o.save`. */
async function launch(o: LiveOptions = {}): Promise<LiveRun> {
  setStagesLive(true);
  const run = await liveRun({ save: {}, ...o });
  run.steer('still');
  return run;
}

const play = (stage: string) => `${t('lobby.play')} ${stage}`;
const FIRST = { yard: 'five', chapter: 1, stage: 1, firstRun: true, hard: false };

async function lose(run: LiveRun): Promise<void> {
  run.sim().players[0].revives = 0;
  endRun(run, 'lost');
  await run.until(() => run.shell.place() === 'results' || findTap(run.app.stage, t('run.giveUp')) !== null);
  if (run.shell.place() === 'run') await tapWhenUp(run, 'run.giveUp');
  await run.until(() => run.shell.place() === 'results');
  await run.tick(60);
}

describe("a new save's first run with the stages live", { timeout: 60_000 }, () => {
  it('is stage 1-1 at once, with the move hint and its first yard on the counter', async () => {
    const run = await launch();
    expect(run.sim().config).toMatchObject(FIRST);
    await run.ticks(TICK_RATE);
    expect(run.texts()).toContain(t('tutorial.move'));
    expect(run.texts()).toContain(t('run.yard', { n: 1, total: 5 }));
    expect(rawKeys(run.texts())).toEqual([]);
    expect(run.faults).toEqual([]);
  });

  it('won, is a real clear with the lesson cards: its chest pays, and 1-2 is next', async () => {
    const run = await launch();
    const before = run.store.load();
    run.sim().tick = 6000;
    endRun(run, 'won');
    await run.until(() => run.shell.place() === 'results' || run.texts().includes(t('results.nextStage')));
    await run.until(() => run.shell.place() === 'results');
    await run.tick(60);
    const save = run.store.load();
    expect(save).toMatchObject({ firstRunDone: true, runs: 1 });
    expect([1, 2].map((n) => stageCleared(save, n, false))).toEqual([true, false]);
    expect(save.copper).toBeGreaterThan(0);
    expect(save.gear).not.toEqual(before.gear); // its chest was opened on the results
    expect(run.texts()).toContain(t('results.nextStage'));
    expect(save.technique).not.toBeNull();
    await tapWhenUp(run, 'results.nextStage');
    await run.until(() => run.shell.run?.engine.state.config.stage === 2);
    expect(run.sim().config.firstRun).toBeFalsy();
    expect(run.faults).toEqual([]);
  });

  it('lost, leads back to 1-1, from the results and from the lobby', async () => {
    const run = await launch();
    await lose(run);
    expect(stageCleared(run.store.load(), 1, false)).toBe(false);
    const again = [t('results.again'), t('results.powerAgain')].find((x) => findTap(run.app.stage, x))!;
    expect(again).toBeDefined();
    const next = await rigShell({ storage: run.platform.storage as MemoryStore });
    await next.shell.start();
    await next.until(() => next.shell.place() === 'lobby');
    await next.until(() => next.texts().includes(play('1-1')));
    await tapNamed(next, 'play');
    await next.until(() => next.shell.place() === 'run');
    // the first run is behind him: 1-1 as everyone plays it
    expect(next.shell.run!.engine.state.config).toMatchObject({ yard: 'five', chapter: 1, stage: 1 });
    expect(next.shell.run!.engine.state.config.firstRun).toBeFalsy();
    expect(next.faults).toEqual([]);
  });

  it('starts over when it was left in its first waves', async () => {
    const run = await launch();
    run.platform.hide();
    await run.tick(1);
    const next = await launch({ storage: run.platform.storage as MemoryStore });
    expect(next.texts()).not.toContain(t('run.unfinished'));
    expect(next.sim().config).toMatchObject(FIRST);
  });

  it("starts from the title's PLAY under ?title", async () => {
    const run = await launch({ query: '?title' });
    expect(run.sim().config).toMatchObject(FIRST);
  });
});

describe('a save between the two', { timeout: 60_000 }, () => {
  it('that played the short run and won no stage opens in the lobby, on 1-1', async () => {
    const save: Partial<SaveData> = { firstRunDone: true, runs: 1 };
    const run = await launch({ save });
    expect(run.sim().config).toMatchObject({ yard: 'five', chapter: 1, stage: 1 });
    expect(run.sim().config.firstRun).toBeFalsy();
  });

  it("without the switch plays the open field's short run, and keeps no stage", async () => {
    const run = await liveRun({ save: {} });
    expect(run.sim().config).toMatchObject({ chapter: 1, firstRun: true, waves: 20 });
    expect(run.sim().config.yard).toBeUndefined();
    expect(run.sim().config.stage).toBeUndefined();
  });

  it('sent back to the open field with 1-1 kept is offered it, and given up it was the first run', async () => {
    const run = await launch();
    run.sim().wave = 9;
    run.platform.hide();
    await run.tick(1);
    expect(loadRun(run.platform.storage)?.state.config.stage).toBe(1);
    setStagesLive(false);
    const next = await rigShell({ storage: run.platform.storage as MemoryStore });
    await next.shell.start();
    await tapWhenUp(next, 'run.giveUp');
    await next.until(() => next.store.load().firstRunDone);
    expect(loadRun(next.platform.storage)).toBeNull();
    expect(next.faults).toEqual([]);
  });
});
