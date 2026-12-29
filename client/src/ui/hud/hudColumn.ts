import type { Container, Text } from 'pixi.js';
import { t } from '../../i18n';
import { clockSecs, shownSecond } from './clearTime';
import { PAPER_CARDS } from '../cards/cardDress';
import { countdownPulses } from './hudMotion';
import { stopTweens, tween } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';
import { COLORS } from '../widgets/colors';
import { label } from '../widgets/text';
import { StageStringView } from './stageStringView';
import { YardBar } from './yardBar';

const STROKE = { stroke: { color: COLORS.outline, width: 8 } };
/** The first dim line under the wave counter, and the step between the lines stacked under it. */
const FIRST_DOWN = 70;
const STEP = 60;
/** The yard's bar under the wave counter, and the room it takes from the lines below. */
const BAR_DOWN = 52;
const BAR_ROOM = 26;
/** A stage's string of beads is taller (stageStringView.ts). */
const STRING_DOWN = 62;
const STRING_ROOM = 48;

/**
 * The HUD's top-left column: the wave counter, then the run's clock (where it is shown), the
 * wave the last run fell on and the next chest's wave, each line closing up when one above hides.
 * Its values outlive the layouts that rebuild its labels. A countdown's number flips as it
 * changes, and in its last seconds (hudMotion.ts COUNTDOWN_PULSE) turns saffron and pulses.
 */
export class HudColumn {
  private wave = 0;
  private waveText: Text | null = null;
  /** The best time the clock is held against in tenths (0 for none), null when it is not shown. */
  private best: number | null = null;
  private tick = 0;
  /** The second the clock shows (-1 for none yet): its label is formatted only when it changes. */
  private second = -1;
  private timerText: Text | null = null;
  private lastFall = 0;
  private lastFallText: Text | null = null;
  /** The wave of the next chest this run can earn (0 for none). */
  private nextChest = 0;
  private goalLine: string | null = null;
  private goalText: Text | null = null;
  /** The seconds the countdown line shows (null for none), and whether it is pulsing. */
  private goalSecs: number | null = null;
  private hot = false;
  /** The yard the hero is in (0 on any run without), the run's yards and how far through this one he is in percent (null in the hall). */
  private yard = 0;
  private yards = 0;
  private yardDone: number | null = 0;
  private yardBar: YardBar | null = null;
  /** The run is a stage: its yards and hall hang on one string of beads in the bar's place. */
  private staged = false;
  private string: StageStringView | null = null;
  /** The wave counter's row (hudLayout.ts). */
  private top = 0;
  private hushed = false;
  private view: Container | null = null;

  constructor(
    /** The run's last wave; 0 for an arena run, which has none. */
    private readonly total: number,
    /** Hard mode, or a season trial (hard too): the wave counter says so. */
    private readonly hard: boolean | 'trial',
  ) {}

  /** New labels into a freshly cleared HUD view, the wave counter on row `top`. */
  layout(view: Container, top: number): void {
    this.top = top;
    const wave = (this.waveText = label('', 52, COLORS.text, STROKE));
    wave.position.set(40, top);
    const timer = (this.timerText = label('', 48, COLORS.dim, STROKE));
    const fell = (this.lastFallText = label('', 48, COLORS.dim, STROKE));
    const goal = (this.goalText = label('', 48, COLORS.gold, STROKE));
    this.hot = false;
    for (const l of [wave, timer, fell, goal]) {
      l.anchor.set(0, 0.5);
      l.x = 40;
    }
    view.addChild(wave, timer, fell, goal);
    this.second = -1;
    this.yardBar = null;
    this.string = null;
    this.view = view;
    this.refresh();
  }

  /** Wave 0 is the sandbox, which shows none of the column. */
  setWave(wave: number): void {
    this.wave = wave;
    this.refresh();
  }

  /**
   * The hero is in yard `n` of `total` (0 for a run without yards), `done` percent of the way through it, or
   * null in a stage's hall; a `stage` run shows them all on one string of beads (stageString.ts). Cheap to call
   * every frame.
   */
  setYard(n: number, total: number, done: number | null, stage = false): void {
    const hall = (done === null) !== (this.yardDone === null) || stage !== this.staged;
    this.staged = stage;
    this.yardDone = done;
    if (n !== this.yard || total !== this.yards || hall) {
      this.yard = n;
      this.yards = total;
      this.refresh();
    }
    if (done !== null) this.yardBar?.set(done);
    this.string?.set(n, total, done);
  }

  /** The run's clock against a best time in tenths (0 for the time alone); null hides it. */
  setTimer(best: number | null): void {
    this.best = best;
    this.second = -1;
    this.refresh();
  }

  /** The simulated tick the clock reads; it stops with the sim (pause, cards) and follows fast-forward. */
  setTick(tick: number): void {
    this.tick = tick;
    if (this.timerText?.visible && shownSecond(tick) !== this.second) this.timerLabel();
  }

  /**
   * A choice of cards is open: on the paper theme the lines under the counter hide, so the
   * heading over the cards (cardPanel.ts) keeps clear of the column on a phone; the clock stops anyway.
   */
  hush(on: boolean): void {
    if (on === this.hushed || !PAPER_CARDS) return;
    this.hushed = on;
    this.second = -1;
    this.refresh();
  }

  /** The wave the chapter's last run fell on; 0 hides it. */
  setLastFall(wave: number): void {
    this.lastFall = wave;
    this.refresh();
  }

  /**
   * The next chest's wave; 0 hides it. `line` stands in its place (the first run's countdowns),
   * `secs` the number it counts down.
   */
  setNextChest(wave: number, line: string | null = null, secs: number | null = null): void {
    if (wave === this.nextChest && line === this.goalLine) return;
    const ticked = secs !== null && secs !== this.goalSecs;
    this.nextChest = wave;
    this.goalLine = line;
    this.goalSecs = line === null ? null : secs;
    this.refresh();
    if (ticked) this.tickGoal(countdownPulses(secs));
  }

  /** The countdown's number changed: it flips over, and pulses big when `pulse`. */
  private tickGoal(pulse: boolean): void {
    const goal = this.goalText;
    if (!goal || motionInstant()) return;
    stopTweens(goal);
    tween(goal, (p) => {
      const s = pulse ? 1 + 0.3 * Math.sin(p * Math.PI) : 1;
      // the flip: the line folds shut and opens on the new number in the first half
      const fold = p < 0.5 ? Math.max(0.08, Math.abs(1 - 4 * p)) : 1;
      goal.scale.set(s, s * fold);
    }, { dur: pulse ? 0.4 : 0.22, ease: (k) => k });
  }

  private refresh(): void {
    const { waveText, timerText, lastFallText, goalText } = this;
    if (!waveText || !timerText || !lastFallText || !goalText) return;
    const on = this.wave > 0;
    waveText.visible = on;
    const lines = on && !this.hushed;
    // a run of several yards counts those; an arena run (no last wave) counts up alone
    waveText.text = this.yards > 1 ?
      `${this.hard === 'trial' ? `${t('trial.title')} · ` : ''}${
        t(this.yardDone === null ? 'run.hall' : 'run.yard', { n: this.yard, total: this.yards })
      }`
      : this.total === 0 ?
      t('arena.wave', { wave: this.wave })
      : this.hard === 'trial' ?
      t('trial.run', { n: this.wave })
      : t(this.hard ? 'run.hardWave' : 'run.wave', { wave: this.wave, total: this.total });
    timerText.visible = lines && this.best !== null;
    if (timerText.visible && this.second < 0) this.timerLabel();
    lastFallText.visible = lines && this.lastFall > 0;
    lastFallText.text = t('run.lastFall', { wave: this.lastFall });
    goalText.visible = lines && (this.nextChest > 0 || this.goalLine !== null);
    goalText.text = this.goalLine ??
      (this.nextChest === this.wave ? t('run.chestNow') : t('run.nextChest', { wave: this.nextChest }));
    // the last seconds burn saffron, from whatever number the line starts on and over a relayout
    const hot = this.goalSecs !== null && countdownPulses(this.goalSecs);
    if (hot !== this.hot) {
      this.hot = hot;
      goalText.style.fill = hot ? COLORS.saffron : COLORS.gold;
    }
    let y = this.top + FIRST_DOWN + this.yardRoom(this.view, on);
    for (const l of [timerText, lastFallText, goalText]) {
      l.y = y;
      if (l.visible) y += STEP;
    }
  }

  /** Hangs the yard's bar, or a stage's string, under the counter, and gives the room it takes from the lines below. */
  private yardRoom(view: Container | null, on: boolean): number {
    if (this.yard === 0 || !view) return 0;
    if (this.staged) {
      if (!this.string) {
        this.string = new StageStringView();
        this.string.view.position.set(44, this.top + STRING_DOWN);
        view.addChild(this.string.view);
      }
      this.string.view.visible = on;
      this.string.set(this.yard, this.yards, this.yardDone);
      return STRING_ROOM;
    }
    if (!this.yardBar) {
      this.yardBar = new YardBar();
      this.yardBar.view.position.set(44, this.top + BAR_DOWN);
      view.addChild(this.yardBar.view);
    }
    const bar = this.yardDone !== null;
    this.yardBar.view.visible = on && bar;
    this.yardBar.set(this.yardDone ?? 0);
    return bar ? BAR_ROOM : 0;
  }

  private timerLabel(): void {
    if (!this.timerText) return;
    this.second = shownSecond(this.tick);
    const time = clockSecs(this.second * 10);
    this.timerText.text = this.best ? t('run.timerBest', { time, best: clockSecs(this.best) }) : time;
  }
}
