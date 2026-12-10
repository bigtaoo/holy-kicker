import { describe, expect, it, vi } from 'vitest';
import { t } from '../../../../i18n';
import { BALANCE } from '../../../../meta/balance';
import { lobbyRig, openTab, press } from '../../../../testkit/lobbyRig';
import { clearedChapterOne, endRun, pastTitle, rawKeys, rigShell, tapNamed, tapWhenUp } from '../../../../testkit/testShell';

// Techniques on the real Shell (docs/mastery.md "Part 1"): the first run's results offer the two
// spells it raised highest and the next run starts with the pick; the lobby's badge and the
// Codex's "Start with it" change it for later runs.

describe('techniques', { timeout: 30000 }, () => {
  it("offers the first run's two highest spells and starts the next run with the pick", async () => {
    const rig = await rigShell();
    await rig.shell.start();
    await pastTitle(rig);
    const p = rig.shell.run!.engine.state.players[0];
    expect(rig.shell.run!.engine.state.config.technique).toBeUndefined();
    p.spells = [{ id: 'bomb', level: 3, cd: 0, evolved: false }, { id: 'knives', level: 2, cd: 0, evolved: false }];
    endRun(rig, 'won');
    await rig.until(() => rig.shell.place() === 'results');
    await rig.tick(30);
    expect(rig.texts()).toContain(t('technique.choose'));
    expect(rig.texts()).toContain(t('spell.knives.name'));
    // the spell raised highest is taken until the player picks the other
    expect(rig.store.load()).toMatchObject({ lesson: 'bomb', technique: 'bomb' });
    await tapWhenUp(rig, 'spell.knives.name');
    await rig.tick(2);
    expect(rig.store.load()).toMatchObject({ lesson: 'knives', technique: 'knives' });
    expect(rawKeys(rig.texts())).toEqual([]);

    const track = vi.spyOn(rig.net, 'track');
    await tapWhenUp(rig, 'results.introGo', { n: 1 });
    await rig.until(() => rig.shell.place() === 'run');
    const run = rig.shell.run!.engine.state;
    expect(run.config.technique).toBe('knives');
    expect(track.mock.calls.find(([name]) => name === 'run_start')?.[1]).toMatchObject({ technique: 'knives' });
    expect(run.players[0].spells.map((s) => s.id)).toEqual(['knives']);
    expect(rig.faults).toEqual([]);
  });

  it('shows no badge before a technique is open', async () => {
    const rig = await lobbyRig(clearedChapterOne());
    await rig.until(() => rig.texts().includes(t('tab.codex')));
    expect(rig.texts()).not.toContain(t('technique.label'));
  });

  it("picks one from the lobby's badge, and PLAY starts with it", async () => {
    const rig = await lobbyRig({ ...clearedChapterOne(), codex: ['palm', 'bomb'] });
    await tapNamed(rig, 'technique');
    await rig.until(() => rig.texts().includes(t('technique.line')));
    expect(rig.texts()).toEqual(expect.arrayContaining([t('spell.palm.name'), t('spell.bomb.name'), t('technique.none')]));
    await tapWhenUp(rig, 'spell.bomb.name');
    await rig.until(() => !rig.texts().includes(t('technique.line')));
    expect(rig.store.load().technique).toBe('bomb');

    await tapNamed(rig, 'play');
    await rig.until(() => rig.shell.place() === 'run');
    expect(rig.shell.run!.engine.state.config.technique).toBe('bomb');
    expect(rig.faults).toEqual([]);
  });

  it("takes one from a Codex entry's detail", async () => {
    const rig = await lobbyRig({ ...clearedChapterOne(), cleared: BALANCE.unlocks.codexChapter, chapter: BALANCE.unlocks.codexChapter + 1,
      codex: ['palm', 'staff'] });
    await openTab(rig, 'codex');
    await tapWhenUp(rig, 'evolve.palm.name');
    await rig.tick(2);
    await press(rig, 'technique.startWith');
    expect(rig.store.load().technique).toBe('palm');
    expect(rig.texts()).toContain(t('technique.starting'));
    // a relic's awakening is no technique
    await tapWhenUp(rig, 'evolve.staff.name');
    await rig.tick(2);
    expect(rig.texts()).not.toContain(t('technique.startWith'));
    expect(rig.texts()).not.toContain(t('technique.starting'));
    expect(rig.faults).toEqual([]);
  });
});
