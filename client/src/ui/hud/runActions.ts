import type { Locale } from '../../i18n';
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
  /** Switches the language and keeps it (once its table is fetched); the HUD redraws itself in it. */
  setLanguage(locale: Locale): Promise<void>;
  /** Asks what went wrong and sends it with the run's replay; null where a report could go nowhere. */
  report: (() => Promise<ReportOutcome>) | null;
  /** The pause panel's sound switches (pausePanel.ts); null for none. */
  switches: PauseSwitches | null;
}

export type ReportOutcome = 'sent' | 'failed' | 'cancelled';

export type ReviveOffer = 'none' | 'free' | 'checking' | 'ad';
