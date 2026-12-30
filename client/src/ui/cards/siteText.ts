import type { Card, CurseId, WareId } from '@hk/engine';
import { VARIETY } from '@hk/engine/variety';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import type { CardText } from './cardText';

// What a wayside site's and a curse stele's cards say (engine 67, docs/run-variety.md): a ware with its
// price in copper, the blood altar's trade, a curse's rule and its pay, and the card to walk on. Pure,
// so it is tested without Pixi.

/** The icon sheet's frames the merchant's wares wear; the altar, the curses and the walk keep a drawn shape. */
export const WARE_ICON = { tea: 'train_hp', wine: 'sandals', reroll: 'dice' } as const;
export type WareIcon = (typeof WARE_ICON)[WareId];

/** A curse's rule, read from the engine's table. */
function curseLine(id: CurseId): string {
  const c = VARIETY.curse;
  const more = (pct: number) => pct - 100;
  if (id === 'iron') return t('site.curse.iron.desc', { n: more(c.ironPercent) });
  if (id === 'fangs') return t('site.curse.fangs.desc', { n: more(c.fangsPercent) });
  if (id === 'swarm') return t('site.curse.swarm.desc', { n: more(c.swarmPercent) });
  if (id === 'restless') return t('site.curse.restless.desc', { n: more(c.restlessPercent) });
  return t(`site.curse.${id}.desc`);
}

/**
 * A site's card; `perWave` is a wave's copper in this run (meta/progress copperPerWave), which
 * prices the wares and the curses' pay; `trade` the picks the altar gives for the blood (doors.ts bloodPicks);
 * `whole` a hero at full health, whom the tea would not heal: its card says so.
 */
export function siteText(card: Card, perWave: number, trade = 1, whole = false): CardText {
  const base = { kind: card.kind, tag: '', fresh: false, icon: null, pairs: [] };
  if (card.kind === 'curse') {
    const id = card.id as CurseId;
    const pay = Math.round((perWave * BALANCE.curseWavePercent) / 100);
    return { ...base, name: t(`site.curse.${id}.name`), lines: [curseLine(id), t('site.pay', { n: pay })] };
  }
  if (card.id === 'walk') return { ...base, name: t('site.walk.name'), lines: [t('site.walk.desc')] };
  if (card.id === 'blood') {
    const more = trade > 1 ? t('site.give.moreMany', { n: trade }) : t('site.give.more');
    return { ...base, name: t('site.give.name'), lines: [t('site.give.desc', { n: VARIETY.bloodPercent }), more] };
  }
  const id = card.id as WareId;
  const desc = id === 'tea' ? t('site.ware.tea.desc', { n: VARIETY.merchant.teaPercent }) : t(`site.ware.${id}.desc`);
  const price = t('site.price', { n: VARIETY.merchant.price[id] * perWave });
  const note = id === 'tea' && whole ? { note: t('site.full') } : {};
  return { ...base, name: t(`site.ware.${id}.name`), lines: [desc, price], icon: WARE_ICON[id], ...note };
}
