import { endlessRun, type SimState } from '@hk/engine';
import { LIMITS, ranks, type BoardName, type Challenge, type PropValue } from '@hk/protocol';
import { BALANCE } from '../../../meta/balance';
import { isTrialRun } from '../../../meta/trialRun';
import type { RunResult } from '../../../net/backend';
import { stageEndProps, stageFields } from '../../../net/stageProps';
import { clearedWaves, runSummary } from './runSummary';

// What an ended run counts for (runFlow.ts settle), pure: what `run_end` tracks, whether the run
// goes to its chapter board and with which name, why a run that counted is on none, and what a
// challenge run hands its settle (meta/challenge.ts, meta/weekly.ts via ChallengeFlow). Whether a
// run that is sent arrives (the boards' switch, the outbox) is the Backend's business.

/** How the run ended and what the shell knows around it. */
export interface RunEndInput {
  s: SimState;
  chapter: number;
  hard: boolean;
  kills: number;
  /** No dev switch bent the rules (game/scene.ts rankedRun). */
  ranked: boolean;
  /** The challenge of the run, null for a chapter run. */
  challenge: Challenge | null;
  /** The name the player's runs go out with (PlayerName.board); null keeps them off the boards. */
  name: BoardName | null;
  /** The player is on the boards at all (PlayerName.ranked): not a portal guest. */
  named: boolean;
  /** A backend is there to send to. */
  online: boolean;
  /** What felled the hero, for a lost run. */
  cause?: string | null;
  /** The run's build fields (net/leaveProps.ts runBuild). */
  build: Record<string, PropValue>;
}

export interface RunEnd {
  /** The run as the backend counts it, with no name. */
  run: RunResult;
  /** The `run_end` event's fields. */
  track: Record<string, PropValue>;
  /** The waves it fully cleared. */
  waves: number;
  /** A full chapter run under the normal rules: on its board and timed. */
  counted: boolean;
  /** The entry of the run's board (its chapter's, its chapter's stages' or the arena's), with its name; null when none is sent. */
  board: RunResult | null;
  /** Why a counted run has no rank: a portal guest. */
  note: 'guest' | null;
  /** A challenge run's settle: the run with its name, and whether it may go to the board. */
  challenge: { run: RunResult; ranked: boolean } | null;
}

/** Whether the server takes the run's time for its wave (rules.ts checkRun): a give-up in its first seconds is not. */
function plausible(run: Pick<RunResult, 'wave' | 'tenths'>): boolean {
  return run.tenths >= run.wave * LIMITS.minSecondsPerWave * 10;
}

export function runEnd(i: RunEndInput): RunEnd {
  const { s, challenge: c } = i;
  const plain = runSummary(s, i.chapter, i.hard, i.kills);
  // a stage run's stage, yards and doors; an open-field run gains nothing
  const run = { ...plain, ...stageFields(s) };
  // a season trial's (meta/trialRun.ts) is on no board, nor timed
  const trial = isTrialRun(s.config);
  const track = {
    ...plain,
    ...stageEndProps(s),
    waves: s.config.waves,
    ...i.build,
    gaveUp: s.outcome === 'playing',
    ...(s.outcome === 'lost' && i.cause ? { cause: i.cause } : {}),
    ...(c && { challenge: c.id }),
    ...(trial && { trial }),
  };
  // a run shorter than the chapter (an experiment's first run) is never on a board, nor timed;
  // a challenge's is on its own (a daily's 20 waves)
  const counted = i.ranked && !c && !trial && s.config.waves === BALANCE.waves;
  // an arena run (meta/arena.ts) goes to the arena's board, one on the endless yard to that yard's: never counted as a chapter's
  const arena: Record<string, true> | null = s.config.arena ? { arena: true } : endlessRun(s.config) ? { endless: true } : null;
  // a stage run is never counted as an open-field one; its chapter's stage board takes a won last stage only
  const staged = run.stage !== undefined && !c && !trial && ranks(run);
  const boarded = counted || (i.ranked && (arena !== null || staged));
  const name = (boarded || (i.ranked && c)) && plausible(run) ? i.name : null;
  // a portal guest is told why the run is on no board
  const note = boarded && i.online && !i.named ? 'guest' : null;
  return {
    run: { ...run, ...arena },
    track: { ...track, ...arena },
    waves: clearedWaves(s),
    counted,
    note,
    board: boarded && name ? { ...run, ...name, ...arena } : null,
    challenge: c ? { run: { ...run, ...name }, ranked: !!name } : null,
  };
}
