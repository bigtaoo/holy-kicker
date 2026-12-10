import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatAmount, t } from '../../../../i18n';
import { BALANCE } from '../../../../meta/balance';
import { dyeIndex, dyePrice, ownsDye } from '../../../../meta/dyes';
import { buttonNear, lobbyRig, openMonks, reload, tapAt, words } from '../../../../testkit/lobbyRig';
import { findTap, type ShellRig } from '../../../../testkit/testShell';
import { dyeName } from '../../../panels/dyePanel';

const kicker = () => t('monk.kicker.name');
const copperPrice = (id: string) => t('shop.copperPrice', { copper: formatAmount(dyePrice(dyeIndex(id)).copper!) });

async function tapOn(rig: ShellRig, label: string): Promise<void> {
  const c = findTap(rig.app.stage, label);
  if (!c) throw new Error(`nothing to tap reads "${label}": ${JSON.stringify(rig.texts())}`);
  tapAt(rig.app.stage, c);
  await rig.tick(2);
}

/** Opens the kicker's dye shop from his row in the monk panel. */
async function openDyes(rig: ShellRig): Promise<void> {
  await openMonks(rig);
  tapAt(rig.app.stage, buttonNear(rig, t('dye.button'), kicker()));
  await rig.tick(2);
}

describe('the dye shop, tapped through', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 7, 12));
  });
  afterEach(() => vi.useRealTimers());

  it('stays shut until its chapter is cleared, saying which', async () => {
    const rig = await lobbyRig({ copper: 1e6 });
    await openDyes(rig);
    expect(words(rig)).toContain(t('dye.opens', { n: BALANCE.dyes.opens }));
    expect(words(rig)).not.toContain(t('dye.title'));
    expect(rig.faults).toEqual([]);
  });

  it('tries a dye on, buys it with copper, wears it and keeps it after a reload', async () => {
    const copper = 150_000;
    const rig = await lobbyRig({ copper, cleared: BALANCE.dyes.opens, chapter: BALANCE.dyes.opens + 1 });
    await openDyes(rig);
    expect(words(rig)).toContain(t('dye.title'));
    expect(words(rig)).toContain(t('dye.worn')); // his own colours, worn
    await tapOn(rig, 'dye:ochre');
    expect(words(rig)).toContain(dyeName('ochre'));
    await tapOn(rig, copperPrice('ochre'));
    const save = rig.store.load();
    const d = dyeIndex('ochre');
    expect(save.copper).toBe(copper - BALANCE.dyes.prices.cloth.copper!);
    expect(ownsDye(save, 'kicker', d)).toBe(true);
    expect(save.dyes.worn[0]).toBe(d + 1);
    expect(words(rig)).toContain(t('dye.worn'));
    // back to his own colours, then the dye again: wearing costs nothing
    await tapOn(rig, 'dye:own');
    await tapOn(rig, t('dye.wear'));
    expect(rig.store.load().dyes.worn[0]).toBe(0);
    await tapOn(rig, 'dye:ochre');
    await tapOn(rig, t('dye.wear'));
    expect(rig.store.load().dyes.worn[0]).toBe(d + 1);
    expect(rig.store.load().copper).toBe(copper - BALANCE.dyes.prices.cloth.copper!);
    await tapOn(rig, t('common.back'));
    expect(words(rig)).toContain(t('monk.title'));
    const again = await reload(rig);
    expect(again.store.load().dyes.worn[0]).toBe(d + 1);
    expect([...rig.faults, ...again.faults]).toEqual([]);
  });

  it('refuses a dye the wallet does not cover', async () => {
    const rig = await lobbyRig({ copper: 10, jade: 10, cleared: BALANCE.dyes.opens, chapter: BALANCE.dyes.opens + 1 });
    await openDyes(rig);
    await tapOn(rig, 'dye:ochre');
    await tapOn(rig, copperPrice('ochre'));
    expect(words(rig)).toContain(t('gear.noCopper'));
    await tapOn(rig, 'dye:crimson');
    await tapOn(rig, t('shop.price', { jade: BALANCE.dyes.prices.mineral.jade! }));
    expect(words(rig)).toContain(t('shop.noJade'));
    const save = rig.store.load();
    expect([save.copper, save.jade]).toEqual([10, 10]);
    expect(save.dyes.owned[0]).toEqual([]);
    expect(rig.faults).toEqual([]);
  });

  it('tries dyes on without saving anything', async () => {
    const rig = await lobbyRig({ copper: 10, cleared: BALANCE.dyes.opens, chapter: BALANCE.dyes.opens + 1 });
    await openDyes(rig);
    const saves = vi.spyOn(rig.store, 'save');
    await tapOn(rig, 'dye:ochre');
    await tapOn(rig, 'dye:crimson');
    await tapOn(rig, 'dye:own');
    expect(words(rig)).toContain(t('dye.worn'));
    expect(saves).not.toHaveBeenCalled();
    expect(rig.faults).toEqual([]);
  });

  it('says nothing of the wallet, nor of the trial, for a dye gone off sale', async () => {
    // season 2's gold dye, on sale from its first day; the clock then turns back a season with its price still up
    vi.setSystemTime(new Date(2026, 11, 22, 12));
    const rig = await lobbyRig({ jade: 0, cleared: BALANCE.dyes.opens, chapter: BALANCE.dyes.opens + 1 });
    await openDyes(rig);
    await tapOn(rig, 'dye:bronze');
    expect(words(rig)).toContain(t('dye.newSeason'));
    vi.setSystemTime(new Date(2026, 11, 10, 12));
    await tapOn(rig, t('shop.price', { jade: BALANCE.dyes.prices.gold.jade! }));
    expect(words(rig)).not.toContain(t('shop.noJade'));
    expect(words(rig)).not.toContain(t('dye.prize'));
    expect(words(rig)).toContain(dyeName('bronze'));
    expect(rig.store.load().dyes.owned[0]).toEqual([]);
    expect(rig.faults).toEqual([]);
  });

  it('labels only the season trial prize as such', async () => {
    const rig = await lobbyRig({ jade: 0, cleared: BALANCE.dyes.opens, chapter: BALANCE.dyes.opens + 1 });
    await openDyes(rig);
    await tapOn(rig, 'dye:coral'); // season 1's trial prize, not on sale
    // said once, under its name: no second line where a price would stand
    expect(words(rig).filter((w) => w === t('dye.prize'))).toHaveLength(1);
    expect(rig.faults).toEqual([]);
  });
});
