import { Container, Graphics } from 'pixi.js';
import { BuildBar, type IconSheet } from './buildBar';
import { buildKey, type BuildSlot } from './buildSlots';
import type { Charge } from './spellCharges';
import type { Variety } from '@hk/engine';
import { panelKey } from '../widgets/panelKeys';
import type { DownInfo } from './deathInfo';
import { downPanel, type Down } from './downPanel';
import { spin } from '../widgets/spinner';
import { HudBanner, type WaveWarning } from './hudBanner';
import { HudColumn } from './hudColumn';
import { motionInstant } from '../motion/policy';
import { LEFT_HAND_SHIFT, hudRows, sideX, stripUnderBar } from './hudLayout';
import { handed } from '../layout/hands';
import { HudOffer } from './hudOffer';
import type { HandActs } from './cardActs';
import { HudPause } from './hudPause';
import { HudXp } from './hudXp';
import { HudKick } from './hudKick';
import type { Spot } from '../../game/dragStick';
import { HudVariety } from './hudVariety';
import { StageStripView, type StageStripActions } from './stageStripView';
import type { StageReward } from './stageStrip';
import type { CardText } from '../cards/cardText';
import type { StoryLine } from './story';
import type { Dir8 } from './gatherNudge';
import { hintLine, tutorialHint, type HintStep, type TutorialHint } from './tutorialHint';
import type { Screen, UiFrame } from '../layout/uiLayout';
import type { ReviveOffer, RunActions } from './runActions';
import { COLORS } from '../widgets/colors';
import { button, playTap } from '../widgets/button';

// The in-run overlay: the experience bar and level, the build strip with the spells' recharge, the wave counter,
// the fast-forward toggle, a pause button and the pause panel (hudPause.ts), a banner when a wave starts, the level-up
// cards (hudOffer.ts), and the death panel (downPanel.ts).
// Under the wave counter, the wave the last run of the chapter fell on, until this run passes it.
// The banners, the boss plate and the elite stamp are hudBanner.ts, the experience bar hudXp.ts.

export type { ReportOutcome, ReviveOffer, RunActions } from './runActions';

const BUILD_Y = 150;
/** Seconds the build strip takes to fade out of the boss bar's row, or back. */
const STRIP_FADE = 0.25;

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
  /** The Holy Kick's ring of beads. */
  private readonly kick = new HudKick();
  private readonly variety = new HudVariety();
  private buttons: { pause: Container; fast: Container } | null = null;
  private frame: UiFrame | null = null;
  /** A won stage's rewards and its two buttons; null until it is won. */
  private strip: StageStripView | null = null;
  /** The wave counter and the dim lines under it. */
  private readonly column: HudColumn;
  private wave = 0;
  /** The pause panel and what it holds. */
  private readonly pause: HudPause;
  /** The run plays fast; every run starts at normal speed. */
  private fast = false;
  private down: Down | null = null;
  /** The death panel's waiting ring, turned each frame; null when it shows none. */
  private downSpinner: Graphics | null = null;
  /** What the death panel says about the fall, and the last run's fall (0 for none shown). */
  private downInfo: DownInfo | null = null;
  /** The open level-up cards. */
  private readonly offer: HudOffer;
  /** The panel drawn last, so one pops in only as it opens. */
  private panelShown: 'pause' | 'down' | null = null;
  private build: BuildBar | null = null;
  private slots: readonly BuildSlot[] = [];
  private slotsKey = '';
  /** The first run's hint, and its animated view. */
  private tutorial: HintStep = 'done';
  /** The key code the kick's hint shows (the player's binding). */
  kickKey = 'Space';
  private gatherDir: Dir8 = 2;
  private hint: TutorialHint | null = null;
  private clock = 0;
  /** A boss's or an elite's bar shows (setBarUp). */
  private barUp = false;

  constructor(
    total: number,
    /** Hard mode, or a season trial: the wave counter says so. */
    hard: boolean | 'trial',
    private readonly actions: RunActions,
    private readonly icons: IconSheet,
    /** A desktop: the move hint shows the arrow keys. */
    private readonly keys = false,
    /** Whether the keys reach the game now: the move hint asks for a click first when they do not. */
    private readonly keysReach: () => boolean = () => true,
    /** A pad or the keys were used on this device (a touch screen too): the cards take them. */
    inputUsed: () => boolean = () => false,
  ) {
    this.column = new HudColumn(total, hard);
    this.pause = new HudPause(actions, keys, {
      redraw: () => this.relayout(),
      rebuild: () => this.frame && !this.view.destroyed && this.layout(this.frame),
      alive: () => !this.view.destroyed,
    }, icons);
    this.offer = new HudOffer({ fx: this.fx, top: this.top }, icons, () => keys || inputUsed(), () => this.build, (i) => actions.pick(i), {
      act: (a) => actions.cardAct(a),
      adReroll: actions.adReroll,
      redraw: () => this.relayout(),
    });
    this.view.addChild(this.base, this.fx, this.overlay, this.top);
  }

  layout(f: UiFrame): void {
    this.frame = f;
    this.base.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.view.position.set(f.x, f.y);
    this.view.scale.set(f.scale);
    // over the boss bar, its corner by the frame's shape; for a left hand (hands.ts) the run buttons
    // take the corner and the column moves over beside them
    const column = new Container();
    column.x = handed() === 'left' ? LEFT_HAND_SHIFT : 0;
    this.base.addChild(column);
    this.column.layout(column, hudRows(f).waveY);
    this.base.addChild(this.xp.build(f.w), this.kick.build(f, this.icons));
    this.variety.build(this.base, f);
    this.banners.relayout();
    const build = (this.build = new BuildBar(this.icons));
    build.view.position.set(f.w / 2, BUILD_Y);
    build.draw(this.slots);
    build.view.alpha = this.stripHidden() ? 0 : 1;
    build.view.visible = build.view.alpha > 0;
    this.base.addChild(build.view);
    this.setWave(this.wave);
    const pause = button('II', 120, 120, () => this.setPaused(true), { fill: COLORS.panel, size: 52, plain: true });
    pause.position.set(sideX(f, f.w - 90), hudRows(f).buttonsY);
    this.buttons = { pause, fast: this.fastButton(f) };
    this.base.addChild(pause, this.buttons.fast);
    this.drawOverlay(f);
  }

  /** The hint, banner and panels over the HUD; the pause and fast buttons hide under a panel. */
  private drawOverlay(f: UiFrame): void {
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    const paused = this.pause.shown;
    // a won stage's strip leaves nothing to pause, speed up or learn, and takes the buttons' corner
    const strip = this.strip;
    const offer = this.offer.open || strip !== null;
    if (this.buttons) this.buttons.pause.visible = this.buttons.fast.visible = !this.down && !offer;
    this.hint = null;
    this.column.hush(offer);
    if (this.tutorial !== 'done' && !paused && !this.down && !offer) this.drawTutorial(f);
    // a panel covers the middle, so a banner then waits out its time unseen
    this.banners.draw(!paused && !this.down && !offer ? this.overlay : null, f);
    this.offer.draw(f, this.overlay);
    strip?.layout(f);
    // a panel pops in when it opens, not on every redraw while it is up
    const panel = this.down ? 'down' : paused ? 'pause' : null;
    const enter = panel !== null && panel !== this.panelShown;
    this.panelShown = panel;
    if (paused) this.pause.draw(f, this.overlay, enter);
    this.downSpinner = null;
    if (this.down) {
      const panel = downPanel(f, this.down, this.downInfo, this.wave, { revive: () => void this.playRevive(),
        giveUp: () => this.actions.giveUp() }, this.icons, this.keys, enter);
      this.downSpinner = panel.spinner;
      this.overlay.addChild(panel.view);
    }
  }

  /** The run was a stage, and won: what it paid on a strip, with the way on under it. */
  showStrip(reward: StageReward, actions: StageStripActions, adAvailable?: Promise<boolean>): void {
    this.strip = new StageStripView(reward, actions, this.icons, this.keys, adAvailable);
    this.view.addChild(this.strip.view);
    if (this.frame) this.drawOverlay(this.frame);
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

  /** The yard the hero is in, of how many, and how far through it he is in percent, null for a stage's hall (hudColumn.ts). */
  setYard(n: number, total: number, done: number | null, stage = false): void {
    this.column.setYard(n, total, done, stage);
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

  /** The run's wayside trial and curses (engine 67), every frame; `bossUp` hides the trial, `kills` is what a felling one asks for. */
  setVariety(v: Variety | undefined, bossUp: boolean, kills?: number): void {
    this.variety.update(v, bossUp, this.barUp, kills);
  }

  /** The Holy Kick's charge out of `full`, every frame; undefined shows no ring. */
  setKick(charge: number | undefined, full: number): void {
    this.kick.set(this.strip ? undefined : charge, full);
  }

  /** The kick's ring on screen, for the stick (DragStick.kickAt); null while it does not show. */
  kickSpot(): Spot | null {
    return this.kick.spot();
  }

  /** A gem of `tier` was picked up: a spark off the experience bar's end. */
  gemSpark(tier: number): void {
    this.xp.spark(tier);
  }

  /**
   * The level-up or shrine cards under `title`, a hand tapping card `suggest` for a player who
   * hesitates (sooner if `soon`) and, if `tagged`, a tag on it from the start, and under them the
   * actions `hand` allows; `sub` takes the place of "Pick one" under the title. They stay until hideOffer.
   */
  showOffer(title: string, cards: CardText[], suggest = 0, tagged = false, soon = false, hand: HandActs | null = null, sub?: string): void {
    this.offer.show(title, cards, suggest, tagged, soon, hand, sub);
    // a pause that landed in the frame before the cards came up closes for real, or the run would
    // stay paused under them and the pick never step
    if (this.pause.shown) this.setPaused(false);
    this.relayout();
  }

  hideOffer(): void {
    this.offer.cards = null;
    this.relayout();
  }

  /** A banner across the middle: the wave, a boss or elite warning, around a boss its line of the story;
   * `cheer` (passing the last run's fall) under the number, `chest` that the wave just cleared earned a chest. */
  announce(wave: number, warning: WaveWarning, story: StoryLine | null = null, cheer: string | null = null, record = false,
    chest = false): void {
    this.banners.announce(wave, warning, story, cheer, record, chest);
  }

  /** One short line across the middle: a card the first run took or its player picked first, its first elite down. */
  say(line: string, under: string | null = null): void {
    this.banners.say(line, under);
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
    if (this.pause.shown) this.setPaused(false);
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

  /**
   * A boss's or an elite's bar shows: on a portrait frame the build strip fades out of the bar's row
   * (hudLayout.ts), and back in once it goes or while cards are open (a picked spell flies to its slot).
   */
  setBarUp(up: boolean): void {
    this.barUp = up;
  }

  /** A banner stands on the boss bar's place (landscape): the game keeps the bar out of it (Game.barsCovered). */
  get barCovered(): boolean {
    return this.banners.overBar;
  }

  private stripHidden(): boolean {
    return (this.barUp || this.variety.shown) && !!this.frame && stripUnderBar(this.frame) && !this.offer.open;
  }

  update(dt: number): void {
    if (this.build) {
      const hide = this.stripHidden();
      const v = this.build.view;
      v.alpha = motionInstant() ? (hide ? 0 : 1) : Math.max(0, Math.min(1, v.alpha + (hide ? -dt : dt) / STRIP_FADE));
      v.visible = v.alpha > 0;
    }
    this.build?.update(dt);
    this.xp.update(dt);
    this.kick.update(dt);
    this.clock += dt;
    if (this.downSpinner) spin(this.downSpinner, this.clock);
    this.offer.update(dt);
    this.strip?.update(dt);
    this.hint?.update(this.clock);
    if (this.pause.update(dt)) this.relayout();
    // a banner waits out the card choice and the picked card's exit
    this.offer.tick(dt);
    this.banners.update(dt, this.offer.holding, this.pause.shown || !!this.down || this.offer.open);
  }

  destroy(): void {
    this.view.destroy({ children: true });
  }

  /** The pause panel is up. */
  get pauseShown(): boolean {
    return this.pause.shown;
  }

  /** The game went to the background: opens the pause panel unless a panel is already up. */
  pauseForHost(): void {
    if (!this.pause.shown && !this.down && !this.offer.open && !this.strip) this.setPaused(true);
  }

  private relayout(): void {
    if (this.frame && !this.view.destroyed) this.drawOverlay(this.frame);
  }

  private setPaused(paused: boolean): void {
    this.pause.set(paused);
    this.relayout();
  }

  /** The fast-forward toggle left of the pause button: two arrows, lit while the run plays fast. */
  private fastButton(f: UiFrame): Container {
    const b = button('', 120, 120, () => this.setFast(!this.fast), { fill: this.fast ? COLORS.saffron : COLORS.panel });
    const ink = this.fast ? COLORS.outline : COLORS.text;
    const arrows = new Graphics();
    for (const x of [-26, 4]) arrows.poly([x, -24, x + 30, 0, x, 24]).fill(ink);
    b.addChild(arrows);
    b.position.set(sideX(f, f.w - 230), hudRows(f).buttonsY);
    b.label = 'fast';
    return b;
  }

  /**
   * The menu focus (ui/shell/focusNav.ts): the cards take the keys themselves, the pause and death panels are
   * menus, a run in play keeps the keys.
   */
  nav(): 'menu' | 'own' | 'off' {
    if (this.offer.open && !this.pause.shown && !this.down) return 'own';
    return this.pause.shown || (this.down && this.down !== 'playing') ? 'menu' : 'off';
  }

  /**
   * A key went down: the level-up cards take it while they are open; otherwise Enter revives and
   * Escape gives up on the death panel, Escape (or P) pauses and resumes, and Enter resumes.
   */
  key(code: string, repeat: boolean): void {
    if (this.strip) return this.strip.key(code, repeat);
    if (this.offer.open && !this.pause.shown && !this.down) return this.offer.key(code, repeat);
    const k = panelKey(code, repeat);
    if (!k || this.down === 'playing') return;
    const languages = this.down ? null : this.pause.languageKey(k);
    if (languages === 'ignored') return;
    if (this.down) {
      if (k === 'ok') void this.playRevive();
      else if (k === 'back') this.actions.giveUp();
      else return;
    } else if (languages === 'closed') {
      // the picker closed itself
    } else if (this.pause.shown) this.setPaused(false);
    else if (k !== 'ok') this.setPaused(true);
    else return;
    playTap();
  }

  /** The hint low on the screen, under the fight (tutorialHint.ts). */
  private drawTutorial(f: UiFrame): void {
    const hint = (this.hint = tutorialHint(this.tutorial, f.w, this.keys ? this.keysReach : null, this.gatherDir, this.kickKey));
    hint.view.position.set(f.w / 2, f.h * hintLine(this.tutorial, f.w > f.h));
    hint.update(this.clock);
    this.overlay.addChild(hint.view);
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
