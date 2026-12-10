import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { canMerge, droppable, emptyInventory, ITEM_IDS, mergeAll, rollItems, TIERS, type Inventory, type ItemId } from './gear';
import { unlockedRelics } from './progress';
import { newSave, type SaveData } from './save';
import { chestBlock, gearFull, jadeTargeted, openChest, targetItems } from './shop';

// The end of gear (docs/economy.md "Economy"): maxed items merge no further, the jade chest is
// targeted from the chapter 20 clear, and the copper and jade chests close once gear is full.

const NOON = new Date(2026, 9, 4, 12).getTime();
const TOP = TIERS - 1;
const rand = () => 0.5;

function cleared(n: number, extra: Partial<SaveData> = {}): SaveData {
  return { ...newSave(), firstRunDone: true, cleared: n, ...extra };
}

/** Every item listed owned once at the top tier, the rest as in `inv`. */
function maxed(items: readonly ItemId[], inv: Inventory = emptyInventory()): Inventory {
  const out = { ...inv };
  for (const id of items) {
    out[id] = new Array<number>(TIERS).fill(0);
    out[id][TOP] = 1;
  }
  return out;
}

describe('gear at the top', () => {
  it('merges no copies of an item already owned at the top tier', () => {
    const gear = maxed(['robe']);
    gear.robe[3] = BALANCE.gear.mergeCount * 2;
    gear.sash[3] = BALANCE.gear.mergeCount;
    const s = cleared(20, { gear, copper: 1e9 });
    expect(canMerge(s, 'robe', 3)).toBe(false);
    expect(canMerge(s, 'sash', 3)).toBe(true);
    const { save, done } = mergeAll(s);
    expect(done.every((d) => d.item === 'sash')).toBe(true);
    expect(save.gear.robe[3]).toBe(BALANCE.gear.mergeCount * 2);
  });

  it('rolls every drop as the one item asked for', () => {
    const drops = rollItems(20, 12, [], Math.random, 'sandals');
    expect(drops).toHaveLength(12);
    expect(drops.every((d) => d.item === 'sandals')).toBe(true);
  });
});

describe('targeted jade chest', () => {
  it('is targeted only from the chapter 20 clear', () => {
    expect(jadeTargeted(cleared(BALANCE.chapters - 1))).toBe(false);
    expect(jadeTargeted(cleared(BALANCE.chapters))).toBe(true);
  });

  it('fills a picked item with every drop, and ignores the pick before chapter 20', () => {
    const price = BALANCE.shop.jadeChest.jade;
    const s = cleared(BALANCE.chapters, { jade: price });
    const opened = openChest(s, NOON, 'jade', Math.random, 'bracers')!;
    expect(opened.haul.drops).toHaveLength(BALANCE.shop.jadeChest.drops);
    expect(opened.haul.drops.every((d) => d.item === 'bracers')).toBe(true);
    expect(opened.save.jade).toBe(0);
    const early = openChest(cleared(5, { jade: price }), NOON, 'jade', () => 0.99, 'bracers')!;
    expect(early.haul.drops.some((d) => d.item !== 'bracers')).toBe(true);
  });

  it('refuses a pick that is already maxed', () => {
    const price = BALANCE.shop.jadeChest.jade;
    const s = cleared(BALANCE.chapters, { jade: price, gear: maxed(['robe']) });
    expect(targetItems(s)).not.toContain('robe');
    expect(openChest(s, NOON, 'jade', rand, 'robe')).toBeNull();
    expect(openChest(s, NOON, 'jade', rand, 'pendant')).not.toBeNull();
  });

  it('stays shut without a pick from the chapter 20 clear, never a random item', () => {
    const price = BALANCE.shop.jadeChest.jade;
    const s = cleared(BALANCE.chapters, { jade: price });
    expect(openChest(s, NOON, 'jade', rand)).toBeNull();
    expect(openChest(cleared(5, { jade: price }), NOON, 'jade', rand)).not.toBeNull();
  });
});

describe('full gear', () => {
  it('closes the copper and jade chests once every droppable item is at the top tier', () => {
    const s0 = cleared(BALANCE.chapters, { jade: 10_000, copper: 1e9 });
    const items = targetItems(s0);
    expect(items).toEqual(droppable(unlockedRelics(s0)));
    expect(targetItems(cleared(1))).toEqual(droppable(unlockedRelics(cleared(1))));
    expect(targetItems(cleared(1)).length).toBeLessThan(ITEM_IDS.length);
    const almost = { ...s0, gear: maxed(items.slice(1)) };
    expect(gearFull(almost)).toBe(false);
    expect(targetItems(almost)).toEqual([items[0]]);
    const full = { ...s0, gear: maxed(items) };
    expect(gearFull(full)).toBe(true);
    expect(chestBlock(full, NOON, 'jade')).toBe('full');
    expect(chestBlock(full, NOON, 'copper')).toBe('full');
    expect(openChest(full, NOON, 'jade', rand)).toBeNull();
    expect(chestBlock(full, NOON, 'free')).toBeNull();
    expect(chestBlock(full, NOON, 'ad')).toBeNull();
  });
});
