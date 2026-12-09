import type { Container } from 'pixi.js';
import { t } from '../../i18n';
import { languagePanel } from '../panels/languagePanel';
import type { UiFrame } from '../layout/uiLayout';
import type { PanelKey } from '../widgets/panelKeys';
import type { IconSheet } from './buildBar';
import { pauseBuild } from './pauseBuild';
import { GIVE_UP_WAIT, pausePanel } from './pausePanel';
import type { RunActions } from './runActions';

// The in-run overlay's pause panel (pausePanel.ts) and what it holds: the language picker over it,
// the problem report's state, the give-up that waits for a second tap, and the Build tab
// (pauseBuild.ts) where the run gives its build review.

/** The pause panel's report button: ready, waiting for the text box or the server, or done. */
type Reporting = 'idle' | 'busy' | 'sent' | 'failed';

export interface PauseHost {
  /** Redraws the overlay. */
  redraw(): void;
  /** Lays the whole HUD out again (a new language). */
  rebuild(): void;
  /** The HUD is still up. */
  alive(): boolean;
}

export class HudPause {
  /** The pause panel is up. */
  shown = false;
  /** The language picker over the pause panel. */
  private languages = false;
  private reporting: Reporting = 'idle';
  /** Seconds the armed give-up button still waits for its second tap; null when not armed. */
  private giveUpArmed: number | null = null;
  /** The tab shown: the panel's switches or the build page. */
  private tab: 'pause' | 'build' = 'pause';

  constructor(
    private readonly actions: RunActions,
    private readonly keys: boolean,
    private readonly host: PauseHost,
    private readonly icons: IconSheet = new Map(),
  ) {}

  /** Opens or closes the panel and tells the run; the caller redraws. */
  set(paused: boolean): void {
    this.shown = paused;
    this.languages = false;
    this.giveUpArmed = null;
    this.tab = 'pause';
    if (this.reporting !== 'busy') this.reporting = 'idle';
    if (paused) this.actions.pause();
    else this.actions.resume();
  }

  /** Counts the armed give-up down; true when it just ran out (the caller redraws). */
  update(dt: number): boolean {
    if (this.giveUpArmed !== null && (this.giveUpArmed -= dt) <= 0) {
      this.giveUpArmed = null;
      return true;
    }
    return false;
  }

  /** Whether the language picker takes key `k`: Escape closes it, others do nothing while it is up. */
  languageKey(k: PanelKey): 'closed' | 'ignored' | null {
    if (!this.languages) return null;
    if (k !== 'back') return 'ignored';
    this.languages = false;
    this.host.redraw();
    return 'closed';
  }

  draw(f: UiFrame, overlay: Container, enter: boolean): void {
    const review = this.actions.review?.() ?? null;
    const resume = () => {
      this.set(false);
      this.host.redraw();
    };
    const tab = (i: number) => {
      this.tab = i === 1 ? 'build' : 'pause';
      this.giveUpArmed = null;
      this.host.redraw();
    };
    if (this.tab === 'build' && review) {
      overlay.addChild(pauseBuild(f.w, f.h, review, this.icons, this.keys, { resume, tab }, enter));
      return;
    }
    const r = this.reporting;
    const report = this.actions.report ?
      {
        text: r === 'busy' ? t('report.sending') : t('run.report'),
        busy: r === 'busy',
        note: r === 'sent' || r === 'failed' ? { text: t(r === 'sent' ? 'report.sent' : 'report.failed'), ok: r === 'sent' } : null,
      } :
      null;
    overlay.addChild(
      pausePanel(f.w, f.h, { keys: this.keys, report, confirming: this.giveUpArmed !== null, tabs: !!review }, this.actions.switches, {
        resume,
        tab,
        languages: () => {
          this.languages = true;
          this.host.redraw();
        },
        report: () => void this.sendReport(),
        giveUp: () => this.tapGiveUp(),
      }, () => this.host.redraw(), enter),
    );
    if (this.languages) {
      overlay.addChild(languagePanel(f.w, f.h, (l) => {
        this.languages = false;
        void this.actions.setLanguage(l).then(() => this.host.rebuild());
        this.host.redraw();
      }, () => {
        this.languages = false;
        this.host.redraw();
      }));
    }
  }

  /** Give up on the pause panel: the first tap arms it for GIVE_UP_WAIT seconds, the second ends the run. */
  private tapGiveUp(): void {
    if (this.giveUpArmed !== null) {
      this.giveUpArmed = null;
      this.actions.giveUp();
      return;
    }
    this.giveUpArmed = GIVE_UP_WAIT;
    this.host.redraw();
  }

  /** The text box, then the send; the panel says how it went. */
  private async sendReport(): Promise<void> {
    if (!this.actions.report || this.reporting === 'busy') return;
    this.reporting = 'busy';
    this.host.redraw();
    const outcome = await this.actions.report();
    if (!this.host.alive()) return;
    this.reporting = outcome === 'cancelled' ? 'idle' : outcome;
    this.host.redraw();
  }
}
