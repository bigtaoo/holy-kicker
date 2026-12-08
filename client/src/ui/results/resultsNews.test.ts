import { describe, expect, it } from 'vitest';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { dyeIndex } from '../../meta/dyes';
import { settleRun } from '../../meta/progress';
import { newSave } from '../../meta/save';
import { installHeadless } from '../../testkit/headless';
import { haulName } from '../gear/gearText';
import { dyeName } from '../panels/dyePanel';
import { newsChips } from './resultsNews';

installHeadless();

// The results screen's news chips for the live events (meta/events.ts eventRun).

describe('the news of an event', () => {
  const { reward } = settleRun(newSave(), { chapter: 1, waves: 20 });

  it("tells what an ended fair's waiting steps paid as the run moved on to a new fair", () => {
    const carried = { copper: 0, jade: 40, drops: [] };
    const texts = newsChips({ ...reward, lanterns: 30, carried }, false, new Map()).map((c) => c.text);
    expect(texts).toContain(t('event.lanterns.carried', { what: t('haul.jade', { n: '40' }) }));
    expect(newsChips({ ...reward, lanterns: 30, carried: null }, false, new Map()).map((c) => c.text).some((s) => s.startsWith(t('event.lanterns.carried', { what: '' })))).toBe(false);
  });

  it('names a dye a haul gave', () => {
    const id = BALANCE.events.templates.lanterns.steps.at(-1)!.dye!;
    expect(haulName({ copper: 0, jade: 0, drops: [], dye: dyeIndex(id) })).toBe(t('dye.got', { name: dyeName(id) }));
  });
});
