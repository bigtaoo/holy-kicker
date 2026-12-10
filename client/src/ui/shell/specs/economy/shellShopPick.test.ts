import { describe, expect, it } from 'vitest';
import { t } from '../../../../i18n';
import { BALANCE } from '../../../../meta/balance';
import { emptyInventory, ITEM_IDS, TIERS, type ItemId } from '../../../../meta/gear';
import { newSave } from '../../../../meta/save';
import { findTap } from '../../../../testkit/testShell';
import { buttonNear, lobbyRig, openTab, tapAt, words } from '../../../../testkit/lobbyRig';
import type { ShellRig } from '../../../../testkit/testShell';
import { itemName } from '../../../gear/gearText';
import { pickColumns } from '../../../economy/chestPick';

const JADE = BALANCE.shop.jadeChest.jade;

/** A save past the last chapter: the jade chest lets the player pick its item. */
function pastTheEnd(jade: number) {
  const best = newSave().best.map(() => BALANCE.waves);
  return { cleared: BALANCE.chapters, chapter: BALANCE.chapters, best, jade, copper: 0 };
}

function jadeCard(rig: ShellRig) {
  return buttonNear(rig, t('shop.price', { jade: JADE }), t('shop.jade'));
}

function copies(rig: ShellRig, item: ItemId): number {
  return rig.store.load().gear[item].reduce((sum, n) => sum + n, 0);
}

describe('the targeted jade chest, tapped through', { timeout: 30_000 }, () => {
  it('asks which gear past chapter 20, and every piece in the chest is that one', async () => {
    const rig = await lobbyRig(pastTheEnd(JADE + 10));
    await openTab(rig, 'shop');
    expect(words(rig)).toContain(t('shop.pickInfo', { n: BALANCE.shop.jadeChest.drops }));
    tapAt(rig.app.stage, jadeCard(rig));
    await rig.until(() => rig.texts().includes(t('shop.pickTitle')));
    // nothing is paid until a gear is picked
    expect(rig.store.load().jade).toBe(JADE + 10);
    const before = copies(rig, 'sash');
    const tile = findTap(rig.app.stage, itemName('sash'));
    expect(tile).toBeTruthy();
    tapAt(rig.app.stage, tile!);
    await rig.until(() => rig.texts().includes(t('haul.ok')));
    const save = rig.store.load();
    expect(save.jade).toBe(10);
    expect(copies(rig, 'sash')).toBe(before + BALANCE.shop.jadeChest.drops);
    expect(rig.faults).toEqual([]);
  });

  it('backs out of the picker without paying', async () => {
    const rig = await lobbyRig(pastTheEnd(JADE));
    await openTab(rig, 'shop');
    tapAt(rig.app.stage, jadeCard(rig));
    await rig.until(() => rig.texts().includes(t('shop.pickTitle')));
    tapAt(rig.app.stage, buttonNear(rig, t('common.back'), t('shop.pickTitle')));
    await rig.until(() => !rig.texts().includes(t('shop.pickTitle')));
    expect(rig.store.load().jade).toBe(JADE);
    expect(rig.faults).toEqual([]);
  });

  it('sells no chest once every gear is at the top tier', async () => {
    const gear = emptyInventory();
    for (const id of ITEM_IDS) gear[id][TIERS - 1] = 1;
    const rig = await lobbyRig({ ...pastTheEnd(JADE * 2), gear, copper: 10_000_000 });
    await openTab(rig, 'shop');
    expect(words(rig)).toContain(t('shop.full'));
    tapAt(rig.app.stage, jadeCard(rig));
    await rig.tick(2);
    expect(rig.texts()).not.toContain(t('shop.pickTitle'));
    expect(rig.store.load().jade).toBe(JADE * 2);
    expect(rig.store.load().copper).toBe(10_000_000);
    expect(rig.faults).toEqual([]);
  });
});

describe('pickColumns', () => {
  it('lays three across in portrait, five in landscape, never more than there are', () => {
    expect(pickColumns(false, 13)).toBe(3);
    expect(pickColumns(true, 13)).toBe(5);
    expect(pickColumns(true, 2)).toBe(2);
    expect(pickColumns(false, 0)).toBe(1);
  });
});
