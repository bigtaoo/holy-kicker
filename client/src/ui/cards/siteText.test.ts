import { CURSE_IDS, WARE_IDS } from '@hk/engine';
import { VARIETY } from '@hk/engine/variety';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../meta/balance';
import { siteText, WARE_ICON } from './siteText';

describe('siteText', () => {
  it('prices each ware in this run copper and gives it an icon', () => {
    for (const id of WARE_IDS) {
      const text = siteText({ kind: 'wayside', id }, 10);
      expect(text.icon).toBe(WARE_ICON[id]);
      expect(text.lines.at(-1)).toBe(`Costs ${VARIETY.merchant.price[id] * 10} copper`);
      expect(text.lines.join(' ')).not.toMatch(/[{}]/);
    }
    expect(siteText({ kind: 'wayside', id: 'tea' }, 10).lines[0]).toContain(String(VARIETY.merchant.teaPercent));
  });

  it('says on the tea alone that a whole hero has nothing to heal', () => {
    expect(siteText({ kind: 'wayside', id: 'tea' }, 10).note).toBeUndefined();
    expect(siteText({ kind: 'wayside', id: 'tea' }, 10, 1, true).note).toBe('You are at full health');
    expect(siteText({ kind: 'wayside', id: 'wine' }, 10, 1, true).note).toBeUndefined();
  });

  it('writes every curse rule with its numbers and the copper it pays a wave', () => {
    const pay = Math.round((10 * BALANCE.curseWavePercent) / 100);
    for (const id of CURSE_IDS) {
      const text = siteText({ kind: 'curse', id }, 10);
      expect(text.name).not.toMatch(/^site\./);
      expect(text.lines[1]).toContain(String(pay));
      expect(text.lines.join(' ')).not.toMatch(/[{}]/);
    }
    expect(siteText({ kind: 'curse', id: 'iron' }, 10).lines[0]).toContain(String(VARIETY.curse.ironPercent - 100));
  });

  it('names the blood trade and the walk past', () => {
    expect(siteText({ kind: 'wayside', id: 'blood' }, 10).lines[0]).toContain(String(VARIETY.bloodPercent));
    expect(siteText({ kind: 'wayside', id: 'blood' }, 10).lines[1]).toBe('then pick a card');
    expect(siteText({ kind: 'wayside', id: 'blood' }, 10, 2).lines[1]).toBe('then pick 2 cards');
    expect(siteText({ kind: 'wayside', id: 'walk' }, 10).name).not.toMatch(/^site\./);
  });
});
