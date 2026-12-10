import { describe, expect, it } from 'vitest';
import { economyKey, economyOf, spentIn, tallyEconomy, type EconomyTally } from './economy';
import { DYE_COPPER_FROM } from './protocol';

// The economy numbers of GET /v1/stats (economy.ts, the /dash "Economy" section). The stores'
// tallies are held to the same counts by storeContract.ts; this covers the keys and the rows.

describe('the economy tally', () => {
  it('counts only buys and claims', () => {
    expect(economyKey('run_end', { item: 'chest' })).toBeNull();
    expect(economyKey('share', { what: 'event' })).toBeNull();
    expect(economyKey('buy', {})).not.toBeNull();
    expect(economyKey('claim', {})).not.toBeNull();
  });

  it('tells copper spent from jade by the item, and a dye by its price', () => {
    expect(spentIn('train', 0)).toBe('copper');
    expect(spentIn('merge', 5)).toBe('copper');
    expect(spentIn('lamp', 20_000)).toBe('copper');
    expect(spentIn('chest', 60)).toBe('jade');
    expect(spentIn('monk', 1_000)).toBe('jade');
    expect(spentIn('dye', 1_200)).toBe('jade');
    expect(spentIn('dye', DYE_COPPER_FROM)).toBe('copper');
  });

  it('splits chests by kind, patrols by pay, results buys apart, and claims of live ops by which', () => {
    expect(economyKey('buy', { item: 'chest', kind: 'jade' })).not.toBe(economyKey('buy', { item: 'chest', kind: 'ad' }));
    expect(economyKey('buy', { item: 'train', from: 'results' })).not.toBe(economyKey('buy', { item: 'train' }));
    expect(economyKey('claim', { what: 'back', tier: 2 })).not.toBe(economyKey('claim', { what: 'back', tier: 1 }));
    expect(economyKey('claim', { what: 'code', code: 'a1' })).not.toBe(economyKey('claim', { what: 'code', code: 'b1' }));
    // a daily task is one row whichever task it was
    expect(economyKey('claim', { what: 'task', task: 1 })).toBe(economyKey('claim', { what: 'task', task: 2 }));
  });

  it('adds up the spend, the haul and the installs into rows, the most common first', () => {
    const t: EconomyTally = new Map();
    tallyEconomy(t, 'buy', { item: 'chest', kind: 'jade', spent: 60, copper: 100, jade: 0, drops: 2 }, 'a');
    tallyEconomy(t, 'buy', { item: 'chest', kind: 'jade', spent: 60, copper: 50, jade: 0, drops: 1 }, 'b');
    tallyEconomy(t, 'buy', { item: 'train', node: 'hp1', spent: 300 }, 'a');
    // the same install's copper and jade dyes are one row with one buyer
    tallyEconomy(t, 'buy', { item: 'dye', dye: 'ochre', spent: 100_000 }, 'c');
    tallyEconomy(t, 'buy', { item: 'dye', dye: 'gold', spent: 1_200 }, 'c');
    tallyEconomy(t, 'claim', { what: 'back', n: 0, tier: 2, copper: 500, jade: 30, drops: 1 }, 'a');
    tallyEconomy(t, 'claim', { what: 'trial', jade: 40 }, 'b', 3, { jade: 120 });
    tallyEconomy(t, 'run_end', { spent: 99 }, 'z');
    expect(economyOf(t)).toEqual({
      buyers: 3,
      copperSpent: 100_300,
      jadeSpent: 1_320,
      buys: [
        { item: 'chest', how: 'jade', n: 2, installs: 2, copperSpent: 0, jadeSpent: 120, copper: 150, jade: 0, drops: 3 },
        { item: 'dye', how: '', n: 2, installs: 1, copperSpent: 100_000, jadeSpent: 1_200, copper: 0, jade: 0, drops: 0 },
        { item: 'train', how: '', n: 1, installs: 1, copperSpent: 300, jadeSpent: 0, copper: 0, jade: 0, drops: 0 },
      ],
      claims: [
        { what: 'trial', which: '', n: 3, installs: 1, copper: 0, jade: 120, drops: 0 },
        { what: 'back', which: '2', n: 1, installs: 1, copper: 500, jade: 30, drops: 1 },
      ],
    });
  });

  it('is empty with nothing tallied', () => {
    expect(economyOf(new Map())).toEqual({ buyers: 0, copperSpent: 0, jadeSpent: 0, buys: [], claims: [] });
  });
});
