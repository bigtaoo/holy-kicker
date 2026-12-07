import { Container, Graphics } from 'pixi.js';
import { t, type Locale } from '../../i18n';
import { BuildBar, evolvedIcon, iconSprite, type IconSheet } from './buildBar';
import { buildKey, type BuildSlot, type Charge } from './buildSlots';
import { PAPER_CARDS } from '../cards/cardDress';
import { dealStart } from '../cards/cardGate';
import { PICK_TIME, cardPanel, type CardNudgeState, type CardPanel } from '../cards/cardPanel';
import { panelKey } from '../widgets/panelKeys';
import type { DownInfo } from './deathInfo';
import { downPanel, type Down } from './downPanel';
import { spin } from '../widgets/spinner';
import { languagePanel } from '../panels/languagePanel';
import { HudBanner, type WaveWarning } from './hudBanner';
import { HudColumn } from './hudColumn';
import { hudRows } from './hudLayout';
import { FLIGHT, FLIGHT_DELAY, dealsBetween, flightPoint } from './hudMotion';
import { HudXp } from './hudXp';
import { tween } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';
import { GIVE_UP_WAIT, pausePanel, type PauseSwitches } from './pausePanel';
import type { CardText } from '../cards/cardText';
import type { StoryLine } from './story';
import type { Dir8 } from './gatherNudge';
import { tutorialHint, type HintStep, type TutorialHint } from './tutorialHint';
import type { Screen, UiFrame } from '../layout/uiLayout';
import { uiSound } from '../widgets/uiSound';
import { COLORS } from '../widgets/colors';
import { button, playTap } from '../widgets/button';

// The in-run overlay: the experience bar and level, the build strip with the spells' recharge, the wave counter,
// the fast-forward toggle, a pause button and the pause panel (pausePanel.ts), a banner when a wave starts, the level-up cards, and the death panel (downPanel.ts).
// Under the wave counter, the wave the last run of the chapter fell on, until this run passes it.
// The banners, the boss plate and the elite stamp are hudBanner.ts, the experience bar hudXp.ts;
// a picked card's icon flies from the card to its slot on the build strip (docs/design.md "UI motion").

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
/** The pause panel's report button: ready, waiting for the text box or the server, or done. */
type Reporting = 'idle' | 'busy' | 'sent' | 'failed';

export type ReviveOffer = 'none' | 'free' | 'checking' | 'ad';

const BUILD_Y = 150;

export class RunHud implements Screen {
  readonly view = new Container();
  /** What is always up, built by layout; relayout rebuilds `overlay` alone (all of it was a hitch on slow phones). */
  private readonly base = new Container();
  private readonly overlay = new Container();
  /** Between the two, what outlives a relayout: the boss plate, the stamp, a picked card going. */
  private readonly fx = new Container();
  /** Over everything, so it is never under the next cards: the picked icon flying to its slot. */
  private readonly top = new Container();
  private readonly banners = new HudBanner(this.fx);
  private readonly xp = new HudXp();
  private buttons: { pause: Container; fast: Container } | null = null;
  private frame: UiFrame | null = null;
  /** The wave counter and the dim lines under it. */
  private readonly column: HudColumn;
  private wave = 0;
  private paused = false;
  /** The run plays fast; every run starts at normal speed. */
  private fast = false;
  /** The language picker over the pause panel. */
  private languages = false;
  private reporting: Reporting = 'idle';
  /** Seconds the armed give-up button still waits for its second tap; null when not armed. */
  private giveUpArmed: number | null = null;
  private down: Down | null = null;
  /** The death panel's waiting ring, turned each frame; null when it shows none. */
  private downSpinner: Graphics | null = null;
  /** What the death panel says about the fall, and the last run's fall (0 for none shown). */
  private downInfo: DownInfo | null = null;
  /** The open level-up cards, and whether one was tapped (waiting for the engine). */
  private offer: CardText[] | null = null;
  private offerTitle = '';
  /** Seconds since the cards opened (they rise in locked), and their panel in this layout. */
  private offerAge = 0;
  private cards: CardPanel | null = null;
  /** The card the keys would take, on a desktop. */
  private cardFocus = { focus: 0 };
  private cardNudge: CardNudgeState = { suggest: 0, touched: false, tagged: false };
  private picked = false;
  /** Seconds the picked card still plays out, a banner waiting under it. */
  private pickHold = 0;
  /** The panel drawn last, so one pops in only as it opens. */
  private panelShown: 'pause' | 'down' | null = null;
  private build: BuildBar | null = null;
  private slots: readonly BuildSlot[] = [];
  private slotsKey = '';
  /** The first run's hint, and its animated view. */
  private tutorial: HintStep = 'done';
  private gatherDir: Dir8 = 2;
  private hint: TutorialHint | null = null;
  private clock = 0;

  constructor(
    total: number,
    /** Hard mode: the wave counter says so. */
    hard: boolean,
    private readonly actions: RunActions,
    private readonly icons: IconSheet,
    /** A desktop: the move hint shows the arrow keys. */
    private readonly keys = false,
    /** Whether the keys reach the game now: the move hint asks for a click first when they do not. */
    private readonly keysReach: () => boolean = () => true,
  ) {
    this.column = new HudColumn(total, hard);
    this.view.addChild(this.base, this.fx, this.overlay, this.top);
  }

  layout(f: UiFrame): void {
    this.frame = f;
    this.base.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.view.position.set(f.x, f.y);
    this.view.scale.set(f.scale);
    this.column.layout(this.base, hudRows(f).waveY); // over the boss bar, its corner by the frame's shape
    this.base.addChild(this.xp.build(f.w));
    this.banners.relayout();
    const build = (this.build = new BuildBar(this.icons));
    build.view.position.set(f.w / 2, BUILD_Y);
    build.draw(this.slots);
    this.base.addChild(build.view);
    this.setWave(this.wave);
    const pause = button('II', 120, 120, () => this.setPaused(true), { fill: COLORS.panel, size: 52, plain: true });
    pause.position.set(f.w - 90, hudRows(f).buttonsY);
    this.buttons = { pause, fast: this.fastButton(f) };
    this.base.addChild(pause, this.buttons.fast);
    this.drawOverlay(f);
  }

  /** The hint, banner and panels over the HUD; the pause and fast buttons hide under a panel. */
  private drawOverlay(f: UiFrame): void {
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    if (this.buttons) this.buttons.pause.visible = this.buttons.fast.visible = !this.down && !this.offer;
    this.hint = null;
    this.column.hush(!!this.offer);
    if (this.tutorial !== 'done' && !this.paused && !this.down && !this.offer) this.drawTutorial(f);
    // a panel covers the middle, so a banner then waits out its time unseen
    this.banners.draw(!this.paused && !this.down && !this.offer ? this.overlay : null, f);
    this.cards = null;
    if (this.offer && !this.picked) {
      this.cards = cardPanel(f, this.offerTitle, this.offer, this.icons, (i) => this.pickCard(i), this.keys ? this.cardFocus : null, this.cardNudge);
      this.cards.update(this.offerAge);
      this.overlay.addChild(this.cards.view);
    }
    // a panel pops in when it opens, not on every redraw while it is up
    const panel = this.down ? 'down' : this.paused ? 'pause' : null;
    const enter = panel !== null && panel !== this.panelShown;
    this.panelShown = panel;
    if (this.paused) this.pausePanel(f, enter);
    this.downSpinner = null;
    if (this.down) {
      const panel = downPanel(f, this.down, this.downInfo, this.wave, { revive: () => void this.playRevive(), giveUp: () => this.actions.giveUp() }, this.icons, this.keys, enter);
      this.downSpinner = panel.spinner;
      this.overlay.addChild(panel.view);
    }
  }

  /** Wave 0 is the sandbox, which has no counter and no levels. */
  setWave(wave: number): void {
    this.wave = wave;
    this.column.setWave(wave);
    if (this.xp.view) this.xp.view.visible = wave > 0;
    if (this.build) this.build.view.visible = wave > 0;
  }

  /** The wave the chapter's last run fell on, under the wave counter; 0 hides it. */
  setLastFall(wave: number): void {
    this.column.setLastFall(wave);
  }

  /** The next chest's wave under the counter (and the last fall); 0 hides it; `line` says another goal there. */
  setNextChest(wave: number, line: string | null = null, secs: number | null = null): void {
    this.column.setNextChest(wave, line, secs);
  }

  /** The run's clock under the counter against a best in tenths (0 for none); null hides it. */
  setTimer(best: number | null): void {
    this.column.setTimer(best);
  }

  /** The simulated tick the clock reads. */
  setTick(tick: number): void {
    this.column.setTick(tick);
  }

  /** The hero's build; the strip is redrawn only when it looks different. */
  setBuild(slots: readonly BuildSlot[]): void {
    const key = buildKey(slots);
    if (key === this.slotsKey) return;
    this.slotsKey = key;
    this.slots = slots;
    this.build?.draw(slots);
  }

  /** Each spell's recharge on the build strip (spellCharges), every frame. */
  setCharges(charges: readonly (Charge | null)[]): void {
    this.build?.setCharges(charges);
  }

  /** Plays the run fast or at normal speed (the toggle). */
  setFast(fast: boolean): void {
    this.fast = fast;
    this.actions.setFast(fast);
    if (!this.frame || !this.buttons || this.view.destroyed) return;
    const old = this.buttons.fast;
    const fresh = (this.buttons.fast = Object.assign(this.fastButton(this.frame), { visible: old.visible }));
    this.base.addChildAt(fresh, this.base.getChildIndex(old));
    old.destroy({ children: true });
  }

  /** The level and how far the experience is toward the next one, 0..1. */
  setXp(level: number, share: number): void {
    this.xp.set(level, share);
  }

  /** A gem of `tier` was picked up: a spark off the experience bar's end. */
  gemSpark(tier: number): void {
    this.xp.spark(tier);
  }

  /**
   * The level-up or shrine cards under `title`, a hand tapping card `suggest` for a player who
   * hesitates (sooner if `soon`) and, if `tagged`, a tag on it from the start; they stay until hideOffer.
   */
  showOffer(title: string, cards: CardText[], suggest = 0, tagged = false, soon = false): void {
    this.cardNudge = { suggest, touched: false, tagged, soon };
    this.offer = cards;
    this.offerTitle = title;
    this.offerAge = 0;
    this.cardFocus.focus = 0;
    this.picked = false;
    this.paused = false;
    this.relayout();
  }

  hideOffer(): void {
    this.offer = null;
    this.relayout();
  }

  /** A banner across the middle: the wave, a boss or elite warning, around a boss its line of the story;
   * `cheer` (passing the last run's fall) under the number, `chest` that the wave just cleared earned a chest. */
  announce(wave: number, warning: WaveWarning, story: StoryLine | null = null, cheer: string | null = null, record = false, chest = false): void {
    this.banners.announce(wave, warning, story, cheer, record, chest);
  }

  /** One short line across the middle: a card the first run took or its player picked first, its first elite down. */
  say(line: string): void {
    this.banners.say(line);
  }

  /** A stamp with rays where the banner goes: the first elite down. */
  stamp(line: string): void {
    this.banners.stamp(line);
  }

  /** A story line alone across the middle (the monk's, once the chapter boss fell). */
  speak(story: StoryLine): void {
    this.banners.speak(story);
  }

  /** The hero went down: offers a free revive, the rewarded ad (`checking` while the host says whether one can play)
   *  or nothing; `info` says what did it (kept when left out). */
  showDown(offer: ReviveOffer, info: DownInfo | null = this.downInfo): void {
    this.downInfo = info;
    this.down = offer === 'free' ? 'free' : offer === 'ad' ? 'offered' : offer === 'checking' ? 'checking' : 'none';
    this.paused = false;
    this.relayout();
  }

  hideDown(): void {
    this.down = null;
    this.relayout();
  }

  /** The first run's hint or the gather nudge to show ('done' for none), the nudge pointing `dir`. */
  setTutorial(step: HintStep, dir: Dir8 = 2): void {
    if (step === this.tutorial && dir === this.gatherDir) return;
    this.tutorial = step;
    this.gatherDir = dir;
    this.relayout();
  }

  update(dt: number): void {
    this.build?.update(dt);
    this.xp.update(dt);
    this.clock += dt;
    if (this.downSpinner) spin(this.downSpinner, this.clock);
    if (this.cards && this.offer) {
      const was = this.offerAge;
      this.offerAge += dt;
      this.cards.update(this.offerAge);
      // still motion lays the hand down at once: one cue for it, not one per card's would-be beat
      const starts = motionInstant() ? [0] : this.offer.map((_, i) => dealStart(i));
      if (dealsBetween(was, this.offerAge, starts) > 0) uiSound('deal');
    }
    this.hint?.update(this.clock);
    if (this.giveUpArmed !== null && (this.giveUpArmed -= dt) <= 0) {
      this.giveUpArmed = null;
      this.relayout();
    }
    // a banner waits out the card choice and the picked card's exit
    this.pickHold = Math.max(0, this.pickHold - dt);
    this.banners.update(dt, !!this.offer || this.pickHold > 0, this.paused || !!this.down || !!this.offer);
  }

  destroy(): void {
    this.view.destroy({ children: true });
  }

  /** The pause panel is up. */
  get pauseShown(): boolean {
    return this.paused;
  }

  /** The game went to the background: opens the pause panel unless a panel is already up. */
  pauseForHost(): void {
    if (!this.paused && !this.down && !this.offer) this.setPaused(true);
  }

  private relayout(): void {
    if (this.frame && !this.view.destroyed) this.drawOverlay(this.frame);
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    this.languages = false;
    this.giveUpArmed = null;
    if (this.reporting !== 'busy') this.reporting = 'idle';
    if (paused) this.actions.pause();
    else this.actions.resume();
    this.relayout();
  }

  /** The fast-forward toggle left of the pause button: two arrows, lit while the run plays fast. */
  private fastButton(f: UiFrame): Container {
    const b = button('', 120, 120, () => this.setFast(!this.fast), { fill: this.fast ? COLORS.saffron : COLORS.panel });
    const ink = this.fast ? COLORS.outline : COLORS.text;
    const arrows = new Graphics();
    for (const x of [-26, 4]) arrows.poly([x, -24, x + 30, 0, x, 24]).fill(ink);
    b.addChild(arrows);
    b.position.set(f.w - 230, hudRows(f).buttonsY);
    b.label = 'fast';
    return b;
  }

  /**
   * A key went down: the level-up cards take it while they are open; otherwise Enter revives and
   * Escape gives up on the death panel, Escape (or P) pauses and resumes, and Enter resumes.
   */
  key(code: string, repeat: boolean): void {
    if (this.offer && !this.paused && !this.down) return this.cards?.key(code, repeat);
    const k = panelKey(code, repeat);
    if (!k || this.down === 'playing') return;
    if (this.down) {
      if (k === 'ok') void this.playRevive();
      else if (k === 'back') this.actions.giveUp();
      else return;
    } else if (this.languages) {
      if (k !== 'back') return;
      this.languages = false;
      this.relayout();
    } else if (this.paused) this.setPaused(false);
    else if (k !== 'ok') this.setPaused(true);
    else return;
    playTap();
  }

  private pickCard(index: number): void {
    if (this.picked) return;
    this.picked = true;
    this.pickHold = motionInstant() ? 0 : PICK_TIME;
    const cards = this.cards;
    const text = this.offer?.[index];
    this.cards = null;
    if (cards && text) {
      // the panel plays its pick out in the effects layer, past the overlay's next rebuild
      this.fx.addChild(cards.view);
      const spot = cards.iconSpot(index);
      if (spot && this.flyIcon(text, spot)) cards.hideIcon(index); // the card goes blank only as its icon leaves
      cards.pick(index);
    }
    this.actions.pick(index);
  }

  /** The picked card's icon arcs from `from` to its slot, which shows its change as it lands; false when nothing flies. */
  private flyIcon(text: CardText, from: { x: number; y: number; size: number }): boolean {
    const kind = text.kind === 'spell' || text.kind === 'passive' || text.kind === 'relic' ? text.kind : null;
    const icon = text.kind === 'shrine' ? null : text.icon;
    const to = icon ? this.build?.target(kind, icon) : null;
    const art = icon && to ? (text.kind === 'evolve' ? evolvedIcon : iconSprite)(this.icons, icon, from.size) : null;
    if (!icon || !to || !art || !this.build) {
      art?.destroy();
      if (!PAPER_CARDS) uiSound('pick'); // on paper the seal's thump (cardPick.ts) is the pick's one sound
      return false;
    }
    this.build.expect(icon);
    const base = art.scale.x;
    art.position.set(from.x, from.y);
    this.top.addChild(art);
    tween(art, (p) => {
      const at = flightPoint(p, from, to, to.size / from.size);
      art.position.set(at.x, at.y);
      art.scale.set(base * at.scale);
    }, { dur: FLIGHT, delay: FLIGHT_DELAY, ease: (k) => k, onDone: () => (art.destroy(), this.build?.land()) });
    return true;
  }

  /** The hint low on the screen, under the fight (tutorialHint.ts). */
  private drawTutorial(f: UiFrame): void {
    const hint = (this.hint = tutorialHint(this.tutorial, f.w, this.keys ? this.keysReach : null, this.gatherDir));
    hint.view.position.set(f.w / 2, f.h * (this.tutorial === 'move' || this.tutorial === 'gather' ? 0.78 : 0.88));
    hint.update(this.clock);
    this.overlay.addChild(hint.view);
  }

  private pausePanel(f: UiFrame, enter: boolean): void {
    const r = this.reporting;
    const report = this.actions.report ? {
      text: r === 'busy' ? t('report.sending') : t('run.report'),
      busy: r === 'busy',
      note: r === 'sent' || r === 'failed' ? { text: t(r === 'sent' ? 'report.sent' : 'report.failed'), ok: r === 'sent' } : null,
    } : null;
    this.overlay.addChild(pausePanel(f.w, f.h, { keys: this.keys, report, confirming: this.giveUpArmed !== null }, this.actions.switches, {
      resume: () => this.setPaused(false),
      languages: () => {
        this.languages = true;
        this.relayout();
      },
      report: () => void this.sendReport(),
      giveUp: () => this.tapGiveUp(),
    }, () => this.relayout(), enter));
    if (this.languages) {
      this.overlay.addChild(languagePanel(f.w, f.h, (l) => {
        this.languages = false;
        void this.actions.setLanguage(l).then(() => this.frame && !this.view.destroyed && this.layout(this.frame));
        this.relayout();
      }, () => {
        this.languages = false;
        this.relayout();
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
    this.relayout();
  }

  /** The text box, then the send; the panel says how it went. */
  private async sendReport(): Promise<void> {
    if (!this.actions.report || this.reporting === 'busy') return;
    this.reporting = 'busy';
    this.relayout();
    const outcome = await this.actions.report();
    if (this.view.destroyed) return;
    this.reporting = outcome === 'cancelled' ? 'idle' : outcome;
    this.relayout();
  }

  private async playRevive(): Promise<void> {
    if (this.down !== 'offered' && this.down !== 'free') return;
    const was = this.down;
    this.down = 'playing';
    this.relayout();
    const paid = await this.actions.revive();
    if (this.view.destroyed) return;
    // a skipped or unfilled ad keeps the offer; a paid one closes the panel
    if (paid) this.down = null;
    else this.down = was;
    this.relayout();
  }
}
