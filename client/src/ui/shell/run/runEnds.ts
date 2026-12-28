import { ARENA, endlessRun, TICK_RATE, WAVES, yardCount, type SimState } from '@hk/engine';
import { settleArena as settleArenaRun } from '../../../meta/arena';
import { countRun, evolvedIn } from '../../../meta/codex';
import { mergeFoes, type FoeId } from '../../../meta/foes';
import { noteMastery, rankUps } from '../../../meta/mastery';
import type { SaveData } from '../../../meta/save';
import type { RunTally } from '../../../meta/taskPool';
import { tomorrowOf, type Tomorrow } from '../../../meta/tomorrow';
import { recordTrial, recordTrialStage } from '../../../meta/trial';
import { afterRun } from '../../../meta/welcome';
import type { RunResult } from '../../../net/backend';
import { offered } from '../../../net/offers';
import type { InterPlace, PropValue } from '@hk/protocol';
import { t } from '../../../i18n';
import { tenthsOf } from '../../hud/clearTime';
import { stageBar } from '../../hud/stageGoal';
import { menuBackdrop } from '../../lobby/lobbyBars';
import { stageName } from '../../lobby/stagePath';
import { ArenaResultsScreen } from '../../results/ArenaResultsScreen';
import { ChallengeResultsScreen } from '../../results/ChallengeResultsScreen';
import type { ResultsActions } from '../../results/ResultsScreen';
import type { RankNote } from '../../results/resultsParts';
import type { CardKind } from '../../share/shareCard';
import type { ShareOffer } from '../../share/shareOffer';
import type { RunHost } from './runFlow';
import { clearedWaves, reachedWave } from './runSummary';
import { weeklyInvite, weeklyLink, type WeeklyLink } from './runShare';

// The ends of the runs that are not a chapter's (runResults.ts settles those): a daily or weekly
// challenge's, the season trial's and the arena's, each paid out and on to its own results.

/** What settling such a run needs from the run that ended (RunFlow.kit). */
export interface SettleKit {
  readonly host: RunHost;
  /** The run's chapter and its track. */
  readonly chapter: number;
  readonly hard: boolean;
  /** Enemies defeated in the run. */
  readonly kills: number;
  /** Reports an offer to analytics. */
  readonly track: (e: 'offer', p: Record<string, PropValue>) => void;
  /** Reports the interstitial that started after the button at `at`. */
  readonly inter: (at: InterPlace) => () => void;
  /** What the run adds to the task boards (meta/taskPool.ts). */
  readonly tally: (s: SimState, waves: number, stars: number, mastery?: number, chapter?: number) => RunTally;
  /** What the run offers to share (ui/share/). */
  readonly share: (s: SimState, run: RunResult, kind: CardKind, wave: number, stars?: number, invite?: WeeklyLink | null) => ShareOffer
    | null;
}

/** A challenge run's end: its milestones paid (the day's first run only), sent with its replay, and its own results. */
export function settleChallenge(k: SettleKit, s: SimState, run: RunResult, waves: number, ranked: boolean, foes: FoeId[]): void {
  const h = k.host;
  const settled = h.challenge.settle(h.save(), s, run, waves, k.kills, ranked);
  // the Codex keeps the enemies a challenge run met too
  const done = { ...settled, save: { ...settled.save, foes: mergeFoes(settled.save.foes, foes) } };
  // a weekly run goes on the host's own weekly board too (Playgama's)
  if (done.weekly && ranked && h.net.boardsOn) h.platform.boards?.weekly(done.weekly.id, run);
  // a daily's waves count towards the relic's mastery, a weekly's (its own loadout) not
  const mastered = done.weekly ? done.save : noteMastery(done.save, s.players[0].relicId, waves);
  const save = afterRun(mastered, Date.now(), k.tally(s, waves, 0, done.weekly ? 0 : waves)).save;
  h.commit(save);
  if (done.reward.streak) h.net.track('claim', { what: 'streak', n: done.reward.streak, jade: done.reward.streakJade });
  const tomorrow = !done.weekly && done.reward.counted ? tomorrowFor(h, save) : null;
  const at = s.yard?.stage;
  const stage = at
    ? { name: stageName(s.config.chapter, s.config.stage! - 1, false), cleared: at.cleared, yards: yardCount(s.config) }
    : undefined;
  const dare = weeklyLink(h.platform, { ...done, stage }, run.won, run.tenths);
  h.setScreen(
    new ChallengeResultsScreen({ ...done, time: run.won ? run.tenths : null, tomorrow, ranks: rankUps(done.save, mastered), stage }, {
      double: async () => {
        const paid = await h.rewarded('challenge_double');
        if (paid) h.commit({ ...h.save(), copper: h.save().copper + done.reward.copper });
        return paid;
      },
      next: () => void h.ads.midgame(k.inter('challenge_next')).then(() => h.showLobby()),
      invite: weeklyInvite(h, dare),
      share: k.share(s, run, done.weekly ? 'weekly' : 'daily', reachedWave(done.waves, done.last), 0, dare),
    }, offered(k.track, 'challenge_double', h.ads.rewardedAvailable(), done.reward.copper > 0), h.art.icons, h.device === 'desktop',
      menuBackdrop(h.app.renderer, h.art.lobby)),
  );
}

/**
 * A season trial run's end (meta/trial.ts): its best this season kept, and on to the trial's page, where
 * what it reached waits to be claimed.
 */
export function settleTrial(k: SettleKit, s: SimState, waves: number, foes: FoeId[]): void {
  const h = k.host;
  const now = Date.now();
  const save = h.save();
  const run = { kills: k.kills, evolved: evolvedIn(s.players[0]), foes };
  const played = { ...save, ...countRun(save, run) };
  const { stage } = s.config;
  // a stage counts when it is won, the open field by its waves
  const kept = stage === undefined ? recordTrial(played, now, waves) : s.outcome === 'won' ? recordTrialStage(played, now, stage) : played;
  h.commit(afterRun(kept, now, k.tally(s, waves, 0)).save);
  void h.ads.midgame(k.inter('results_lobby')).then(() => h.showLobby('trial'));
}

/** What tomorrow holds once today's daily is played, else null. */
export function tomorrowFor(h: RunHost, save: SaveData): Tomorrow | null {
  const d = h.challenge.daily(save);
  return d ? tomorrowOf(save, Date.now(), d.state === 'done', d.streak) : null;
}

/** An arena run's end: copper for the minutes survived, the best kept, and its own results. */
export function settleArena(k: SettleKit, s: SimState, run: RunResult, waves: number, rank: Promise<RankNote>, foes: FoeId[]): void {
  const h = k.host;
  const { save, reward } = settleArenaRun(h.save(), { waves: run.wave, tenths: run.tenths, kills: k.kills, evolved: evolvedIn(s.players[0]),
    foes }, endlessRun(s.config));
  h.commit(afterRun(save, Date.now(), k.tally(s, waves, 0)).save);
  h.setScreen(new ArenaResultsScreen({ wave: run.wave, tenths: run.tenths, reward }, { double: async () => {
    const paid = await h.rewarded('double');
    if (paid) h.commit({ ...h.save(), copper: h.save().copper + reward.copper });
    return paid;
  }, next: () => void h.ads.midgame(k.inter('results_lobby')).then(() => h.showLobby()),
    again: () => h.play(ARENA.chapter, undefined, 'again', 'arena'), share: k.share(s, run, 'arena', run.wave) },
    offered(k.track, 'double', h.ads.rewardedAvailable(), reward.copper > 0), rank, h.art.icons, h.device === 'desktop',
    menuBackdrop(h.app.renderer, h.art.lobby)));
}

/**
 * The end of a yard run with nothing of the save's in it (?direct&yard, a prototype's or a stage from a link): how far it
 * came, on the arena's card, with nothing paid, and again in the same mode. A stage from the lobby pays (stageEnd.ts).
 */
export function settleYard(h: RunHost, s: SimState): void {
  h.perf()?.end();
  const wave = reachedWave(clearedWaves(s), s.config.waves);
  const at = s.yard?.stage ? h.scene.stage : null;
  const yards = at && s.yard?.stage
    ? { n: s.yard.n, total: yardCount(s.config), done: stageBar(s), cleared: s.yard.stage.cleared }
    : undefined;
  const title = at
    ? t('results.stage', { n: stageName(at.chapter, at.stage - 1, !!at.hard) })
    : s.yard && s.config.yard === 'five'
    ? t('run.yard', { n: s.yard.n, total: yardCount(s.config) })
    : t('run.wave', { wave, total: s.config.waves });
  h.setScreen(new ArenaResultsScreen(
    { wave, tenths: tenthsOf(s.tick), reward: { copper: 0, before: { waves: 0, tenths: 0 }, newBest: false }, title, yards },
    { double: async () => false, next: () => h.showLobby(), again: () => h.play(s.config.chapter, undefined, 'again', 'yard') },
    Promise.resolve(false),
    Promise.resolve(null),
    h.art.icons,
    h.device === 'desktop',
    menuBackdrop(h.app.renderer, h.art.lobby),
  ));
}

/** Today's daily challenge, offered after a lost chapter run while it is still to play today. */
export function dailyOffer(h: RunHost, leave: (then: () => void, at: InterPlace | null) => void): ResultsActions['daily'] {
  const d = h.challenge.daily(h.save());
  if (!d || d.state !== 'open') return null;
  const minutes = Math.ceil((d.challenge.waves * WAVES.ticks) / TICK_RATE / 60);
  return { minutes, go: () => leave(() => h.play(d.chapter, undefined, null, d.challenge), null) };
}
