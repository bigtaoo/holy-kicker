import { describe, expect, it } from 'vitest';
import { setLocale, t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { dyeIndex, onSale } from '../../meta/dyes';
import { recordTrial } from '../../meta/trial';
import { newSave } from '../../meta/save';
import { dyeNote } from './dyePanel';

// The dye stage's note (dyePanel.ts): the trial's prize by the trial's season, a gold dye's
// "new this season" by the clock's, as the shop's sale is, so the two agree with the clock behind the save.

const DAY = 24 * 3600 * 1000;
const EPOCH = Date.UTC(2026, 9, 26);
const inSeason = (s: number) => EPOCH + s * BALANCE.merit.days * DAY + DAY / 2;

describe('dyeNote', () => {
  setLocale('en');
  const bronze = dyeIndex('bronze');
  const rose = dyeIndex('rose');

  it("names season 2's gold dye new in season 2, and its trial dye the prize", () => {
    expect(dyeNote(newSave(), inSeason(2), bronze)).toBe(t('dye.newSeason'));
    expect(dyeNote(newSave(), inSeason(2), rose)).toBe(t('dye.prize'));
    expect(dyeNote(newSave(), inSeason(3), bronze)).toBeNull();
  });

  it('calls no dye new that the shop has not put on sale, with the clock behind the saved trial', () => {
    const played = recordTrial(newSave(), inSeason(2), 10);
    const back = inSeason(1);
    expect(onSale(bronze, back)).toBe(false);
    expect(dyeNote(played, back, bronze)).toBeNull();
    // the trial's own prize stays the saved season's
    expect(dyeNote(played, back, rose)).toBe(t('dye.prize'));
  });
});
