import { yardCount, type SimState } from '@hk/engine';
import type { StagePick } from '../../../game/scene';
import { BALANCE } from '../../../meta/balance';
import { evolvedIn } from '../../../meta/codex';
import type { FoeId } from '../../../meta/foes';
import { doubleCopper, runStars } from '../../../meta/progress';
import type { SaveData } from '../../../meta/save';
import { settleStage } from '../../../meta/stageSettle';
import { stageCleared, stageNumber, stageOpen, stageTrack } from '../../../meta/stages';
import { stagesLive } from '../../../meta/stagesLive';
import { offered } from '../../../net/offers';
import { tenthsOf } from '../../hud/clearTime';
import { buildReview } from '../../hud/buildReview';
import type { DownInfo } from '../../hud/deathInfo';
import { stageBar } from '../../hud/stageGoal';
import type { StageReward } from '../../hud/stageStrip';
import { stageName } from '../../lobby/stagePath';
import type { RankNote } from '../../results/resultsParts';
import { playPath } from './pathOn';
import type { SettleKit } from './runEnds';
import { payRun, poseOf, showResults, type ResultsPage } from './runResults';

// What a finished yard stage leaves behind (docs/yard-design.md section 9), called once per run by runFlow.ts:
// a stage from the lobby is paid and counted like a chapter's run (meta/stageSettle.ts, runResults.ts payRun),
// for the strip in the hall and for the results alike; one from a link (?direct&yard=8-3) keeps and pays nothing.

/** The time the run's clock runs against: the stage's best, 0 for one cleared without a time, null (no clock) before its first clear. */
export function stageBest(save: SaveData, at: StagePick): number | null {
  const n = stageNumber(at.chapter, at.stage), hard = !!at.hard;
  return stageCleared(save, n, hard) ? stageTrack(save, hard).times[n - 1] : null;
}

/** The stage run that ended in `s`, as RunFlow saw it. */
export interface StageEnd {
  readonly s: SimState;
  readonly at: StagePick;
  /** Waves of the run fully cleared, for what felled him. */
  readonly waves: number;
  readonly rank: Promise<RankNote>;
  readonly fall: DownInfo | null;
  /** The enemies it met, for the Codex. */
  readonly foes: FoeId[];
}

export interface StageOut {
  /** What a won stage's strip shows; null for a lost one. */
  strip: StageReward | null;
  /** Shows the paid stage's results; null for a link's, which has none. */
  results: (() => void) | null;
}

/** Settles the stage run `e`: a stage from the lobby is paid and kept at once, before the strip or the results show it. */
export function endStage(k: SettleKit, e: StageEnd): StageOut {
  const h = k.host;
  const { s, at } = e;
  const p = s.players[0];
  const won = s.outcome === 'won';
  const revived = p.revives < s.config.revives;
  if (!at.live) {
    const stars = runStars(won, revived, p.lowest);
    return { strip: won ? { stars, copper: 0, drops: [], chest: false } : null, results: null };
  }
  const n = stageNumber(at.chapter, at.stage);
  const before = h.save();
  const best = stageBest(before, at) ?? 0;
  const tenths = tenthsOf(s.tick);
  const cleared = s.yard?.stage?.cleared ?? 0;
  const { save, reward, waves, opens } = settleStage(before, { chapter: at.chapter, stage: at.stage, hard: at.hard, won, yards: cleared,
    lowest: p.lowest, revived, tenths, evolved: evolvedIn(p), foes: e.foes, kills: k.kills, relic: p.relicId, wayside: s.variety?.copper });
  const total = yardCount(s.config);
  // the lanterns' clear bonus is a chapter's, so its last stage's
  const { paid, cards } = payRun(k, s, { reward, played: save, waves, won: won && at.stage === BALANCE.stages.perChapter });
  const { stars, copper, drops, lanterns } = paid;
  return {
    strip: won
      ? { stars, copper, drops, lanterns, chest: paid.chests.length > 0, opens: opens || !!paid.gift || !!cards || !!paid.carried }
      : null,
    results: () =>
      showResults(k, { ...paid, time: won ? { tenths, best } : null,
        stage: { name: stageName(at.chapter, at.stage - 1, !!at.hard), n: s.yard?.n ?? 1, total, done: stageBar(s),
          cleared: won ? total - 1 : cleared } }, { waves: e.waves, rank: e.rank, fall: won ? null : e.fall, cards, review: buildReview(p),
        share: null, pose: poseOf(k, s),
        again: () => (stagesLive() ? h.play(at.chapter, undefined, 'again', 'yard') : playPath(h, at.chapter, 'again')),
        onward: won ? nextStage(k, at, n + 1) : null }),
  };
}

/**
 * The way on from a won stage: stage `n` of the path, when it is open. A stage kept from before the players were sent back
 * to the open field (meta/stagesLive.ts) leads on only to a chapter it opened, else to the lobby.
 */
function nextStage(k: SettleKit, at: StagePick, n: number): ResultsPage['onward'] {
  const h = k.host;
  if (!stageOpen(h.save(), n, !!at.hard)) return null;
  const chapter = Math.ceil(n / BALANCE.stages.perChapter);
  if (!stagesLive()) return chapter === at.chapter ? null : { chapter, go: () => playPath(h, chapter, 'next') };
  return {
    chapter,
    label: chapter === at.chapter ? 'results.nextStage' : undefined,
    go: () => {
      h.scene.stage = { ...at, chapter, stage: n - (chapter - 1) * BALANCE.stages.perChapter };
      h.play(chapter, undefined, 'next', 'yard');
    },
  };
}

/** The strip's ad that doubles the copper, by the results' own offer: what plays it and whether there is one. */
export function stripDouble(k: SettleKit, reward: StageReward): { double: () => Promise<boolean>; available: Promise<boolean> } {
  const h = k.host;
  return {
    double: async () => {
      const paid = await h.rewarded('double');
      if (paid) h.commit(doubleCopper(h.save(), reward));
      return paid;
    },
    available: reward.copper > 0 ? offered(k.track, 'double', h.ads.rewardedAvailable()) : Promise.resolve(false),
  };
}
