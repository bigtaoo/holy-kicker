import type { InscriptionId } from '@hk/engine';
import { INSCRIPTION, marksPassive } from '@hk/engine/inscriptions';
import { TICK_RATE } from '@hk/engine/math/fixed';
import { t } from '../../i18n';
import { inscriptionGoal } from '../../meta/inscriptions';

// Player-facing words for inscriptions (docs/mastery.md Part 3): the spell or passive each one
// marks, the one line on what it changes, and the goal that opens it.

/** The name of the spell or passive inscription `id` marks. */
export function inscriptionName(id: InscriptionId): string {
  return marksPassive(id)
    ? t(`passive.${id as 'karma' | 'wrath'}.name`)
    : t(`spell.${id as Exclude<InscriptionId, 'karma' | 'wrath'>}.name`);
}

/** The line on what inscription `id` changes. */
export function inscriptionLine(id: InscriptionId): string {
  const key = `inscribe.${id}` as const;
  switch (id) {
    case 'cymbal':
      return t(key, { n: INSCRIPTION.cymbalBounces });
    case 'incense':
      return t(key, { n: INSCRIPTION.incenseRadiusPercent - 100 });
    case 'bolt':
      return t(key, { n: INSCRIPTION.boltJumps });
    case 'bell':
      return t(key, { n: 100 - INSCRIPTION.bellCooldownPercent });
    case 'palm':
      return t(key, { s: INSCRIPTION.palmEcho / TICK_RATE, n: INSCRIPTION.palmEchoPercent });
    case 'talisman':
      return t(key, { n: INSCRIPTION.talismans });
    case 'knives':
      return t(key, { n: INSCRIPTION.knives });
    case 'bomb':
      return t(key, { s: INSCRIPTION.bombFire / TICK_RATE });
    default:
      return t(key);
  }
}

/** Where inscription `id` opens: "Chapter 4" or "Chapter 4, 3 stars". */
export function inscriptionGoalText(id: InscriptionId): string {
  const { chapter, stars } = inscriptionGoal(id);
  return stars > 0 ? t('inscribe.goalStars', { n: chapter, stars }) : t('inscribe.goal', { n: chapter });
}
