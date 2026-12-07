import type { PlayerCommand } from '@hk/engine';
import type { Locale } from '../../i18n';
import type { BuildReview } from './buildReview';
import type { PauseSwitches } from './pausePanel';

// What the in-run overlay (RunHud.ts) asks of the run.

export interface RunActions {
  pause(): void;
  resume(): void;
  /** Runs the sim fast (FAST_SPEED), or back at normal. */
  setFast(fast: boolean): void;
  giveUp(): void;
  /** Revives, free or after the rewarded ad; resolves whether it did. */
  revive(): Promise<boolean>;
  /** Takes card `index` of the level-up offer. */
  pick(index: number): void;
  /** A level-up hand's reroll, ban or skip (docs/content.md "Card actions"). */
  cardAct(a: CardAct): void;
  /** The rewarded ad for a reroll past the free ones; null where none is offered (offline, ad-free). */
  adReroll: RerollAd | null;
  /** Switches the language and keeps it (once its table is fetched); the HUD redraws itself in it. */
  setLanguage(locale: Locale): Promise<void>;
  /** Asks what went wrong and sends it with the run's replay; null where a report could go nowhere. */
  report: (() => Promise<ReportOutcome>) | null;
  /** The pause panel's sound switches (pausePanel.ts); null for none. */
  switches: PauseSwitches | null;
  /** The hero's build as the run stands, for the pause panel's Build tab; none, or null, hides the tab. */
  review?: () => BuildReview | null;
}

/** A level-up hand's action, as the run's next command carries it. */
export type CardAct = Pick<PlayerCommand, 'reroll' | 'ad' | 'ban' | 'skip'>;

export interface RerollAd {
  /** Whether an ad can play now (reported as the reroll offer shown or not filled). */
  ready(): Promise<boolean>;
  /** Plays it; resolves whether it paid. */
  play(): Promise<boolean>;
}

export type ReportOutcome = 'sent' | 'failed' | 'cancelled';

export type ReviveOffer = 'none' | 'free' | 'checking' | 'ad';
