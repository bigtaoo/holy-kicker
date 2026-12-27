import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MONK_IDS } from '@hk/engine';
import { formatAmount, t } from '../../../../i18n';
import { BALANCE } from '../../../../meta/balance';
import { ownsDye } from '../../../../meta/dyes';
import { lampPrice } from '../../../../meta/lamps';
import { newSave, type SaveData } from '../../../../meta/save';
import { lobbyRig, words } from '../../../../testkit/lobbyRig';
import { findTap, rawKeys, tap, tapWhenUp, type ShellRig } from '../../../../testkit/testShell';
import { dyeName } from '../../../panels/dyePanel';
import { lampTitle } from '../../../economy/economyBits';

// The offering lamps on the real Shell (docs/economy.md "Offering lamps"): the tasks panel's Lamps
// page opens after chapter 10; each tap lights the next lamp for its copper, a title every 9 lamps
// is toasted, and lamps 36, 72 and 108 put a never-sold dye on every monk.

const NOW = new Date(Date.UTC(2026, 11, 7, 12)).getTime();
const L = BALANCE.lamps;

function late(cleared: number, patch: Partial<SaveData> = {}): Partial<SaveData> {
  const best = newSave().best.map((b, i) => (i < cleared ? BALANCE.waves : b));
  return { firstRunDone: true, cleared, chapter: Math.min(cleared + 1, BALANCE.chapters), runs: 120, level: 30, best,
    stars: best.map((b) => (b ? 1 : 0)), ...patch };
}

async function openTasks(rig: ShellRig): Promise<void> {
  await tapWhenUp(rig, 'tasks.button');
  await rig.until(() => findTap(rig.app.stage, t('tasks.tabDay')) !== null);
}

const lightLabel = (n: number) => t('lamps.light', { n, copper: formatAmount(lampPrice(n)) });

describe('the offering lamps', { timeout: 60_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('stay hidden before chapter 10 is cleared', async () => {
    const rig = await lobbyRig(late(L.opens - 1, { copper: 500_000 }));
    await openTasks(rig);
    expect(findTap(rig.app.stage, t('lamps.tab'))).toBeNull();
    expect(rig.faults).toEqual([]);
  });

  it('light for their copper, toast a new title and give the offering dye on every monk', async () => {
    const at = L.dyes[0].at;
    const rig = await lobbyRig(late(L.opens, { lamps: at - 1, copper: lampPrice(at) + 10 }));
    await openTasks(rig);
    await tapWhenUp(rig, 'lamps.tab');
    await rig.until(() => words(rig).includes(t('lamps.lit', { n: at - 1, total: L.count })));
    const before = rig.store.load();

    await rig.until(() => findTap(rig.app.stage, lightLabel(at)) !== null);
    tap(findTap(rig.app.stage, lightLabel(at))!);
    await rig.until(() => rig.store.load().lamps === at);
    await rig.tick(3);
    const save = rig.store.load();
    expect(save.copper).toBe(before.copper - lampPrice(at));
    const dye = BALANCE.dyes.list.findIndex((d) => d.id === L.dyes[0].dye);
    expect(MONK_IDS.every((m) => ownsDye(save, m, dye))).toBe(true);
    expect(words(rig)).toContain(t('lamps.lit', { n: at, total: L.count }));
    expect(words(rig)).toContain(t('lamps.newTitle', { title: lampTitle(at / L.titleEvery) }));
    expect(words(rig)).toContain(t('dye.got', { name: dyeName(L.dyes[0].dye) }));

    // the next lamp costs more than the 10 copper left: the tap only says so
    await rig.until(() => findTap(rig.app.stage, lightLabel(at + 1)) !== null);
    tap(findTap(rig.app.stage, lightLabel(at + 1))!);
    await rig.tick(3);
    expect(rig.store.load().lamps).toBe(at);
    expect(words(rig)).toContain(t('gear.noCopper'));
    expect(rawKeys(rig.texts())).toEqual([]);
    expect(rig.faults).toEqual([]);
  });
});
