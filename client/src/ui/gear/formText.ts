import type { FormId, RelicId } from '@hk/engine';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { masteryProgress, rankWaves } from '../../meta/mastery';
import type { SaveData } from '../../meta/save';

// The words for relic forms and mastery (docs/mastery.md Part 2): a form's name and line, the
// goal that opens it, and where a relic's mastery stands. Used by the lobby's form panel
// (formPanel.ts), the relic row (playCard.ts) and the results' rank-up card (resultsUnlocks.ts).

const LETTER = { 1: 'a', 2: 'b' } as const;

/** The form's name; the base relic is "Base". */
export function formName(relic: RelicId, form: 0 | FormId): string {
  return form ? t(`forms.${relic}.${LETTER[form]}.name`) : t('mastery.base');
}

/** The form's one line; the base relic's is its own description. */
export function formDesc(relic: RelicId, form: 0 | FormId): string {
  return form ? t(`forms.${relic}.${LETTER[form]}.desc`) : t(`relic.${relic}.desc`);
}

/** What opens a locked form: "Rank 2: 150 waves with the staff". */
export function formGoal(relic: RelicId, form: FormId): string {
  return t('mastery.goal', { n: form, goal: rankWaves(form), relic: t(`relic.${relic}.name`) });
}

/** The panel's progress line: the waves towards the next rank, or the mastered count. */
export function masteryLine(save: SaveData, relic: RelicId): string {
  const { waves, goal } = masteryProgress(save, relic);
  return goal === null ? t('mastery.mastered', { waves }) : t('mastery.progress', { waves, goal });
}

/** The rank-up card's line: the form it opened, or the mastered rim and jade. */
export function rankUpLine(relic: RelicId, rank: number): string {
  if (rank === 1 || rank === 2) return t('results.rankForm', { name: formName(relic, rank) });
  return t('results.mastered', { price: t('shop.price', { jade: BALANCE.mastery.jade }) });
}
