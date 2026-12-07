import { describe, expect, it } from 'vitest';
import { t } from '../../i18n';
import { FOE_IDS } from '../../meta/foes';
import { BALANCE } from '../../meta/balance';
import { lobbyRig, openTab } from '../../testkit/lobbyRig';
import { findTap, tap } from '../../testkit/testShell';
import { foeName, foePages, foesWidth } from './foesTab';
import { codexWidth } from './codexTab';

// The Codex's Enemies view (docs/design.md "Monster codex"): only the enemies met, a page per
// map, a tap shows the line and the map; the real lobby, its title-row switch between the views.

describe('foePages', () => {
  it('has a page for each map an enemy was met on, in order', () => {
    expect(foePages([])).toEqual([]);
    expect(foePages(['witch', 'chaser', 'clam', 'leech'])).toEqual([1, 2, 3]);
  });

  it('is as wide as the Evolutions view in both lobbies', () => {
    expect(foesWidth(false)).toBe(codexWidth(false));
    expect(Math.abs(foesWidth(true) - codexWidth(true))).toBeLessThan(4);
  });
});

/** A save with the Codex tab open. */
const open = { cleared: BALANCE.unlocks.codexChapter, chapter: BALANCE.unlocks.codexChapter + 1 };

describe('the Enemies view', { timeout: 30_000 }, () => {
  it('shows only the enemies met, page by page, and a picked one in detail', async () => {
    const rig = await lobbyRig({ foes: ['chaser', 'jar', 'abbot', 'clam'], ...open });
    await openTab(rig, 'codex');
    await rig.until(() => findTap(rig.app.stage, 'codex:enemies') !== null);
    tap(findTap(rig.app.stage, 'codex:enemies')!);
    await rig.tick(2);
    const texts = () => rig.texts();
    expect(texts()).toContain(t('foes.title', { n: 4, total: FOE_IDS.length }));
    expect(texts()).toContain(foeName('chaser'));
    expect(texts()).toContain(foeName('abbot'));
    expect(texts()).not.toContain(foeName('runner')); // not met
    expect(texts()).not.toContain(foeName('clam')); // the next page's
    expect(texts()).toContain(t('foes.pick'));

    tap(findTap(rig.app.stage, 'foe:abbot')!);
    await rig.tick(2);
    expect(texts()).toContain(`${foeName('abbot')}  ·  ${t('foes.boss')}`);
    expect(texts()).toContain(t('foe.abbot.line'));
    expect(texts()).toContain(t('foes.map', { map: t('chapter.1') }));

    tap(findTap(rig.app.stage, 'foes:next')!);
    await rig.tick(2);
    expect(texts()).toContain(foeName('clam'));
    expect(texts()).not.toContain(foeName('chaser'));
    // two pages: › comes round to the first
    tap(findTap(rig.app.stage, 'foes:next')!);
    await rig.tick(2);
    expect(texts()).toContain(foeName('chaser'));

    tap(findTap(rig.app.stage, 'codex:evolutions')!);
    await rig.tick(2);
    expect(texts()).not.toContain(foeName('chaser'));
    expect(rig.faults).toEqual([]);
  });

  it('says so when no enemy has been met yet', async () => {
    const rig = await lobbyRig({ foes: [], ...open });
    await openTab(rig, 'codex');
    await rig.until(() => findTap(rig.app.stage, 'codex:enemies') !== null);
    tap(findTap(rig.app.stage, 'codex:enemies')!);
    await rig.tick(2);
    expect(rig.texts()).toContain(t('foes.unseen'));
    expect(rig.faults).toEqual([]);
  });
});
