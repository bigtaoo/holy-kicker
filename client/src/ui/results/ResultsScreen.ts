import { Container, Graphics, type Texture } from 'pixi.js';
import type { ChapterLook } from '../../chapterArt';
import { t } from '../../i18n';
import type { Reward, Tab } from '../../meta/progress';
import type { NextStep } from '../../meta/waiting';
import type { IconSheet } from '../hud/buildBar';
import type { DownInfo } from '../hud/deathInfo';
import { buildPage } from '../hud/buildPage';
import type { BuildReview } from '../hud/buildReview';
import { pillTabs } from '../widgets/pillTabs';
import { menuCover } from '../lobby/lobbyBars';
import { dailyPart, nextStepPart, previewPart } from './resultsNext';
import { fallPart, headerPart, rewardsPart, STAR, type Part, type RankNote } from './resultsParts';
import { newsPart } from './resultsNews';
import { ceremonyPlan, cuesBetween, type CeremonyPlan } from './resultsCeremony';
import { ResultsCeremonyView } from './resultsCeremonyView';
import { motionInstant } from '../motion/policy';
import { uiSound } from '../widgets/uiSound';
import { lessonPart, type LessonChoice } from './resultsTechnique';
import { newcomerUnlocks, unlocksPart } from './resultsUnlocks';
import { REVEAL, REVEALED, partIn } from './resultsReveal';
import { fitScale, poseSplit, rowCentres, WIDE_PAD, wideBand, widePlan } from './resultsLayout';
import { POSE_LEAST, POSE_ROOM, ResultsPose, type PoseInput } from './resultsPose';
import type { Screen, UiFrame } from '../layout/uiLayout';
import { panelKey } from '../widgets/panelKeys';
import { COLORS } from '../widgets/colors';
import { button, buttonLabel, keyCap, playTap } from '../widgets/button';
import { panel } from '../widgets/panel';
import { spot } from '../layout/spots';
import { ShareSpot } from '../share/sharePanel';
import type { ShareOffer } from '../share/shareOffer';

// Results after a run, in three zones on one card: the header (the title, the wave reached as
// one big number, a badge for the best and the leaderboard place once the server answers), after
// a lost run a strip with what felled the hero, how near the next goal came and one short tip,
// then the one step in the lobby that makes the next run go further (training the copper buys,
// else gear to merge) with a quiet button to its tab, and the rewards as icons (the copper counting up,
// the gear in tier-coloured frames, the name of the best or the one pointed at under them), what the run
// unlocked as strips (resultsUnlocks.ts), the rarer news (chests, the welcome gift) in
// short lines under them, and after a first clear the chapter it opened. The parts come in one
// after another (resultsReveal.ts); a tap shows them all. Under the card two buttons: with
// something waiting in the lobby (the count its red badges add up to, lobbyWaiting), Collect in the lobby
// leads and Play again steps back; with nothing, Play again leads and Back to lobby steps back. A
// first clear always leads with Next chapter, so a winner goes on. Until a chapter is cleared
// (Reward.newcomer) the card keeps to the title, the waves, the stars, the rewards, one unlock and
// the chapter opened, so a player who just met the game is not handed a list. With copper for
// training or merges, Play again becomes "Power up and play again" and leads: it spends the copper
// as the step points and starts the run in one tap. After a loss today's daily challenge is offered
// as a shorter run. The lower one sits beside the
// rewarded "double copper" offer at the same size, font and colour (CrazyGames' rewarded-ad rules).
// On a desktop Enter takes the first button and Escape goes to the lobby; the buttons wear their
// keys. The rewarded ad has no key: it plays only on a click. A landscape frame has one wide
// panel in the middle instead (resultsLayout.ts): the run on the left, what it brought on the
// right, the buttons in one row along its foot with the leading one at the right end. A chapter
// run past the short first one also gives its build review (hud/buildPage.ts) on a second tab of
// the card (Summary, Build), the tabs sitting on the card's top edge so the summary keeps its size.

/** How far the tabs stand up from the card's edge, clear of the title under them, and their middle's least distance from the top. */
const TABS_UP = 18;
const TABS_TOP = 48;

export interface ResultsActions {
  /** Plays the rewarded ad and pays the bonus; resolves whether it was paid. */
  double(): Promise<boolean>;
  /** To the lobby; `tab` opens it on that tab. */
  next(tab?: Tab): void;
  /** Plays the same chapter again (with `onward`: what the run opened); null where the results lead to the lobby only. */
  again: (() => void) | null;
  /** What `again` is called when it goes on to something the run opened. */
  onward?: 'results.nextChapter' | 'results.nextStage' | null;
  /** How many things wait in the lobby now, asked at each layout (doubled copper may buy training). */
  waiting(): number;
  /** The one step in the lobby that makes the next run go further (pointed to after a loss). */
  step(): NextStep | null;
  /** Takes `step` at once and plays the same chapter again ("Power up and play again"). */
  upgrade?: (step: NextStep) => void;
  /** After a loss, today's daily challenge to play instead: about how many minutes it takes and what starts it. */
  daily?: { minutes: number; go: () => void } | null;
  /** After a first clear, the chapter it opened, once its art is in (null when it fails). */
  preview?: Promise<ChapterLook | null>;
  /** After the first run, its two technique cards (resultsTechnique.ts) in the unlocks' place. */
  lesson?: LessonChoice | null;
  /** The hero's build at the run's end (the Build tab); none hides the tabs. */
  review?: BuildReview | null;
  /** The run's share card (ui/share/), behind a button on the card's top right corner; none hides it. */
  share?: ShareOffer | null;
}

type Offer = 'hidden' | 'offered' | 'playing' | 'paid';

/** Where a card `cardH` tall with `below` of buttons under it starts: the block centred, a touch high, 40 from the top at least. */
export function blockTop(frameH: number, cardH: number, below: number): number {
  return Math.max(40, (frameH - cardH - below) * 0.45);
}

const CARD_W = 920;
const INNER_W = 840;
const GAP = 30;
/** The buttons' gap in a landscape row. */
const ROW_GAP = 30;
/** The frame's margin round the landscape panel. */
const WIDE_MARGIN = 40;
/** The ad pair's label size, before it shrinks to fit; and the design minimum it may not shrink under (CLAUDE.md). */
const PAIR_SIZE = 52;
const MIN_TEXT = 48;

export class ResultsScreen implements Screen {
  readonly results = true;
  readonly view = new Container();
  private frame: UiFrame | null = null;
  private offer: Offer = 'hidden';
  private rank: RankNote = null;
  private age = 0;
  /** The parts in reveal order with where each rests, and the copper count with its part. */
  private parts: [Container, number][] = [];
  /** The stars, ribbon, coins and gear flips (resultsCeremony.ts), rebuilt with the parts; the plan stays. */
  private ceremony: ResultsCeremonyView | null = null;
  private plan: CeremonyPlan | null = null;
  private look: ChapterLook | null = null;
  /** The card's tab: the summary or the build review. */
  private tab: 'summary' | 'build' = 'summary';
  /** What Enter does: the first button's action. */
  private primary: () => void = () => this.actions.next();
  private readonly share: ShareSpot;
  /** The landscape left column's courtyard with the posed monk; null in portrait or without a rig. */
  private stage: ResultsPose | null = null;

  constructor(
    private readonly reward: Reward,
    private readonly waves: number,
    private readonly actions: ResultsActions,
    adAvailable: Promise<boolean>,
    rank: Promise<RankNote>,
    /** What felled the hero, for a lost run. */
    private readonly fall: DownInfo | null = null,
    private readonly icons: IconSheet = new Map(),
    /** A desktop: the keys work and the buttons show them. */
    private readonly keys = false,
    /** The lobby's baked menu courtyard (menuBackdrop) to sit on; null for the flat background. */
    private readonly backdrop: Texture | null = null,
    /** The run's monk and its end, posed in the landscape panel's left column (resultsPose.ts); null for none. */
    private readonly pose: PoseInput | null = null,
  ) {
    this.share = new ShareSpot(actions.share, () => this.relayout());
    // the leaderboard badge, or why the run has none, comes in when the server answers; offline or unranked runs have none
    void rank.then((r) => {
      if (r && !this.view.destroyed) {
        this.rank = r;
        this.relayout();
      }
    });
    void actions.preview?.then((look) => {
      if (look && !this.view.destroyed) {
        this.look = look;
        this.relayout();
      }
    });
    // copper 0 has nothing to double
    void adAvailable.then((ok) => {
      if (ok && reward.copper > 0 && this.offer === 'hidden' && !this.view.destroyed) {
        this.offer = 'offered';
        this.relayout();
      }
    });
  }

  layout(f: UiFrame): void {
    this.frame = f;
    this.view.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.view.position.set(f.x, f.y);
    this.view.scale.set(f.scale);
    // a tap anywhere off the buttons shows everything at once
    const back = menuCover(f, this.backdrop);
    back.on('pointertap', () => this.skip());
    this.view.addChild(back);

    const r = this.reward;
    // the zones top down, each [view, height], in two groups: the run, then what it brought; the rewards' copper counts up
    const header = headerPart(r, this.waves, this.rank, INNER_W);
    const run: Part[] = [header];
    if (this.fall) {
      run.push(fallPart(this.fall, this.waves, INNER_W, this.icons));
      const step = this.actions.step();
      if (step) run.push(nextStepPart(step, INNER_W, () => this.actions.next(step.tab)));
      const daily = this.actions.daily;
      if (daily && !r.intro) run.push(dailyPart(daily.minutes, INNER_W, daily.go));
    }
    const total = this.offer === 'paid' ? 2 * r.copper : r.copper;
    const rewards = rewardsPart(r, total, this.icons, INNER_W);
    const haul: Part[] = [rewards];
    const lesson = this.actions.lesson;
    if (lesson) haul.push(lessonPart({ ...lesson, pick: (id) => (lesson.pick(id), this.relayout()) }, this.icons, INNER_W));
    const unlocks = unlocksPart(r.newcomer ? newcomerUnlocks(r.unlocks) : r.unlocks, this.icons, INNER_W);
    if (unlocks) haul.push(unlocks);
    const news = newsPart(r, this.offer === 'paid', this.icons, INNER_W);
    if (news) haul.push(news);
    const preview = this.look && this.actions.again ? previewPart(this.look, INNER_W) : null;
    if (preview) haul.push(preview);
    // the short first run keeps its card bare
    const review = r.intro ? null : this.actions.review ?? null;
    const zones = [...run, ...haul];
    this.parts = [];
    const build = review && this.tab === 'build';
    this.stage = null;
    // a landscape frame (at least 2560 x 1440) has room for one wide panel: the run beside what it brought
    // (on the Build tab the header and the passives beside the damage rows), the buttons along its foot;
    // with the run's monk, the left column is his courtyard under the header and the right one holds the rest
    if (f.w > f.h && this.pose) {
      const right = build
        ? [buildPart(review, this.icons, 'rows'), ...(review.passives.length > 0 ? [buildPart(review, this.icons, 'passives')] : [])]
        : zones.slice(1);
      this.posed(f, header, right, !!review, this.pose);
    } else if (f.w > f.h) {
      // the chapter opened stands at the foot of the run's column, under the stars it was won with
      if (!build) this.wide(f, preview ? [...run, preview] : run, haul.filter((p) => p !== preview), !!review, preview ? 1 : 0);
      else {
        const passives = review.passives.length > 0 ? [buildPart(review, this.icons, 'passives')] : [];
        this.wide(f, [header, ...passives], [buildPart(review, this.icons, 'rows')], true);
      }
    } else this.tall(f, build ? [header, buildPart(review, this.icons)] : zones, !!review);
    // the ceremony's timing is fixed by the run (the doubled copper only changes the total it steps to)
    this.plan ??= ceremonyPlan({
      stars: header.stars ? r.stars : 0,
      record: !!header.ribbon,
      seal: !!header.seal,
      rewardsAt: zones.indexOf(rewards) * REVEAL.step,
      copper: r.copper,
      gear: rewards.tiles.length,
    });
    this.ceremony = new ResultsCeremonyView(this.plan, { ...rewards, part: rewards[0], stars: header.stars, starSize: STAR,
      ribbon: header.ribbon, seal: header.seal, total }, this.icons);
    this.share.addTo(this.view, f);
    this.update(0);
  }

  /** Portrait: the zones down one card, the buttons under it. */
  private tall(f: UiFrame, zones: Part[], tabs: boolean): void {
    const cardH = zones.reduce((n, [, h]) => n + h + GAP, 0) + 60;
    const card = new Container();
    const rows = this.actions.again ? 185 : 0;
    // a long card shrinks so the buttons stay on screen
    const below = rows + 270;
    const k = Math.min(1, (f.h - 80 - below) / cardH);
    card.scale.set(k);
    // the card and its buttons as one block, centred a little above the middle (a short card
    // otherwise floats in the top two thirds over an empty floor)
    const top = blockTop(f.h, k * cardH, below - 70);
    card.position.set(f.w / 2, top + (k * cardH) / 2);
    card.addChild(panel(CARD_W, cardH));
    let y = -cardH / 2 + 40;
    for (const [view, h] of zones) {
      view.y = y;
      card.addChild(view);
      this.parts.push([view, y]);
      y += h + GAP;
    }
    this.view.addChild(card);
    if (tabs) this.view.addChild(this.tabs(f.w / 2, card.y - (k * cardH) / 2, k));
    this.addShare(f.w / 2 + (k * CARD_W) / 2, card.y - (k * cardH) / 2, k);
    const buttons = new Container();
    this.buttons(buttons, f.w / 2, card.y + (k * cardH) / 2 + 130, false);
    this.view.addChild(buttons);
    this.parts.push([buttons, 0]);
  }

  /**
   * The card's tabs on its top edge at `x`, `edge`, half over the padding above the first part, so they
   * add no height (nor shrink the summary); a switch shows the parts at once (the ceremony played on
   * the summary). Drawn over the card, not in it: a card shrunk by `k` keeps the pills' text full size.
   */
  private tabs(x: number, edge: number, k: number): Container {
    const tabs = pillTabs([t('build.summary'), t('build.tab')], this.tab === 'build' ? 1 : 0, (i) => {
      this.tab = i === 1 ? 'build' : 'summary';
      this.skip();
      this.relayout();
    }, INNER_W * k);
    // raised off the title under them, as far as a card that starts at the frame's top keeps the pills on screen
    tabs.position.set(x, Math.max(edge - TABS_UP, Math.min(edge + 2, TABS_TOP)));
    return tabs;
  }

  /**
   * Landscape: one panel in the middle, the run on the left, what it brought on the right, the
   * buttons in a row under them. The last `late` parts of the left column come in after the right
   * one, in the order the parts stood in one stack (the ceremony's timing counts on it).
   */
  private wide(f: UiFrame, run: Part[], haul: Part[], tabs: boolean, late = 0): void {
    const plan = widePlan(INNER_W, run.map(([, h]) => h), haul.map(([, h]) => h));
    const card = new Container();
    // the tabs and the Share button stand half over the top edge: room for them above a tall panel
    const k = fitScale(plan.w, plan.h, f.w, f.h, WIDE_MARGIN);
    card.scale.set(k);
    card.position.set(f.w / 2, f.h / 2);
    const rule = { color: COLORS.outline, alpha: 0.45, width: 4 };
    card.addChild(
      panel(plan.w, plan.h),
      new Graphics()
        .moveTo(0, plan.top).lineTo(0, plan.bottom).stroke(rule)
        .moveTo(-plan.w / 2 + WIDE_PAD, plan.ruleY).lineTo(plan.w / 2 - WIDE_PAD, plan.ruleY).stroke(rule),
    );
    const place = (parts: Part[], x: number, tops: number[]) => parts.forEach(([view], i) => {
      view.position.set(x, tops[i]);
      card.addChild(view);
      this.parts.push([view, tops[i]]);
    });
    const early = run.length - late;
    place(run.slice(0, early), plan.leftX, plan.left.slice(0, early));
    place(haul, plan.rightX, plan.right);
    place(run.slice(early), plan.leftX, plan.left.slice(early));
    const buttons = new Container();
    this.buttons(buttons, 0, plan.rowY, true);
    card.addChild(buttons);
    this.parts.push([buttons, 0]);
    this.view.addChild(card);
    if (tabs) this.view.addChild(this.tabs(f.w / 2, f.h / 2 - (k * plan.h) / 2, k));
    // with tabs, on the panel's top edge by them: inside, it covered the build page's Kills head
    this.addShare(f.w / 2 + (k * plan.w) / 2, f.h / 2 - (k * plan.h) / 2, k, tabs);
  }

  /**
   * Landscape with the run's monk: the header over his courtyard heads the left column, the other parts
   * go down the right one in their order, as many as fit the frame unshrunk; the last that do not stand
   * under the courtyard (poseSplit), revealed after the right column, so the order holds.
   */
  private posed(f: UiFrame, header: Part, rest: Part[], tabs: boolean, pose: PoseInput): void {
    const band = wideBand(f.h, WIDE_MARGIN);
    const { keep, stageH } = poseSplit(header[1], rest.map(([, h]) => h), band, POSE_LEAST, POSE_ROOM);
    this.stage = new ResultsPose(pose, INNER_W, stageH);
    const cut = rest.length - keep;
    this.wide(f, [[this.stage.view, stageH], ...rest.slice(cut)], rest.slice(0, cut), tabs, keep);
    // the header stands over the sky, revealed first as before; the courtyard is the panel's own picture
    const [view] = header;
    this.parts[0] = [view, 0];
    this.stage.view.addChild(view);
  }

  /** The Share button in the card's top right corner at `x`, `y` (`onEdge`: on the card's top edge). */
  private addShare(x: number, y: number, k: number, onEdge = false): void {
    const b = this.share.badge(x, y, k, onEdge);
    if (b) this.view.addChild(b);
  }

  /**
   * The leading button over the second (or one alone), the second beside the ad offer, from `y`
   * down; in a `row` (landscape) all of them side by side centred on `x`, the leading one last.
   */
  private buttons(c: Container, x: number, y: number, row: boolean): void {
    const busy = this.offer === 'playing';
    const n = this.actions.waiting();
    const lobby = { text: n > 0 ? t('results.collect', { n }) : t('results.lobby'), act: () => this.actions.next() };
    const { again, onward = this.reward.firstClear ? 'results.nextChapter' : null } = this.actions;
    // the short first run's way on is the full chapter, named as its goal
    // a run of the same chapter again with copper to spend powers up first in the same tap
    const step = again && !this.reward.intro && !onward && this.actions.upgrade ? this.actions.step() : null;
    const upgrade = this.actions.upgrade;
    const replay = again && (step && upgrade
      ? { text: t('results.powerAgain'), act: () => upgrade(step) }
      : { text: this.reward.intro ? t('results.introGo', { n: 1 }) : t(onward ?? 'results.again'), act: again });
    // a first clear goes on, as does a power-up; a loss with something else to collect leads there, else straight back in
    const rows = !replay ? [lobby] : onward || n === 0 || step ? [replay, lobby] : [lobby, replay];
    this.primary = rows[0].act;
    // the buttons left to right as a row sets them, [view, width]
    const line: [Container, number][] = [];
    let first: Container | null = null;
    if (rows.length === 2) {
      first = button(rows[0].text, 640, 150, rows[0].act, { fill: COLORS.saffron });
      first.position.set(x, y);
      if (busy) first.eventMode = 'none';
      else if (this.keys) keyCap(first, 640, 150, t('common.keyEnter'));
      c.addChild(rows[0] === lobby ? spot('lobby', first) : first);
      y += 185;
    }
    const last = rows[rows.length - 1];
    // under a leading button, the second (and the ad offer, which matches it) step back
    const fill = rows.length === 2 ? COLORS.panelLocked : COLORS.saffron;
    const pair = this.offer === 'offered' || this.offer === 'playing';
    // the pair spans the card's width, so the ad's label (beside its badge) keeps a readable size
    const w = pair ? 450 : 640;
    const adText = busy ? '…' : t('results.double');
    // beside the ad under Power up, Collect's long label would shrink both; Lobby says the same there
    let lastText = pair && step && last === lobby ? t('results.lobby') : last.text;
    // the pair share one font size: the size at which the longer label (with the ad's badge) fits
    const pairSize = (text: string): number => {
      const probe = button(adText, w, 140, () => {}, { video: !busy, size: PAIR_SIZE });
      const other = button(text, w, 140, () => {}, { size: PAIR_SIZE });
      const k = Math.min(buttonLabel(probe).scale.x, buttonLabel(other).scale.x);
      probe.destroy({ children: true });
      other.destroy({ children: true });
      return PAIR_SIZE * k;
    };
    let size = pair ? pairSize(lastText) : PAIR_SIZE;
    // a Collect too long to keep both at the design minimum says Lobby instead, which collects the same
    if (pair && size < MIN_TEXT && last === lobby && lastText !== t('results.lobby')) {
      lastText = t('results.lobby');
      size = pairSize(lastText);
    }
    const second = button(lastText, w, 140, last.act, { fill, size });
    second.position.set(pair ? x + w / 2 + 10 : x, y);
    if (busy) second.eventMode = 'none';
    // Escape is the lobby's key; Play again under Collect has none
    else if (this.keys && (rows.length === 1 || last === lobby))
      keyCap(second, w, 140, t(rows.length === 1 ? 'common.keyEnter' : 'common.keyEsc'));
    c.addChild(last === lobby ? spot('lobby', second) : second);
    if (pair) {
      // the same size, font and colour as its neighbour (CrazyGames' rewarded-ad rules)
      const ad = button(adText, w, 140, () => void this.playAd(), { fill: busy ? COLORS.panelLocked : fill, video: !busy, size });
      ad.position.set(x - w / 2 - 10, y);
      if (busy) ad.eventMode = 'none';
      c.addChild(ad);
      line.push([ad, w]);
    }
    line.push([second, w]);
    if (!row) return;
    // one row along the panel's foot: the ones that step back, then the leading one at the right end
    if (first) line.push([first, 640]);
    const xs = rowCentres(line.map(([, bw]) => bw), ROW_GAP);
    line.forEach(([b], i) => b.position.set(x + xs[i], first ? y - 185 : y));
  }

  update(dt: number): void {
    const from = this.age;
    this.age += dt;
    // ?still and reduced motion show the end at once (the keys still count the real age)
    const age = motionInstant() ? REVEALED : this.age;
    for (const [i, [view, rest]] of this.parts.entries()) {
      const k = partIn(age, i);
      view.alpha = k;
      view.y = rest + (1 - k) * REVEAL.rise;
    }
    this.ceremony?.set(age);
    this.stage?.update(dt);
    // a skip jumps the age between frames, so the beats it passes stay silent
    if (this.plan && dt > 0 && age === this.age) { for (const cue of cuesBetween(this.plan, from, this.age)) uiSound(cue); }
  }

  /**
   * Enter: the first key press while the parts or the ceremony come in shows them all, the next takes the
   * first button; Escape goes to the lobby.
   */
  key(code: string, repeat: boolean): void {
    if (this.share.key(code, repeat)) return;
    const k = panelKey(code, repeat);
    if (!this.keys || !k || k === 'pause' || this.offer === 'playing') return;
    if (k === 'ok' && this.age < REVEALED && (partIn(this.age, this.parts.length - 1) < 1 || this.age < (this.plan?.end ?? 0)))
      return this.skip();
    playTap();
    if (k === 'ok') this.primary();
    else this.actions.next();
  }

  destroy(): void {
    this.view.destroy({ children: true });
  }

  private skip(): void {
    this.age = Math.max(this.age, REVEALED);
  }

  private relayout(): void {
    if (this.frame && !this.view.destroyed) this.layout(this.frame);
  }

  private async playAd(): Promise<void> {
    if (this.offer !== 'offered') return;
    this.offer = 'playing';
    this.relayout();
    const paid = await this.actions.double();
    // a skipped or unfilled ad keeps the offer, so the player can try once more
    this.offer = paid ? 'paid' : 'offered';
    this.relayout();
  }
}

/** The build review as a part (`only` its damage rows or its passives, for a landscape column). */
function buildPart(review: BuildReview, icons: IconSheet, only?: 'rows' | 'passives'): Part {
  const page = buildPage(review, icons, INNER_W, only);
  return [page.view, page.height];
}
