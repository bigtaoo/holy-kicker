import { techniqueOf, type SimState } from '@hk/engine';
import type { InterPlace, ReplayWire } from '@hk/protocol';
import { evolvedIn } from '../../../meta/codex';
import { runTally } from '../../../meta/taskPool';
import { runBuild } from '../../../net/leaveProps';
import { buildReview } from '../../hud/buildReview';
import type { DownInfo } from '../../hud/deathInfo';
import type { RankNote } from '../../results/resultsParts';
import { runEnd, type RunEnd } from './runEnd';
import type { SettleKit } from './runEnds';
import type { RunHost } from './runFlow';
import { runShare } from './runShare';

// What an ended run is reported and settled by, once runFlow.ts has read the run itself: the counts the
// shell keeps beside the sim, the backend told, and the kit the settling of every kind of run works with.

/** What the shell counted of the run. */
export interface RunCount {
  readonly host: RunHost;
  readonly chapter: number;
  readonly hard: boolean;
  /** Enemies, elites and bosses defeated, for the daily tasks. */
  readonly kills: number;
  readonly downs: { readonly elites: number; readonly bosses: number };
}

/** What was seen of the run while it stood. */
export interface RunSeen {
  /** What felled the hero. */
  readonly fall: DownInfo | null;
  /** For the server to check its board entry by. */
  readonly replay: ReplayWire | null;
  /** The kicks its watch saw. */
  readonly kicks: number | null;
}

/** Of a run given up from the resume screen, which no watch saw end. */
export const UNSEEN: RunSeen = { fall: null, replay: null, kicks: null };

/** Tells the backend of the run that ended in `s`: its `run_end`, and its entry where it goes on a board (never when not `ranked`). */
export function reportRun(r: RunCount, s: SimState, ranked: boolean, seen: RunSeen): { end: RunEnd; rank: Promise<RankNote> } {
  const { host: h, kills } = r;
  const build = runBuild(s, kills);
  const end = runEnd({
    s,
    chapter: r.chapter,
    hard: r.hard,
    kills,
    ranked,
    challenge: h.challenge.run,
    name: h.names.board(h.save()),
    named: h.names.ranked(),
    online: h.net.online,
    cause: seen.fall?.cause,
    build: seen.kicks === null ? build : { ...build, kicks: seen.kicks },
  });
  h.perf()?.end();
  h.net.track('run_end', end.track);
  const rank: Promise<RankNote> = end.board ? h.net.submitRun(end.board, seen.replay) : Promise.resolve(end.note);
  void h.net.flush();
  return { end, rank };
}

/** What the settling of any run needs from this one (runEnds.ts, runResults.ts, stageEnd.ts). */
export function settleKit(r: RunCount): SettleKit {
  const { host: h, chapter, kills } = r;
  return {
    host: h,
    chapter,
    hard: r.hard,
    kills,
    track: (e, p) => h.net.track(e, p),
    // the interstitial that started after the button at `at`
    inter: (at: InterPlace) => () => h.net.track('ad', { kind: 'inter', at }),
    // what the run adds to the task boards (meta/taskPool.ts): `mastery` the waves its relic's mastery counted, `chapter` a chapter run's
    tally: (s, waves, stars, mastery = 0, climbed = 0) => {
      const { relic, monk, hard } = s.config;
      const evolved = evolvedIn(s.players[0]);
      const technique = techniqueOf(s.config);
      return runTally({ waves, kills, ...r.downs, evolved: evolved.length, stars, relic, monk, hard, mastery,
        technique: technique !== null && evolved.includes(technique), chapter: climbed });
    },
    // what it offers to share (ui/share/): its card, `wave` reached, `stars` won, `invite` the weekly dare
    share: (s, run, kind, wave, stars = 0, invite = null) =>
      runShare(h, s, { kind, chapter, hard: r.hard && kind === 'chapter', wave, tenths: run.tenths, kills, stars,
        review: buildReview(s.players[0]) }, invite),
  };
}
