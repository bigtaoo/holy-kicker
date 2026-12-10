import { DYE_COPPER_FROM } from '@hk/protocol';
import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { buyDye, dyeAffordable, dyeBlock, dyeIndex, dyePrice, dyeShopOpen, grantDye, mergeDyes, newDyes, onSale, ownsDye, parseDyes,
  seasonDye, shopDyes, wearDye, wornDye } from './dyes';
import { newSave, parseSave, type SaveData } from './save';

const D = BALANCE.dyes;
const DAY = 24 * 3600 * 1000;
const EPOCH = Date.UTC(2026, 9, 26);
/** Noon on a day of season `s`. */
const inSeason = (s: number) => EPOCH + s * BALANCE.merit.days * DAY + DAY / 2;
const NOW = inSeason(1);

const OCHRE = dyeIndex('ochre');
const CINNABAR = dyeIndex('cinnabar');
const GOLD = dyeIndex('gold');

function player(extra: Partial<SaveData> = {}): SaveData {
  return { ...newSave(), firstRunDone: true, cleared: D.opens, copper: 500_000, jade: 5000, ...extra };
}

describe('the dye list', () => {
  it('has unique ids, a price for every tier, and season dyes the trials give', () => {
    expect(new Set(D.list.map((e) => e.id)).size).toBe(D.list.length);
    for (const e of D.list) expect(dyePrice(D.list.indexOf(e)), e.id).toBeTruthy();
    expect(dyePrice(OCHRE)).toEqual({ copper: 100_000 });
    expect(dyePrice(CINNABAR)).toEqual({ jade: 400 });
    expect(dyePrice(GOLD)).toEqual({ jade: 1200 });
    expect(seasonDye(1)).toBe(dyeIndex('coral'));
    expect(seasonDye(0)).toBe(-1);
    // one new gold dye a season from season 2 on
    for (const s of [2, 3, 4]) expect(D.list.filter((e) => e.tier === 'gold' && e.season === s).length, `season ${s}`).toBe(1);
  });

  it('never sells an event dye: only its event gives it', () => {
    const lantern = dyeIndex('lantern');
    expect(D.list[lantern].tier).toBe('event');
    expect(dyePrice(lantern)).toEqual({});
    for (const s of [0, 4, 40]) expect(onSale(lantern, inSeason(s))).toBe(false);
    expect(dyeBlock(player(), NOW, 'kicker', lantern)).toBe('closed');
    expect(buyDye(player(), NOW, 'kicker', lantern)).toBeNull();
    expect(shopDyes(player(), NOW, 'kicker')).not.toContain(lantern);
    expect(shopDyes(grantDye(player(), 'kicker', lantern), NOW, 'kicker')).toContain(lantern);
  });

  it('puts a gold dye on sale in its season and a season dye a year after its trial', () => {
    const bronze = dyeIndex('bronze');
    const coral = dyeIndex('coral');
    expect(onSale(OCHRE, inSeason(0))).toBe(true);
    expect(onSale(bronze, inSeason(1))).toBe(false);
    expect(onSale(bronze, inSeason(2))).toBe(true);
    expect(onSale(coral, inSeason(1 + D.returnAfter - 1))).toBe(false);
    expect(onSale(coral, inSeason(1 + D.returnAfter))).toBe(true);
  });
});

describe('the dye shop', () => {
  it(`opens with the chapter ${D.opens} clear`, () => {
    expect(dyeShopOpen(player({ cleared: D.opens - 1 }))).toBe(false);
    expect(dyeBlock(player({ cleared: D.opens - 1 }), NOW, 'kicker', OCHRE)).toBe('closed');
    expect(dyeShopOpen(player())).toBe(true);
    expect(dyeBlock(player(), NOW, 'kicker', OCHRE)).toBeNull();
  });

  it('sells only to a monk the player owns, and only what is on sale', () => {
    expect(dyeBlock(player({ monks: 0b1 }), NOW, 'fat', OCHRE)).toBe('closed');
    expect(dyeBlock(player(), NOW, 'kicker', dyeIndex('coral'))).toBe('closed');
  });

  it('asks for the price in its own coin', () => {
    expect(dyeBlock(player({ copper: 99_999 }), NOW, 'kicker', OCHRE)).toBe('copper');
    expect(dyeBlock(player({ copper: 0 }), NOW, 'kicker', CINNABAR)).toBeNull();
    expect(dyeBlock(player({ jade: 399 }), NOW, 'kicker', CINNABAR)).toBe('jade');
  });

  it('pays, gives the monk the dye and puts it on; the same dye again is owned', () => {
    const s = buyDye(player(), NOW, 'kicker', CINNABAR)!;
    expect(s.jade).toBe(5000 - 400);
    expect(s.copper).toBe(500_000);
    expect(ownsDye(s, 'kicker', CINNABAR)).toBe(true);
    expect(ownsDye(s, 'fat', CINNABAR)).toBe(false);
    expect(wornDye(s, 'kicker')?.id).toBe('cinnabar');
    expect(wornDye(s, 'fat')).toBeNull();
    expect(s.dyes.at).toBe(NOW);
    expect(dyeBlock(s, NOW, 'kicker', CINNABAR)).toBe('owned');
    expect(buyDye(s, NOW, 'kicker', CINNABAR)).toBeNull();
  });

  it('lists what is on sale and a season dye already won before it returns', () => {
    const won = grantDye(player(), 'kicker', dyeIndex('coral'));
    expect(shopDyes(player(), NOW, 'kicker')).not.toContain(dyeIndex('coral'));
    expect(shopDyes(won, NOW, 'kicker')).toContain(dyeIndex('coral'));
    expect(shopDyes(player(), NOW, 'kicker')).not.toContain(dyeIndex('bronze'));
  });

  it('marks the lobby when a dye is affordable', () => {
    expect(dyeAffordable(player({ cleared: D.opens - 1 }), NOW)).toBe(false);
    expect(dyeAffordable(player(), NOW)).toBe(true);
    expect(dyeAffordable(player({ copper: 0, jade: 0 }), NOW)).toBe(false);
  });
});

describe('wearing a dye', () => {
  it('puts on only an owned dye, and back to his own colours', () => {
    const s = grantDye(player(), 'novice', OCHRE);
    expect(wearDye(s, NOW, 'novice', CINNABAR + 1)).toBe(s);
    const on = wearDye(s, NOW, 'novice', OCHRE + 1);
    expect(wornDye(on, 'novice')?.id).toBe('ochre');
    expect(wearDye(on, NOW, 'novice', OCHRE + 1)).toBe(on);
    const off = wearDye(on, NOW, 'novice', 0);
    expect(wornDye(off, 'novice')).toBeNull();
    // a clock that went back still moves the change on
    expect(off.dyes.at).toBe(NOW + 1);
  });

  it('gives a dye only once', () => {
    const s = grantDye(player(), 'kicker', GOLD);
    expect(grantDye(s, 'kicker', GOLD)).toBe(s);
  });
});

describe('the stored dyes', () => {
  it('read back as written', () => {
    const s = wearDye(grantDye(grantDye(player(), 'kicker', GOLD), 'fat', OCHRE), NOW, 'kicker', GOLD + 1);
    expect(parseSave(JSON.stringify(s)).dyes).toEqual(s.dyes);
  });

  it('read anything else as none owned and none worn', () => {
    for (const v of [undefined, null, 3, 'x', [], { owned: 'x', worn: {} }]) expect(parseDyes(v), JSON.stringify(v)).toEqual(newDyes());
    // a worn dye not owned, an unknown dye, a word that is no mask, the bits this build does not know
    const read = parseDyes({ owned: [[2 ** D.list.length + 1], [-1], [1.5]], worn: [1, 1, D.list.length + 5], at: -4 });
    expect(read).toEqual({ owned: [[1], [], []], worn: [1, 0, 0], at: 0 });
  });

  it('merge to every dye either owns and the later change of the worn ones', () => {
    const a = { owned: [[0b11], [], []], worn: [1, 0, 0], at: 5 };
    const b = { owned: [[0b100], [0b1], []], worn: [3, 1, 0], at: 9 };
    expect(mergeDyes(a, b)).toEqual({ owned: [[0b111], [0b1], []], worn: [3, 1, 0], at: 9 });
    expect(mergeDyes(b, a)).toEqual({ owned: [[0b111], [0b1], []], worn: [3, 1, 0], at: 9 });
    expect(mergeDyes(a, { ...b, at: 5 }).worn).toEqual([1, 0, 0]);
  });
});

describe('dye prices on the wire', () => {
  // a dye's `buy` sends its price as `spent`, and the dashboard tells copper from jade by its size
  it('keep every copper price at DYE_COPPER_FROM or over and every jade price under it', () => {
    for (const price of Object.values(D.prices)) {
      if ('copper' in price) expect(price.copper).toBeGreaterThanOrEqual(DYE_COPPER_FROM);
      if ('jade' in price) expect(price.jade).toBeLessThan(DYE_COPPER_FROM);
    }
  });
});
