import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MONK_IDS } from '@hk/engine';
import { t, type Key } from '../../../../i18n';
import { BALANCE } from '../../../../meta/balance';
import { ownsDye, seasonDye } from '../../../../meta/dyes';
import { seasonOf } from '../../../../meta/season';
import { newSave, type SaveData } from '../../../../meta/save';
import { trialChapter, trialCopper, trialMutator } from '../../../../meta/trial';
import { lobbyRig, words } from '../../../../testkit/lobbyRig';
import { loadRun } from '../../../../meta/runKeep';
import { endRun, findTap, rawKeys, rigShell, tap, tapWhenUp, type ShellRig } from '../../../../testkit/testShell';
import { dyeName } from '../../../panels/dyePanel';

// The season trial on the real Shell (docs/economy.md "Season trial"): the tasks panel's Trial
// page says what opens it, then (chapter 20 cleared) this season's rules and Start trial; the run
// is hard with the season's mutator and no revives, and it ends back on the Trial page, where the
// milestones it reached wait to be claimed: copper and jade, and for the clear the season's dye on
// every monk. It gives no hard-mode progress and no results screen.

const NOW = new Date(Date.UTC(2026, 11, 7, 12)).getTime();

function veteran(): Partial<SaveData> {
  const best = newSave().best.map(() => BALANCE.waves);
  return { firstRunDone: true, cleared: BALANCE.chapters, chapter: BALANCE.chapters, runs: 200, level: 30, best, stars: best.map(() => 1) };
}

/** The trial run in play ends at `wave` (the hero down, or the last wave beaten), back in the lobby. */
async function finish(rig: ShellRig, wave: number): Promise<void> {
  await rig.until(() => rig.shell.place() === 'run');
  const s = rig.shell.run!.engine.state;
  s.wave = wave;
  endRun(rig, wave >= s.config.waves ? 'won' : 'lost');
  await rig.until(() => rig.shell.place() === 'lobby' || findTap(rig.app.stage, t('run.giveUp')) !== null);
  if (rig.shell.place() === 'run') tap(findTap(rig.app.stage, t('run.giveUp'))!);
  await rig.until(() => rig.shell.place() === 'lobby');
  await rig.until(() => words(rig).includes(t('trial.title')));
}

async function openTrial(rig: ShellRig): Promise<void> {
  await tapWhenUp(rig, 'tasks.button');
  await tapWhenUp(rig, 'trial.tab');
  await rig.until(() => words(rig).includes(t('trial.title')));
}

describe('the season trial', { timeout: 60_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('says what opens it before chapter 20 is cleared', async () => {
    const rig = await lobbyRig({ ...veteran(), cleared: 5, chapter: 6 });
    await openTrial(rig);
    expect(words(rig)).toContain(t('trial.locked', { n: BALANCE.chapters }));
    expect(words(rig)).not.toContain(t('trial.start'));
    expect(rig.faults).toEqual([]);
  });

  it('plays hard with the season mutator, comes back to its page and pays what it reached', async () => {
    const rig = await lobbyRig(veteran());
    await openTrial(rig);
    const mutator = trialMutator(rig.store.load(), NOW);
    expect(words(rig)).toContain(t('trial.rules', { n: trialChapter(rig.store.load()), mutator: t(`mutator.${mutator}` as Key) }));
    const prize = seasonDye(seasonOf(NOW));
    expect(prize).toBeGreaterThanOrEqual(0);
    expect(words(rig)).toContain(dyeName(BALANCE.dyes.list[prize].id));

    await tapWhenUp(rig, 'trial.start');
    await rig.until(() => rig.shell.place() === 'run');
    expect(rig.shell.run!.engine.state.config).toMatchObject({ hard: true, mutator, revives: 0, chapter: trialChapter(rig.store.load()) });
    const before = rig.store.load();
    await finish(rig, 36);

    // two milestones wait; nothing else moved
    let save = rig.store.load();
    expect(save.trial.best).toBe(35); // waves cleared
    expect(save.runs).toBe(before.runs + 1);
    expect([save.hardBest, save.hardStars, save.grit]).toEqual([before.hardBest, before.hardStars, before.grit]);
    expect(words(rig)).toContain(t('trial.best', { n: 36 })); // the wave reached
    await tapWhenUp(rig, 'merit.claim', { n: 2 });
    await rig.tick(5);
    save = rig.store.load();
    expect(save.copper - before.copper).toBe(trialCopper(before, 0));
    expect(save.jade - before.jade).toBe(BALANCE.trial.steps[1].jade);
    expect(save.trial.claimed).toBe(0b011);

    // the clear: the last milestone, the season's dye on every monk and the season's mark
    await rig.until(() => findTap(rig.app.stage, t('trial.start')) !== null || findTap(rig.app.stage, t('common.continue')) !== null);
    if (findTap(rig.app.stage, t('common.continue'))) tap(findTap(rig.app.stage, t('common.continue'))!);
    await tapWhenUp(rig, 'trial.start');
    await finish(rig, BALANCE.waves);
    await tapWhenUp(rig, 'merit.claim', { n: 1 });
    await rig.tick(5);
    save = rig.store.load();
    expect(MONK_IDS.every((m) => ownsDye(save, m, prize))).toBe(true);
    expect(save.trial.cleared).toEqual([seasonOf(NOW)]);
    expect(rig.texts()).toContain(t('dye.got', { name: dyeName(BALANCE.dyes.list[prize].id) }));
    expect(rawKeys(rig.texts())).toEqual([]);
    expect(rig.faults).toEqual([]);
  });
});

describe('a season trial closed mid-run', { timeout: 60_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  /** No clock, no last fall, no chest ahead: what a trial run's HUD leaves out. */
  function recordShown(texts: string[]): string[] {
    const chest = t('run.nextChest', { wave: 999 }).replace('999', '');
    return texts.filter((s) =>
      /^\d+:\d\d/.test(s) || s === t('run.lastFall', { wave: 12 }) || (chest.trim() !== '' && s.includes(chest.trim()))
    );
  }

  it("resumes looking as a fresh one: none of the hard chapter's best, chests, last fall or clock", async () => {
    // every hard chapter cleared and timed, with a fall on record: a hard chapter run would show it all
    const zeros = newSave().best.map(() => 0);
    const save = veteran();
    const rig = await lobbyRig({
      ...save,
      hardStars: save.stars!.map(() => 3),
      hardBest: save.best!.map(() => BALANCE.waves),
      hardChests: zeros.map(() => 1),
      hardFell: zeros.map(() => 12),
      hardTimes: zeros.map(() => 9000),
    });
    await openTrial(rig);
    await tapWhenUp(rig, 'trial.start');
    await rig.until(() => rig.shell.place() === 'run');
    await rig.tick(3);
    const fresh = rig.texts();
    expect(fresh).toContain(t('trial.run', { n: 1 }));
    expect(recordShown(fresh)).toEqual([]);
    rig.shell.run!.engine.state.wave = 5;
    rig.platform.hide();
    await rig.tick(1);
    expect(loadRun(rig.platform.storage)?.state.wave).toBe(5);

    // the next launch offers it back as the trial, not as its hard chapter
    const next = await rigShell({ storage: rig.platform.storage as never });
    await next.shell.start();
    await next.until(() => next.texts().includes(t('run.unfinished')));
    expect(next.texts()).toContain(t('trial.title'));
    expect(next.texts()).toContain(t('trial.run', { n: 5 }));
    const track = vi.spyOn(next.net, 'track');
    await tapWhenUp(next, 'common.continue');
    await next.until(() => next.shell.place() === 'run');
    await next.tick(3);
    // told apart from its hard chapter resumed, as its run_end is
    expect(track).toHaveBeenCalledWith('run_resume', expect.objectContaining({ wave: 5, hard: true, trial: true }));
    expect(next.shell.run!.engine.state.config).toMatchObject({ hard: true, mutator: trialMutator(next.store.load(), NOW), revives: 0 });
    expect(next.texts()).toContain(t('trial.run', { n: 5 }));
    expect(recordShown(next.texts())).toEqual([]);
    expect(next.faults).toEqual([]);
  });
});

describe('the chapter card on the hard track', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it("names this season's trial once it is open", async () => {
    const save = veteran();
    const rig = await lobbyRig({ ...save, hard: true, chapter: 1, stars: save.stars!.map(() => 3) });
    const line = t('trial.card', { n: trialChapter(rig.store.load()),
      mutator: t(`mutator.${trialMutator(rig.store.load(), NOW)}` as Key) });
    await rig.until(() => words(rig).includes(line));
    expect(rig.faults).toEqual([]);
  });
});
