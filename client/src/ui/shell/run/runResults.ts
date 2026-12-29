import type { SimState, SpellId } from '@hk/engine';
import { chapterLook } from '../../../chapterArt';
import { wornRig } from '../../../game/dyedRig';
import { BALANCE } from '../../../meta/balance';
import { evolvedIn } from '../../../meta/codex';
import { wornDye } from '../../../meta/dyes';
import { bestTime, noteTime } from '../../../meta/clearTimes';
import { eventRun } from '../../../meta/events';
import { noteFall } from '../../../meta/falls';
import type { FoeId } from '../../../meta/foes';
import { doubleCopper, settleRun, type Reward } from '../../../meta/progress';
import { lessonCards, takeLesson } from '../../../meta/techniques';
import type { SaveData } from '../../../meta/save';
import { trainNode } from '../../../meta/training';
import { lobbyWaiting, lossStep, takeStep, waitingCount } from '../../../meta/waiting';
import { afterRun } from '../../../meta/welcome';
import type { RunResult } from '../../../net/backend';
import { offered } from '../../../net/offers';
import type { InterPlace } from '@hk/protocol';
import { buildReview, type BuildReview } from '../../hud/buildReview';
import type { DownInfo } from '../../hud/deathInfo';
import { menuBackdrop } from '../../lobby/lobbyBars';
import { ResultsScreen } from '../../results/ResultsScreen';
import type { RankNote } from '../../results/resultsParts';
import type { PoseInput } from '../../results/resultsPose';
import type { ShareOffer } from '../../share/shareOffer';
import { playPath } from './pathOn';
import { dailyOffer, tomorrowFor, type SettleKit } from './runEnds';
import { reachedWave } from './runSummary';

// A chapter run's end (RunFlow.settle hands it here; the other runs' ends are in runEnds.ts): the
// payout, the clear time, the fall, the events' extras and the first run's lesson, committed before
// the results show, then the results, whose way out is the lobby, the same chapter again or the next one.

/** The chapter run that ended in `s`, as RunFlow.settle saw it. */
export interface ChapterEnd {
  readonly s: SimState;
  readonly run: RunResult;
  /** Waves fully cleared. */
  readonly waves: number;
  /** Whether the run counts for the chapter's clear time. */
  readonly counted: boolean;
  readonly rank: Promise<RankNote>;
  /** What felled the hero, if it fell. */
  readonly fall: DownInfo | null;
  /** The enemies it met, for the Codex. */
  readonly foes: FoeId[];
}

/** Pays out the chapter run `e` and shows its results. */
export function settleChapter(k: SettleKit, e: ChapterEnd): void {
  const h = k.host;
  const { s, run, waves, counted, foes } = e;
  const { chapter, hard } = k;
  const p = s.players[0];
  const won = s.outcome === 'won';
  const time = won && counted ? { tenths: run.tenths, best: bestTime(h.save(), chapter, hard) } : null;
  const timed = won && counted ? noteTime(h.save(), chapter, hard, run.tenths) : h.save();
  const { reward, save: played } = settleRun(noteFall(timed, chapter, hard, s), { chapter, hard, waves, length: s.config.waves,
    offerings: p.offerings, altars: s.ground?.altars ?? 0, wayside: s.variety?.copper, curses: s.variety?.curses.map((c) => c.wave),
    evolved: evolvedIn(p), foes, kills: k.kills, revived: p.revives < s.config.revives, lowest: p.lowest, relic: p.relicId });
  const { paid, cards } = payRun(k, s, { reward, played, waves, won });
  const share = k.share(s, run, 'chapter', reachedWave(waves, reward.intro ? waves : BALANCE.waves), won ? reward.stars : 0);
  showResults(k, { ...paid, time }, {
    waves,
    rank: e.rank,
    fall: s.outcome === 'lost' ? e.fall : null,
    cards,
    review: buildReview(p),
    share,
    pose: poseOf(k, s),
    again: () => playPath(h, chapter, 'again'),
    // a first clear's way on is the chapter it opened
    onward: reward.firstClear && (h.save().chapter !== chapter || h.save().hard !== hard)
      ? { chapter: h.save().chapter, go: () => playPath(h, h.save().chapter, 'next') }
      : null,
  });
}

/** The hero as his results pose him: the run's monk in the dye he wears. */
export function poseOf(k: SettleKit, s: SimState): PoseInput {
  const { monk } = s.players[0];
  return { rig: wornRig(k.host.art, monk, wornDye(k.host.save(), monk)?.id ?? null), won: s.outcome === 'won' };
}

/** A run settled into its reward and the save it made, `won` when it finished its chapter. */
export interface Settled {
  reward: Reward;
  played: SaveData;
  /** The waves it counted as. */
  waves: number;
  won: boolean;
}

/**
 * What a run brings beside its own pay, a chapter's and a stage's alike: the task boards, the first
 * run's gift and lesson, a running event's extras. It is all committed here, before anything shows it,
 * so closing the tab afterwards keeps it.
 */
export function payRun(k: SettleKit, s: SimState,
  { reward, played, waves, won }: Settled): { paid: Reward; cards: [SpellId, SpellId] | null } {
  const h = k.host;
  const { chapter, hard } = k;
  const after = afterRun(played, Date.now(), k.tally(s, waves, reward.stars, waves, chapter));
  const { gift } = after;
  // a running event's lanterns and a copper bounty's extra (meta/events.ts), shown with the copper the run paid
  const events = eventRun(after.save, Date.now(), { waves, hard, won, copper: reward.copper });
  // the first run's lesson: its two technique cards, the first one taken until the player taps the other
  const cards = s.config.firstRun ? lessonCards(s.players[0].spells) : null;
  const save = cards ? takeLesson(events.save, cards[0]) : events.save;
  h.commit(save);
  if (gift) h.net.track('claim', { what: 'gift', n: 0, copper: gift.copper, jade: gift.jade, drops: gift.drops.length });
  if (events.carried) h.net.track('claim', events.carried.track);
  if (reward.firstClear || reward.intro) h.portal.celebrate();
  // a chapter cleared for the first time past the first one, or in hard mode: the moment to ask for a rating (iOS)
  if (reward.firstClear && (chapter >= 2 || hard)) h.platform.gameService?.askReview();
  return {
    paid: { ...reward, copper: reward.copper + events.bonus, lanterns: events.lanterns, bounty: events.percent,
      carried: events.carried?.haul, gift, tomorrow: tomorrowFor(h, save) },
    cards,
  };
}

/** What the results show beside the reward, and where they lead. */
export interface ResultsPage {
  waves: number;
  rank: Promise<RankNote>;
  fall: DownInfo | null;
  cards: [SpellId, SpellId] | null;
  review: BuildReview | null;
  share: ShareOffer | null;
  pose: PoseInput;
  /** Starts the same chapter or stage again. */
  again: () => void;
  /** What the run opened, to go on to in place of playing again: its chapter (for the preview) and what starts it. */
  onward: { chapter: number; go: () => void; label?: 'results.nextStage' } | null;
}

/** Shows a paid run's results, a chapter's or a stage's. */
export function showResults(k: SettleKit, reward: Reward, page: ResultsPage): void {
  const h = k.host;
  const { waves, rank, fall, cards, review, share, pose, onward } = page;
  let leaving = false;
  // the interstitial sits on the break after the results (adPacing.ts: at most one every few minutes of play), never
  // inside a run, never after the first run (the tutorial) and never on Play again, which keeps the player playing
  const leave = (then: () => void, at: InterPlace | null) => {
    if (leaving) return;
    leaving = true;
    void (at && h.save().runs > 1 ? h.ads.midgame(k.inter(at)) : Promise.resolve()).then(then);
  };
  h.setScreen(new ResultsScreen(reward, waves, {
    double: async () => {
      const paid = await h.rewarded('double');
      if (paid) h.commit(doubleCopper(h.save(), reward));
      return paid;
    },
    next: (tab) => leave(() => h.showLobby(tab), 'results_lobby'),
    // a lost run's way back is the same chapter again (not the tutorial: firstRunDone is set), a first clear's the chapter it opened
    again: onward ? () => leave(onward.go, 'results_next') : reward.firstClear ? null : () => leave(page.again, null),
    onward: onward && (onward.label ?? 'results.nextChapter'),
    waiting: () => waitingCount(lobbyWaiting(h.save(), Date.now())),
    step: () => (reward.firstClear || onward ? null : lossStep(h.save())),
    upgrade: (step) =>
      leave(() => {
        const done = takeStep(h.save(), step);
        h.commit(done.save);
        for (const node of done.trained) h.net.track('buy', { item: 'train', node, spent: trainNode(node).cost, from: 'results' });
        if (step.tab === 'gear') h.net.track('buy', { item: 'merge', n: step.n, spent: done.spent, from: 'results' });
        page.again();
      }, null),
    // the challenge is the shorter run beside a chapter's fifty waves, not beside a stage
    daily: fall && !reward.stage ? dailyOffer(h, leave) : null,
    // the opened chapter's art, loaded now for its preview and the run Next chapter starts
    preview: reward.firstClear && onward ? chapterLook(h.platform, h.scene, h.art, onward.chapter).catch(() => null) : undefined,
    lesson: cards && { cards, chosen: () => h.save().technique, pick: (id) => h.commit(takeLesson(h.save(), id)) },
    review,
    share,
  }, offered(k.track, 'double', h.ads.rewardedAvailable(), reward.copper > 0), rank, fall, h.art.icons, h.device === 'desktop',
    menuBackdrop(h.app.renderer, h.art.lobby), pose));
}
