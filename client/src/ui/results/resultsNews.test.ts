import { describe, expect, it } from 'vitest';
import { setLocale, t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { settleRun } from '../../meta/progress';
import { newSave } from '../../meta/save';
import { dyeName } from '../panels/dyePanel';
import { carriedName, newsChips } from './resultsNews';

// The results' news chips (resultsNews.ts): an ended lantern fair's steps that a run's first
// lanterns for the next fair paid are told there, not paid silently.

const { reward } = settleRun({ ...newSave(), cleared: 3, chapter: 4 }, { chapter: 3, hard: false, waves: 12, length: 50, offerings: 0,
  evolved: [], foes: [], kills: 100, revived: false, lowest: 1, relic: 'ball' });
const texts = (r: typeof reward) => newsChips(r, false, new Map()).map((c) => c.text);

describe('the news chips', () => {
  setLocale('en');

  it('tell the late prize of an ended fair, by its dye when it gave one', () => {
    const jade = { copper: 0, jade: 30, drops: [] };
    expect(texts(reward)).not.toContain(t('event.lanterns.carried', { gift: carriedName(jade) }));
    expect(texts({ ...reward, carried: jade })).toContain(t('event.lanterns.carried', { gift: carriedName(jade) }));
    const d = BALANCE.dyes.list.findIndex((e) => e.tier === 'event');
    expect(carriedName({ copper: 0, jade: 0, drops: [], dyes: [d] })).toBe(dyeName(BALANCE.dyes.list[d].id));
  });
});
