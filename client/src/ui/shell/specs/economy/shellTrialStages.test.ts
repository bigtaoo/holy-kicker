import { stageConfig, YARD } from '@hk/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../../../i18n';
import { BALANCE } from '../../../../meta/balance';
import { ownsDye, seasonDye } from '../../../../meta/dyes';
import { loadRun } from '../../../../meta/runKeep';
import { newSave, type SaveData } from '../../../../meta/save';
import { seasonOf } from '../../../../meta/season';
import { newStages } from '../../../../meta/stages';
import { setStagesLive } from '../../../../meta/stagesLive';
import { newTrial, trialChapter, trialCopper, trialMutator } from '../../../../meta/trial';
import { lobbyRig, words } from '../../../../testkit/lobbyRig';
import type { MemoryStore } from '../../../../meta/saveStore';
import { endRun, rawKeys, rigShell, tapWhenUp, type ShellRig } from '../../../../testkit/testShell';
import { stageName } from '../../../lobby/stagePath';

// The season trial as yard stages (docs/economy.md "As stages"), behind their dev switch, on the real Shell: Start
// plays the season's next stage in the yards, a won one opens the next and pays at 2, 4 and 5, a lost one is
// tried again, and the chapter path and hard mode's records never hear of it.

const NOW = new Date(Date.UTC(2026, 11, 7, 12)).getTime();
const SEASON = seasonOf(NOW);

function veteran(): Partial<SaveData> {
  const best = newSave().best.map(() => BALANCE.waves);
  const stages = newStages();
  return { firstRunDone: true, cleared: BALANCE.chapters, chapter: BALANCE.chapters, runs: 200, level: 30, best, stars: best.map(() => 1),
    stages: { ...stages, stars: stages.stars.map(() => 1) } };
}

const start = (save: SaveData, stage: number) => `${t('trial.start')} · ${stageName(trialChapter(save), stage - 1, true)}`;
const won = (n: number) => t('lobby.trialStages', { n, total: BALANCE.stages.perChapter });

async function openTrial(rig: ShellRig): Promise<void> {
  await tapWhenUp(rig, 'tasks.button');
  await tapWhenUp(rig, 'trial.tab');
  await rig.until(() => words(rig).includes(t('trial.title')));
}

/** Starts stage `stage` from the Trial page. */
async function begin(rig: ShellRig, stage: number): Promise<void> {
  const label = start(rig.store.load(), stage);
  await rig.until(() => words(rig).includes(label));
  await tapWhenUp(rig, label);
  await rig.until(() => rig.shell.place() === 'run');
  await rig.tick(3);
}

/** The page is closed in wave `wave` of the stage in play, and opened again: the resume offer. */
async function reopen(rig: ShellRig, wave: number): Promise<ShellRig> {
  const s = rig.shell.run!.engine.state;
  Object.assign(s, { wave });
  s.yard!.n = Math.ceil(wave / YARD.waves);
  rig.platform.hide();
  await rig.tick(1);
  const next = await rigShell({ storage: rig.platform.storage as MemoryStore });
  await next.shell.start();
  await next.tick(3);
  return next;
}

/** The stage in play ends, back on the Trial page. */
async function finish(rig: ShellRig, outcome: 'won' | 'lost'): Promise<void> {
  endRun(rig, outcome);
  await rig.until(() => rig.shell.place() === 'lobby');
  await rig.until(() => words(rig).includes(t('trial.title')));
}

describe('the season trial as yard stages', { timeout: 60_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    setStagesLive(true);
  });
  afterEach(() => {
    setStagesLive(false);
    vi.useRealTimers();
  });

  it('plays its first stage in walled yards, opens the next when won and leaves the path alone', async () => {
    const rig = await lobbyRig(veteran());
    const track = vi.spyOn(rig.net, 'track');
    await openTrial(rig);
    const before = rig.store.load();
    for (const s of BALANCE.trial.steps) expect(words(rig)).toContain(t('results.stage', { n: s.stage }));
    await begin(rig, 1);

    const run = rig.shell.run!;
    expect(run.engine.state.config).toMatchObject({ ...stageConfig(trialChapter(before), 1), hard: true, mutator: trialMutator(before, NOW),
      revives: 0 });
    expect(run['yard'], 'the walls are drawn').toBeTruthy();
    expect(track).toHaveBeenCalledWith('run_start', expect.objectContaining({ trial: true, stage: 1, hard: true }));
    expect(rig.texts().some((s) => s.startsWith(t('trial.title')) && s.includes(`1/${YARD.yards}`)), rig.texts().join('|')).toBe(true);

    await finish(rig, 'won');
    expect(track).toHaveBeenCalledWith('run_end', expect.objectContaining({ trial: true, stage: 1, won: true }));
    const save = rig.store.load();
    expect(save.trial).toEqual({ ...newTrial(SEASON), stages: 1 });
    expect(save.runs).toBe(before.runs + 1);
    expect([save.stages, save.hardStages, save.hardBest, save.hardStars, save.grit])
      .toEqual([before.stages, before.hardStages, before.hardBest, before.hardStars, before.grit]);
    expect(words(rig)).toContain(won(1));
    expect(words(rig)).toContain(start(save, 2));
    expect(rawKeys(rig.texts())).toEqual([]);
    expect(rig.faults).toEqual([]);
  });

  it('a lost stage is tried again, and the milestones pay at stages 2, 4 and 5', async () => {
    const rig = await lobbyRig({ ...veteran(), trial: { ...newTrial(SEASON), stages: 3, claimed: 0b001 } });
    await openTrial(rig);
    await begin(rig, 4);
    await finish(rig, 'lost');
    expect(rig.store.load().trial.stages).toBe(3);

    await begin(rig, 4);
    await finish(rig, 'won');
    let before = rig.store.load();
    await tapWhenUp(rig, 'merit.claim', { n: 1 });
    await rig.tick(5);
    expect(rig.store.load().jade - before.jade).toBe(BALANCE.trial.steps[1].jade);

    await begin(rig, 5);
    await finish(rig, 'won');
    before = rig.store.load();
    expect(before.trial.stages).toBe(5);
    await tapWhenUp(rig, 'merit.claim', { n: 1 });
    await rig.tick(5);
    const save = rig.store.load();
    expect(ownsDye(save, 'kicker', seasonDye(SEASON))).toBe(true);
    expect(save.trial).toMatchObject({ claimed: 0b111, cleared: [SEASON] });
    expect(rig.faults).toEqual([]);
  });

  it("closed halfway, is offered as the trial, and goes on and counts as the trial's, not the path's", async () => {
    const rig = await lobbyRig({ ...veteran(), trial: { ...newTrial(SEASON), stages: 1 } });
    await openTrial(rig);
    await begin(rig, 2);
    const { config } = rig.shell.run!.engine.state;
    const next = await reopen(rig, 9);
    const before = next.store.load();
    expect(next.texts()).toContain(t('trial.title'));
    expect(next.texts()).toContain(t('run.yard', { n: 3, total: BALANCE.stages.perChapter }));
    expect(rawKeys(next.texts())).toEqual([]);

    await tapWhenUp(next, 'common.continue');
    await next.until(() => next.shell.place() === 'run');
    const run = next.shell.run!;
    expect(run.engine.state).toMatchObject({ wave: 9, config });
    expect(run['yard'], 'the walls are drawn').toBeTruthy();
    await finish(next, 'won');
    const save = next.store.load();
    expect(save.trial).toEqual({ ...newTrial(SEASON), stages: 2 });
    expect([save.stages, save.hardStages, save.hardBest, save.hardStars, save.grit])
      .toEqual([before.stages, before.hardStages, before.hardBest, before.hardStars, before.grit]);
    expect(loadRun(next.platform.storage)).toBeNull();
    expect(next.faults).toEqual([]);
  });

  it('given up from the offer, is a lost try at the trial', async () => {
    const rig = await lobbyRig(veteran());
    await openTrial(rig);
    await begin(rig, 1);
    const next = await reopen(rig, 9);
    const track = vi.spyOn(next.net, 'track');
    const before = next.store.load();
    await tapWhenUp(next, 'run.giveUp');
    await next.until(() => next.shell.place() === 'lobby');
    await next.until(() => words(next).includes(t('trial.title')));
    expect(track).toHaveBeenCalledWith('run_end', expect.objectContaining({ trial: true, stage: 1, won: false }));
    const save = next.store.load();
    expect(save.trial).toEqual(before.trial);
    expect([save.stages, save.hardStages]).toEqual([before.stages, before.hardStages]);
    expect(loadRun(next.platform.storage)).toBeNull();
    expect(next.faults).toEqual([]);
  });

  it('takes a season begun on the open field on: wave 36 is four stages, its first two milestones waiting', async () => {
    const rig = await lobbyRig({ ...veteran(), trial: { ...newTrial(SEASON), best: 35 } });
    await openTrial(rig);
    const before = rig.store.load();
    expect(words(rig)).toContain(won(4));
    await tapWhenUp(rig, 'merit.claim', { n: 2 });
    await rig.tick(5);
    expect(rig.store.load().copper - before.copper).toBe(trialCopper(before, 0));
    expect(rig.store.load().trial.claimed).toBe(0b011);
    expect(words(rig)).toContain(start(before, 5));
  });
});
