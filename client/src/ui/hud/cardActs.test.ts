import { describe, expect, it } from 'vitest';
import { actButtons, adRerollDue, type HandActs } from './cardActs';

const all: HandActs = { rerolls: 2, adRerolls: 2, bans: 2, skips: 3, heal: 10 };
const keys = (acts: HandActs, ad: Parameters<typeof actButtons>[1], banning = false) =>
  actButtons(acts, ad, banning).map((b) => `${b.key}${b.count}`);

describe('the card action row', () => {
  it('offers a free reroll, a ban and a skip with their counts', () => {
    expect(keys(all, 'none')).toEqual(['reroll2', 'ban2', 'skip3']);
  });

  it('offers the ad reroll only once the free ones are spent and the host can play one', () => {
    const spent = { ...all, rerolls: 0 };
    expect(adRerollDue(spent)).toBe(true);
    expect(adRerollDue(all)).toBe(false);
    expect(keys(spent, 'asking')).toEqual(['ban2', 'skip3']);
    expect(keys(spent, 'none')).toEqual(['ban2', 'skip3']);
    expect(keys(spent, 'ready')).toEqual(['adReroll2', 'ban2', 'skip3']);
    expect(keys(spent, 'playing')).toEqual(['adReroll2', 'ban2', 'skip3']);
    expect(adRerollDue({ ...spent, adRerolls: 0 })).toBe(false);
  });

  it('shows the hint and the way back while a ban is armed', () => {
    expect(keys(all, 'ready', true)).toEqual(['hint0', 'cancel0']);
  });

  it('draws no row when nothing is left', () => {
    expect(actButtons({ rerolls: 0, adRerolls: 0, bans: 0, skips: 0, heal: 10 }, 'ready', false)).toEqual([]);
  });
});
