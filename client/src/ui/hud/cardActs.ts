// Which actions a level-up hand offers under its cards (docs/content.md "Card actions"), as the
// buttons the row draws (cardActionRow.ts). Pure: no Pixi, tested next to it.
//
// Reroll while free rerolls are left, then, once they are spent, by a rewarded ad while ad rerolls
// are left and the host says one can play (never offline or ad-free: the run's flow passes no ad
// then). Ban is a mode: its button arms it, the next spell or passive card tapped is banned, and
// while armed the row shows only the way back and what to do. Skip while skips are left, its label
// saying the health it gives.

/** What the run still allows on this hand (engine systems/cardActions.ts actionsLeft), and a skip's heal in percent. */
export interface HandActs {
  rerolls: number;
  adRerolls: number;
  bans: number;
  skips: number;
  heal: number;
}

/** The ad reroll: the host is being asked, can play one, cannot, or one plays now. */
export type AdState = 'asking' | 'ready' | 'none' | 'playing';

export type ActKey = 'reroll' | 'adReroll' | 'ban' | 'cancel' | 'skip' | 'hint';

export interface ActButton {
  key: ActKey;
  /** The count it wears in its corner; 0 for none. */
  count: number;
}

/** True when the ad reroll is the next one: the free ones are spent and ad ones are left. */
export function adRerollDue(acts: HandActs): boolean {
  return acts.rerolls === 0 && acts.adRerolls > 0;
}

/** The row's buttons, left to right; empty for no row. */
export function actButtons(acts: HandActs, ad: AdState, banning: boolean): ActButton[] {
  if (banning) return [{ key: 'hint', count: 0 }, { key: 'cancel', count: 0 }];
  const row: ActButton[] = [];
  if (acts.rerolls > 0) row.push({ key: 'reroll', count: acts.rerolls });
  else if (adRerollDue(acts) && (ad === 'ready' || ad === 'playing')) row.push({ key: 'adReroll', count: acts.adRerolls });
  if (acts.bans > 0) row.push({ key: 'ban', count: acts.bans });
  if (acts.skips > 0) row.push({ key: 'skip', count: acts.skips });
  return row;
}
