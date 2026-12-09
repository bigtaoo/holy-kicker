import { MONK_IDS } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { dyeIndex, dyePrice, onSale, ownsDye } from './dyes';
import { lampBlock, lampDye, lampPrice, lampsCost, lampsOpen, lampWaiting, lightLamp, nextTitleAt, titleCount, titleRank } from './lamps';
import { trainCost } from './training';
import { mergeSaves } from './saveMerge';
import { newSave, parseSave, type SaveData } from './save';

const L = BALANCE.lamps;
const NOW = Date.UTC(2026, 11, 8, 12);

function player(extra: Partial<SaveData> = {}): SaveData {
  return { ...newSave(), firstRunDone: true, cleared: L.opens, copper: 10_000_000, ...extra };
}

describe('the lamp ladder', () => {
  it('is 108 lamps, 20k plus 4k a lamp, a title every 9 and three offering dyes', () => {
    expect(L.count).toBe(108);
    expect(lampPrice(1)).toBe(20_000);
    expect(lampPrice(2)).toBe(24_000);
    expect(lampPrice(108)).toBe(20_000 + 4000 * 107);
    expect(lampsCost(0, 108)).toBe(108 * 20_000 + 4000 * (107 * 108) / 2);
    expect(lampsCost(5, 5)).toBe(0);
    expect(titleCount()).toBe(12);
    expect(L.dyes.map((d) => d.at)).toEqual([36, 72, 108]);
    for (const d of L.dyes) {
      // a dye lamp is a title lamp, so the dot that waits for a title waits for the dyes too (lampWaiting)
      expect(d.at % L.titleEvery, d.dye).toBe(0);
      const i = dyeIndex(d.dye);
      expect(i, d.dye).toBeGreaterThanOrEqual(0);
      expect(BALANCE.dyes.list[i].tier).toBe('offering');
      // never sold: no price, never on sale
      expect(dyePrice(i)).toEqual({});
      expect(onSale(i, NOW)).toBe(false);
      expect(lampDye(d.at)).toBe(i);
    }
    expect(lampDye(1)).toBe(-1);
  });

  it('ranks titles by lamps lit', () => {
    expect(titleRank(0)).toBe(0);
    expect(titleRank(8)).toBe(0);
    expect(titleRank(9)).toBe(1);
    expect(titleRank(107)).toBe(11);
    expect(titleRank(108)).toBe(12);
    expect(titleRank(500)).toBe(12);
    expect(nextTitleAt(0)).toBe(9);
    expect(nextTitleAt(9)).toBe(18);
    expect(nextTitleAt(100)).toBe(108);
    expect(nextTitleAt(108)).toBeNull();
  });

  it('opens with chapter 10 cleared and needs the copper', () => {
    expect(lampsOpen(player({ cleared: L.opens - 1 }))).toBe(false);
    expect(lampBlock(player({ cleared: L.opens - 1 }))).toBe('closed');
    expect(lightLamp(player({ cleared: L.opens - 1 }))).toBeNull();
    expect(lampBlock(player({ copper: 19_999 }))).toBe('copper');
    expect(lightLamp(player({ copper: 19_999 }))).toBeNull();
    expect(lampBlock(player({ copper: 20_000 }))).toBeNull();
    expect(lampBlock(player({ lamps: L.count }))).toBe('done');
    expect(lightLamp(player({ lamps: L.count }))).toBeNull();
  });

  it('lights one lamp: pays its price, counts it, names a new title only on the ninth', () => {
    const lit = lightLamp(player({ copper: 20_000 }))!;
    expect(lit.lamp).toBe(1);
    expect(lit.save.lamps).toBe(1);
    expect(lit.save.copper).toBe(0);
    expect(lit.title).toBe(0);
    expect(lit.dye).toBe(-1);
    const ninth = lightLamp(player({ lamps: 8 }))!;
    expect(ninth.title).toBe(1);
    expect(ninth.save.copper).toBe(10_000_000 - lampPrice(9));
  });

  it('gives every monk the offering dye on lamps 36, 72 and 108, and none without a dye shop', () => {
    const lit = lightLamp(player({ lamps: 35 }), true)!;
    const butter = dyeIndex('butter');
    expect(lit.dye).toBe(butter);
    expect(lit.title).toBe(4);
    for (const m of MONK_IDS) expect(ownsDye(lit.save, m, butter), m).toBe(true);
    const corgi = lightLamp(player({ lamps: 35 }), false)!;
    expect(corgi.dye).toBe(-1);
    for (const m of MONK_IDS) expect(ownsDye(corgi.save, m, butter), m).toBe(false);
    const last = lightLamp(player({ lamps: 107 }), true)!;
    expect(last.dye).toBe(dyeIndex('radiance'));
    expect(last.title).toBe(12);
    expect(lampBlock(last.save)).toBe('done');
  });

  it('waits on the player only when the copper reaches the next title, not for every affordable lamp', () => {
    // lamp 1 alone is affordable, but the first title is lamp 9
    expect(lampBlock(player({ copper: lampPrice(1) }))).toBeNull();
    expect(lampWaiting(player({ copper: lampPrice(1) }))).toBe(false);
    expect(lampWaiting(player({ copper: lampsCost(0, 9) - 1 }))).toBe(false);
    expect(lampWaiting(player({ copper: lampsCost(0, 9) }))).toBe(true);
    // halfway up a step the rest of the step is what counts
    expect(lampWaiting(player({ lamps: 13, copper: lampsCost(13, 18) }))).toBe(true);
    expect(lampWaiting(player({ lamps: 13, copper: lampsCost(13, 18) - 1 }))).toBe(false);
    // lit up to the title, the dot goes until the next step's copper is there
    let s = player({ copper: lampsCost(0, 9) + lampPrice(10) });
    for (let k = 1; k <= 9; k++) s = lightLamp(s)!.save;
    expect(lampBlock(s)).toBeNull();
    expect(lampWaiting(s)).toBe(false);
    expect(lampWaiting(player({ cleared: L.opens - 1 }))).toBe(false);
    expect(lampWaiting(player({ lamps: L.count }))).toBe(false);
  });

  it('lights all 108 for the ladder price, no more', () => {
    let s = player({ copper: lampsCost(0, L.count) });
    let titles = 0;
    for (let k = 1; k <= L.count; k++) {
      const lit = lightLamp(s, true)!;
      expect(lit, `lamp ${k}`).not.toBeNull();
      if (lit.title) titles++;
      s = lit.save;
    }
    expect(s.copper).toBe(0);
    expect(titles).toBe(12);
    for (const d of L.dyes) expect(ownsDye(s, 'kicker', dyeIndex(d.dye))).toBe(true);
  });
});

describe('lamps in the save', () => {
  it('starts at none, reads an old save without lamps as none and clamps nonsense', () => {
    expect(newSave().lamps).toBe(0);
    const { lamps: _gone, ...old } = player({ lamps: 12 });
    expect(parseSave(JSON.stringify(old)).lamps).toBe(0);
    expect(parseSave(JSON.stringify(player({ lamps: 12 }))).lamps).toBe(12);
    expect(parseSave(JSON.stringify({ ...player(), lamps: 9999 })).lamps).toBe(L.count);
    expect(parseSave(JSON.stringify({ ...player(), lamps: -3 })).lamps).toBe(0);
    expect(parseSave(JSON.stringify({ ...player(), lamps: 'x' })).lamps).toBe(0);
  });

  it('keeps the most lamps of two devices, and the leading wallet pays for the ones it lacks', () => {
    // the phone played more, so the merged wallet is its own; the browser lit 18 lamps more with its copper
    const phone = player({ runs: 40, lamps: 12, copper: 2_000_000 });
    const browser = player({ runs: 10, lamps: 30, copper: 5_000 });
    for (const m of [mergeSaves(phone, browser, NOW), mergeSaves(browser, phone, NOW)]) {
      expect(m.lamps).toBe(30);
      expect(m.copper).toBe(2_000_000 - lampsCost(12, 30));
    }
    // the leader lit the most: nothing to charge
    const ahead = player({ runs: 40, lamps: 30, copper: 7_000 });
    expect(mergeSaves(ahead, player({ runs: 10, lamps: 12 }), NOW)).toMatchObject({ lamps: 30, copper: 7_000 });
    // more than the wallet holds: the lamps stay lit, the copper goes to 0, never below
    const poor = player({ runs: 40, lamps: 12, copper: 100_000 });
    expect(mergeSaves(poor, browser, NOW)).toMatchObject({ lamps: 30, copper: 0 });
    // the training nodes the other device bought are paid the same way, together with the lamps
    const trained = player({ runs: 10, lamps: 30, trained: 20 });
    const lead = player({ runs: 40, lamps: 12, trained: 15, copper: 2_000_000 });
    expect(mergeSaves(lead, trained, NOW)).toMatchObject({ lamps: 30, trained: 20,
      copper: 2_000_000 - lampsCost(12, 30) - trainCost(15, 20) });
    expect(trainCost(15, 20)).toBeGreaterThan(0);
    expect(trainCost(20, 20)).toBe(0);
  });
});
