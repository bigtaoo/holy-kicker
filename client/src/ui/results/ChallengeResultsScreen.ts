import { Container, Graphics, type Text, type Texture } from 'pixi.js';
import { topPercent, type ChallengeRunReply } from '@hk/protocol';
import { t } from '../../i18n';
import { chapterName } from '../../i18n/chapterName';
import { fasterOf } from '../../meta/weekly';
import { milestonePay, milestonesOf, type ChallengeReward } from '../../meta/challenge';
import type { ChallengeSettled } from '../challenge/challengeFlow';
import type { Tomorrow } from '../../meta/tomorrow';
import { tomorrowText } from './resultsNext';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { clockTenths } from '../hud/clearTime';
import { menuCover } from '../lobby/lobbyBars';
import { blockTop } from './ResultsScreen';
import { panelKey } from '../widgets/panelKeys';
import { ShareSpot } from '../share/sharePanel';
import type { ShareOffer } from '../share/shareOffer';
import { unlocksPart } from './resultsUnlocks';
import { reachedWave } from '../shell/run/runSummary';
import type { Screen, UiFrame } from '../layout/uiLayout';
import { COLORS } from '../widgets/colors';
import { button, buttonLabel, keyCap, playTap } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { panel } from '../widgets/panel';
import { spot } from '../layout/spots';
import { StepReveal } from './stepReveal';

// The results of a daily challenge run (docs/live-ops.md "Challenges"): the wave reached, the four
// milestones with the ones reached lit, what the counted run paid (a later run of the day is
// practice and pays nothing), the streak it made, the player's share of the board ("top N %") once
// the server answers (offline: a new best or the day's best that stands), and the hours to the next
// challenge. Under the card the rewarded "double copper" offer
// and Continue side by side at the same size, font and colour, as on the chapter results. A
// weekly run's results have no milestones and pay nothing now: a new best or the best that
// stands, the week's rank once the server answers, and that rewards come when the week ends.

export interface ChallengeResultsActions {
  double(): Promise<boolean>;
  next(): void;
  /** Copies a link that dares a friend to beat this week's best (meta/invite.ts); absent where the host has no link. */
  invite?(): Promise<boolean>;
  /** The run's share card (ui/share/), behind a button on the card's top right corner. */
  share?: ShareOffer | null;
}

type Offer = 'hidden' | 'offered' | 'playing' | 'paid';
/** The "challenge a friend" button: untouched, copying, or how the copy went. */
type Link = 'idle' | 'copying' | 'copied' | 'failed';

const CARD_W = 920;
const INNER_W = 840;
/** What a stage's line of yards takes under the wave reached. */
const YARDS_H = 64;
const BADGE_R = 66;

export class ChallengeResultsScreen implements Screen {
  readonly results = true;
  readonly view = new Container();
  private readonly shareSpot: ShareSpot;
  private frame: UiFrame | null = null;
  private offer: Offer = 'hidden';
  private reply: ChallengeRunReply | null = null;
  /** The server refused the run: its engine moved on during it. */
  private outdated = false;
  /** Not sent: the leaderboards are off in Settings. */
  private off = false;
  private left = false;
  private link: Link = 'idle';
  /** The lines rising in, the lit milestones stamping down and the copper counting up (stepReveal.ts). */
  private readonly reveal = new StepReveal();
  private row: { view: Container; lit: Container[] } | null = null;
  private copper: { text: Text; total: number; row: Container } | null = null;
  private readonly reward: ChallengeReward;
  private readonly chapter: number;
  private readonly waves: number;
  /** The challenge's waves, for the wave reached. */
  private readonly last: number;
  /** Hours until the next challenge opens. */
  private readonly hours: number;
  private readonly tomorrow: Tomorrow | null;
  /** A weekly run: the week's best waves before it. */
  private readonly weekly: { before: number; id: string; beforeTime: number | null } | undefined;
  /** A daily made up on the device: the day's best waves before it. */
  private readonly local: { before: number } | undefined;
  /** A run that cleared every wave: its time in tenths of a simulated second, as the boards count it. */
  private readonly time: number | null;
  /** The mastery ranks the daily's waves reached, shown as the chapter results show them. */
  private readonly ranks: NonNullable<ChallengeSettled['ranks']>;
  /** The stage played and its yards; null on an open field. */
  private readonly stage: ChallengeSettled['stage'] | null;

  constructor(
    run: ChallengeSettled,
    private readonly actions: ChallengeResultsActions,
    adAvailable: Promise<boolean>,
    private readonly icons: IconSheet = new Map(),
    private readonly keys = false,
    /** The lobby's baked menu courtyard (menuBackdrop) to sit on; null for the flat background. */
    private readonly backdrop: Texture | null = null,
  ) {
    this.shareSpot = new ShareSpot(actions.share, () => this.relayout());
    ({ reward: this.reward, chapter: this.chapter, waves: this.waves, last: this.last, hours: this.hours, weekly: this.weekly,
      local: this.local } = run);
    this.time = run.time ?? null;
    this.tomorrow = run.tomorrow ?? null;
    this.ranks = run.ranks ?? [];
    this.stage = run.stage ?? null;
    const reward = this.reward;
    void run.reply.then((r) => {
      if (r && !this.view.destroyed) {
        if (r === 'outdated') this.outdated = true;
        else if (r === 'off') this.off = true;
        else this.reply = r;
        this.relayout();
      }
    });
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
    back.on('pointertap', () => this.reveal.skip());
    this.view.addChild(back);
    this.reveal.reset();
    this.row = null;
    this.copper = null;

    const card = new Container();
    const body = this.body();
    const cardH = body.height + 100;
    const k = Math.min(1, (f.h - 80 - 270) / cardH);
    card.scale.set(k);
    card.position.set(f.w / 2, blockTop(f.h, k * cardH, 200) + (k * cardH) / 2);
    card.addChild(panel(CARD_W, cardH));
    body.y = -cardH / 2 + 50;
    card.addChild(body);
    this.view.addChild(card);
    const badge = this.shareSpot.badge(f.w / 2 + (k * CARD_W) / 2, card.y - (k * cardH) / 2, k);
    if (badge) this.view.addChild(badge);
    const before = this.view.children.length;
    this.buttons(f.w / 2, card.y + (k * cardH) / 2 + 130);
    this.revealIn(body, this.view.children.slice(before));
    this.shareSpot.addTo(this.view, f);
  }

  /** The card's lines in order, then the buttons; the lit milestones stamp down once their row is in. */
  private revealIn(body: Container, buttons: Container[]): void {
    const r = this.reveal;
    body.children.forEach((line, i) => {
      const at = r.rise(line, i);
      if (line === this.row?.view) this.row.lit.forEach((b, j) => r.stamp(b, at + 0.2 + j * 0.14));
      if (line === this.copper?.row) r.count(this.copper.text, this.copper.total, at + 0.1);
    });
    buttons.forEach((b, j) => r.rise(b, body.children.length + j));
    r.show();
  }

  update(dt: number): void {
    this.reveal.update(dt);
  }

  /** The card's contents, centred on x 0 with their top at y 0. */
  private body(): Container {
    const c = new Container();
    const r = this.reward;
    // a line too long for the card wraps (centred on its y) rather than shrinking below the text size
    const add = (text: string, size: number, fill: number, y: number) => {
      const l = fit(label(text, size, fill, { wordWrap: true, wordWrapWidth: INNER_W, breakWords: true }), INNER_W);
      l.y = y;
      c.addChild(l);
    };
    add(t(this.weekly ? 'weekly.title' : 'challenge.title'), 68, COLORS.saffron, 20);
    const stage = this.stage;
    const place = chapterName(this.chapter);
    add(stage ? `${t('results.stage', { n: stage.name })} · ${place}` : t('lobby.chapterTitle', { n: this.chapter, name: place }), 48,
      COLORS.dim, 95);
    // the wave reached, as every other screen names a run
    const big = label(String(reachedWave(this.waves, this.last)), 170, COLORS.text, { stroke: { color: COLORS.outline, width: 12 } });
    big.y = 230;
    c.addChild(big);
    add(t('results.waves'), 48, COLORS.dim, 340);
    // on a stage its yards have a line of their own, and what follows moves down by it
    if (stage) add(t('results.yards', { n: stage.cleared, total: stage.yards - 1 }), 48, COLORS.text, 340 + YARDS_H);
    const down = stage ? YARDS_H : 0;
    if (this.weekly) return this.weeklyBody(c, add, this.weekly, 460 + down);
    c.addChild(this.milestones(480 + down));
    // under the milestones' pay, clear of it
    let y = 680 + down;
    if (r.counted) {
      c.addChild(this.paid(y));
      if (this.offer === 'paid') {
        y += 84;
        add(t('results.doubled'), 48, COLORS.copper, y);
      }
      if (r.streak > 0) {
        y += 84;
        add(t('challenge.streak', { n: r.streak }), 48, COLORS.gold, y);
      }
    } else add(t('challenge.practiceNote'), 48, COLORS.dim, y);
    y = this.rankStrips(c, y);
    y += 100;
    const rep = this.reply;
    const local = this.local;
    if (local && !rep) {
      if (this.waves > local.before) add(t('weekly.newBest'), 56, COLORS.gold, y);
      else add(t('challenge.best', { wave: reachedWave(local.before, this.last) }), 56, COLORS.gold, y);
      y += 72;
    } else if (rep) {
      add(t('challenge.top', { n: topPercent(rep.rank, rep.total) }), 56, COLORS.gold, y);
      y += 72;
      if (rep.status === 'pending') {
        add(t('challenge.checking'), 48, COLORS.dim, y);
        y += 68;
      }
    }
    if (this.outdated) {
      // two lines, wrapped about their centre
      add(t('challenge.outdated'), 48, COLORS.dim, y + 30);
      y += 170;
    }
    y = this.offLine(add, y);
    y = this.timeLine(add, y);
    add(t('challenge.next', { h: this.hours }), 48, COLORS.text, y);
    // what else tomorrow holds, wrapped about its centre as the notes above
    if (this.tomorrow) add(tomorrowText(this.tomorrow), 48, COLORS.jade, y + 84);
    return c;
  }

  /** The rank-up strips under the line centred at `y`, as on the chapter results; the y of their last line. */
  private rankStrips(c: Container, y: number): number {
    const part = unlocksPart(this.ranks.map((r) => ({ kind: 'rank' as const, ...r })), this.icons, INNER_W);
    if (!part) return y;
    const [strips, h] = part;
    strips.y = y + 50;
    c.addChild(strips);
    return strips.y + h - 20;
  }

  /** A weekly run's lines under its waves: a new best or the best that stands, the week's rank, when rewards come. */
  private weeklyBody(c: Container, add: (text: string, size: number, fill: number, y: number) => void,
    week: { before: number; beforeTime: number | null }, y: number): Container {
    const rep = this.reply;
    const before = week.before;
    // a stage is cleared more than once in a week, so its best is a time once it is
    const fastest = this.stage ? fasterOf(week.beforeTime, this.time) : null;
    const better = this.waves > before || (fastest !== null && fastest !== week.beforeTime);
    if (better && rep?.status !== 'lower') add(t('weekly.newBest'), 60, COLORS.gold, y);
    else if (fastest !== null) add(t('weekly.bestTime', { time: clockTenths(fastest) }), 52, COLORS.text, y);
    else if (before > 0) add(t('weekly.bestStands', { wave: reachedWave(Math.max(before, this.waves), this.last) }), 52, COLORS.text, y);
    y += 100;
    if (rep && rep.rank > 0) {
      add(t('weekly.rank', { rank: rep.rank, total: rep.total }), 56, COLORS.gold, y);
      add(t('challenge.top', { n: topPercent(rep.rank, rep.total) }), 48, COLORS.dim, y + 72);
      y += 148;
      if (rep.status === 'pending') {
        add(t('challenge.checking'), 48, COLORS.dim, y);
        y += 68;
      }
    }
    if (this.outdated) {
      // two lines, wrapped about their centre
      add(t('challenge.outdated'), 48, COLORS.dim, y + 30);
      y += 170;
    }
    y = this.offLine(add, y);
    y = this.timeLine(add, y);
    add(t('weekly.after'), 48, COLORS.text, y);
    return c;
  }

  /** Why the run has no rank when the leaderboards are off, at `y`; the y under it. */
  private offLine(add: (text: string, size: number, fill: number, y: number) => void, y: number): number {
    if (!this.off) return y;
    // two lines, wrapped about their centre, as the outdated note
    add(t('results.rankOff'), 48, COLORS.dim, y + 30);
    return y + 170;
  }

  /** A cleared run's time at `y`; the y under it. */
  private timeLine(add: (text: string, size: number, fill: number, y: number) => void, y: number): number {
    if (this.time === null) return y;
    add(t('results.time', { time: clockTenths(this.time) }), 52, COLORS.text, y);
    return y + 84;
  }

  /** The four milestones as round badges, the reached ones lit jade (done), each with its copper under it. */
  private milestones(y: number): Container {
    const row = new Container();
    row.y = y;
    const list = milestonesOf(this.stage !== null);
    this.row = { view: row, lit: [] };
    list.forEach((m, i) => {
      const lit = this.waves >= m.wave;
      const b = new Container();
      b.x = (i - (list.length - 1) / 2) * 200;
      b.addChild(
        new Graphics().circle(0, 0, BADGE_R).fill(lit ? COLORS.jade : COLORS.panelLocked).stroke({ color: COLORS.outline, width: 6 }),
      );
      const n = label(String(m.wave), 60, lit ? COLORS.outline : COLORS.dim);
      const pay = label(`+${milestonePay(m, this.chapter).copper}`, 48, lit ? COLORS.copper : COLORS.dim);
      pay.y = BADGE_R + 36;
      b.addChild(n, pay);
      row.addChild(b);
      if (lit) this.row?.lit.push(b);
    });
    return row;
  }

  /** The copper (doubled once the ad paid) and jade the counted run paid, as icon chips. */
  private paid(y: number): Container {
    const r = this.reward;
    const row = new Container();
    row.y = y;
    const chip = (icon: string, text: string, fill: number): [Container, Text] => {
      const c = new Container();
      const s = iconSprite(this.icons, icon, 80);
      const l = label(text, 60, fill, { stroke: { color: COLORS.outline, width: 8 } });
      l.anchor.set(0, 0.5);
      l.x = 50;
      if (s) c.addChild(s);
      c.addChild(l);
      return [c, l];
    };
    const total = this.offer === 'paid' ? 2 * r.copper : r.copper;
    const [coins, count] = chip('copper', `+${total}`, COLORS.copper);
    const chips = [coins];
    // the count counts up as the row comes in
    this.copper = { text: count, total, row };
    if (r.jade > 0) chips.push(chip('jade', `+${r.jade}`, COLORS.jade)[0]);
    let x = 0;
    for (const ch of chips) {
      ch.x = x + 40;
      x += ch.width + 60;
      row.addChild(ch);
    }
    row.pivot.x = (x - 60) / 2;
    return row;
  }

  /** The ad offer and Continue side by side, a weekly's "challenge a friend" and Continue, or Continue alone. */
  private buttons(x: number, y: number): void {
    const busy = this.offer === 'playing';
    if (!busy && this.offer !== 'offered' && this.weekly && this.actions.invite) return this.inviteButtons(x, y);
    const pair = this.offer === 'offered' || busy;
    const w = pair ? 450 : 640;
    const adText = busy ? '…' : t('results.double');
    let size = 52;
    if (pair) {
      const probe = button(adText, w, 140, () => {}, { video: !busy, size });
      const other = button(t('common.continue'), w, 140, () => {}, { size });
      size *= Math.min(buttonLabel(probe).scale.x, buttonLabel(other).scale.x);
      probe.destroy({ children: true });
      other.destroy({ children: true });
    }
    const next = button(t('common.continue'), w, 140, () => this.leave(), { size });
    next.position.set(pair ? x + w / 2 + 10 : x, y);
    if (busy) next.eventMode = 'none';
    else if (this.keys) keyCap(next, w, 140, t('common.keyEnter'));
    this.view.addChild(spot('next', next));
    if (pair) {
      // the same size, font and colour as Continue (CrazyGames' rewarded-ad rules)
      const ad = button(adText, w, 140, () => void this.playAd(), { fill: busy ? COLORS.panelLocked : COLORS.saffron, video: !busy, size });
      ad.position.set(x - w / 2 - 10, y);
      if (busy) ad.eventMode = 'none';
      this.view.addChild(ad);
    }
  }

  /** "Challenge a friend" (its label says once the link is copied) beside Continue. */
  private inviteButtons(x: number, y: number): void {
    const w = 450;
    const text = this.link === 'copying'
      ? '…'
      : t(this.link === 'copied' ? 'weekly.linkCopied' : this.link === 'failed' ? 'weekly.linkFailed' : 'weekly.inviteButton');
    const probe = button(text, w, 140, () => {});
    const other = button(t('common.continue'), w, 140, () => {});
    const size = 52 * Math.min(buttonLabel(probe).scale.x, buttonLabel(other).scale.x);
    probe.destroy({ children: true });
    other.destroy({ children: true });
    const next = button(t('common.continue'), w, 140, () => this.leave(), { size });
    next.position.set(x + w / 2 + 10, y);
    if (this.keys) keyCap(next, w, 140, t('common.keyEnter'));
    this.view.addChild(spot('next', next));
    const share = button(text, w, 140, () => void this.copyInvite(), { fill: this.link === 'copied' ? COLORS.panelLocked : COLORS.jade,
      size });
    share.position.set(x - w / 2 - 10, y);
    if (this.link === 'copying') share.eventMode = 'none';
    this.view.addChild(spot('invite', share));
  }

  private async copyInvite(): Promise<void> {
    if (this.link === 'copying' || !this.actions.invite) return;
    this.link = 'copying';
    this.relayout();
    this.link = (await this.actions.invite()) ? 'copied' : 'failed';
    this.relayout();
  }

  /** Enter or Escape continues. */
  key(code: string, repeat: boolean): void {
    if (this.shareSpot.key(code, repeat)) return;
    const k = panelKey(code, repeat);
    if (!this.keys || !k || k === 'pause' || this.offer === 'playing') return;
    // the first key shows the card whole; only a key on a card already shown acts
    if (!this.reveal.done) return this.reveal.skip();
    playTap();
    this.leave();
  }

  /** Continue, once (a second tap while the interstitial loads does nothing). */
  private leave(): void {
    if (this.left) return;
    this.left = true;
    this.actions.next();
  }

  destroy(): void {
    this.view.destroy({ children: true });
  }

  private relayout(): void {
    if (this.frame && !this.view.destroyed) this.layout(this.frame);
  }

  private async playAd(): Promise<void> {
    if (this.offer !== 'offered') return;
    this.offer = 'playing';
    this.relayout();
    const paid = await this.actions.double();
    this.offer = paid ? 'paid' : 'offered';
    this.relayout();
  }
}
