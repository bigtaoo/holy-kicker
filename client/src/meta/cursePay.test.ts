import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { copperPerWave, cursePay, settleRun, stage } from './progress';
import { newSave } from './save';

describe('cursePay', () => {
  it('pays a share of a wave for every wave a curse was held, capped', () => {
    const { curseWavePercent: share, curseCapPercent: cap } = BALANCE;
    expect(cursePay(20, [], 10)).toBe(0);
    // taken on wave 12 of 20: held for 9 waves
    expect(cursePay(20, [12], 10)).toBe(Math.round((9 * 10 * share) / 100));
    // two taken early run into the cap
    expect(cursePay(20, [2, 3], 10)).toBe(Math.round((20 * 10 * cap) / 100));
    // a curse taken past the last wave reached held for none
    expect(cursePay(10, [12], 10)).toBe(0);
  });
});

describe('run variety copper', () => {
  const run = { chapter: 2, waves: 20, kills: 300 };
  const per = copperPerWave(stage(2, false));

  it('adds the curses and the wayside, spent or won, to the run copper', () => {
    const base = settleRun(newSave(), run, () => 0.5).reward;
    const varied = settleRun(newSave(), { ...run, wayside: 3, curses: [12] }, () => 0.5).reward;
    expect(varied.wayside).toBe(3 * per);
    expect(varied.curses).toBe(cursePay(20, [12], per));
    expect(varied.copper).toBe(base.copper + varied.wayside + varied.curses);
  });

  it('never pays below nothing, however much the merchant was paid', () => {
    const { reward } = settleRun(newSave(), { ...run, wayside: -999 }, () => 0.5);
    expect(reward.copper).toBe(0);
  });
});
