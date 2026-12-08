import { describe, expect, it } from 'vitest';
import { addDays } from '@hk/protocol';
import { backMore, backQuiet, backWaiting, claimBack, mergeBack, newBack, parseBack, startBack, visit } from './back';
import { BALANCE } from './balance';
import { newSave } from './save';

const B = BALANCE.back;
const DAY = 20261210;

describe('the return gift', () => {
  it('starts only after the welcome days, away long enough, and not again too soon', () => {
    const fresh = newBack();
    expect(startBack(fresh, DAY, addDays(DAY, B.awayDays), false)).toBeNull();
    expect(startBack(fresh, 0, addDays(DAY, 30), true)).toBeNull();
    expect(startBack(fresh, DAY, addDays(DAY, B.awayDays - 1), true)).toBeNull();
    expect(startBack(fresh, DAY, DAY, true)).toBeNull();
    const short = startBack(fresh, DAY, addDays(DAY, B.awayDays), true)!;
    expect(short).toEqual({ day: addDays(DAY, B.awayDays), tier: 0, given: 0, giftDay: 0 });
    expect(startBack(fresh, DAY, addDays(DAY, B.longDays), true)?.tier).toBe(1);
    // away again soon after: the cooldown holds it back
    const soon = addDays(short.day, B.cooldownDays - 1);
    expect(startBack(short, addDays(soon, -B.awayDays), soon, true)).toBeNull();
    const later = addDays(short.day, B.cooldownDays + B.awayDays);
    expect(startBack(short, addDays(later, -B.awayDays), later, true)?.day).toBe(later);
  });

  it('gives one gift a local day, missed days costing nothing, until the ladder ends', () => {
    const save = newSave();
    let back = startBack(newBack(), DAY, addDays(DAY, B.longDays), true)!;
    const today = back.day;
    expect(backQuiet(back, today)).toBe(B.noInterstitialDay);
    expect(backQuiet(back, addDays(today, 1))).toBe(false);
    expect(backQuiet(newBack(), today)).toBe(false);
    for (let i = 0; i < B.long.length; i++) {
      const day = addDays(today, i * 2);
      const w = backWaiting(back, day)!;
      expect(w).toEqual({ gift: B.long[i], n: i, of: B.long.length });
      expect(backMore(back)).toBe(true);
      const paid = claimBack(save, back, day, () => 0.3)!;
      expect(paid.haul.copper).toBe(B.long[i].copper ?? 0);
      expect(paid.haul.jade).toBe(B.long[i].jade ?? 0);
      expect(paid.haul.drops.length).toBe(B.long[i].drops ?? 0);
      back = paid.back;
      expect(backWaiting(back, day)).toBeNull();
      expect(claimBack(save, back, day)).toBeNull();
    }
    expect(backMore(back)).toBe(false);
    expect(backWaiting(back, addDays(today, 99))).toBeNull();
    expect(backMore(newBack())).toBe(false);
  });

  it('keeps the last day seen and starts a return on the first lobby open after the days away', () => {
    // local noon, so the local day is the one named whatever the machine's zone
    const noon = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
    const player = { ...newSave(), firstRunDone: true, gifts: BALANCE.welcome.length, lastDay: DAY };
    const same = visit(player, noon(2026, 12, 10));
    expect(same).toBe(player);
    const next = visit(player, noon(2026, 12, 11));
    expect([next.lastDay, next.back.day]).toEqual([20261211, 0]);
    const back = visit(player, noon(2026, 12, 10 + B.awayDays));
    expect(back.back).toEqual({ day: addDays(DAY, B.awayDays), tier: 0, given: 0, giftDay: 0 });
    expect(back.lastDay).toBe(addDays(DAY, B.awayDays));
    // a save that never kept a day only starts keeping one
    const old = visit({ ...player, lastDay: 0 }, noon(2026, 12, 20));
    expect([old.lastDay, old.back.day]).toEqual([20261220, 0]);
    // a clock set back never moves the last day back
    expect(visit(player, noon(2026, 12, 1)).lastDay).toBe(DAY);
  });

  it('reads a save safely and merges two devices', () => {
    expect(parseBack(undefined)).toEqual(newBack());
    expect(parseBack('x')).toEqual(newBack());
    expect(parseBack({ day: DAY, tier: 7, given: 99, giftDay: -4 })).toEqual({ day: DAY, tier: 1, given: B.long.length, giftDay: 0 });
    expect(parseBack({ day: DAY, tier: 0, given: 99 }).given).toBe(B.short.length);
    const a = { day: DAY, tier: 0, given: 1, giftDay: DAY };
    const b = { day: DAY, tier: 0, given: 2, giftDay: addDays(DAY, 1) };
    const c = { day: addDays(DAY, 20), tier: 1, given: 0, giftDay: 0 };
    expect(mergeBack(a, b)).toBe(b);
    expect(mergeBack(b, a)).toBe(b);
    expect(mergeBack(b, c)).toBe(c);
    expect(mergeBack(c, b)).toBe(c);
  });
});
