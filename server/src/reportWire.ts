import type { Game } from './game';
import type { Host, ReplayWire } from './protocol';

// Problem reports and collected run replays on the wire (server/README.md). Re-exported by
// protocol.ts so the client reads them as @hk/protocol.

/** A problem the player reported from the pause panel, with the run so far. */
export interface Report {
  install: string;
  host: Host;
  build: string;
  locale: string;
  game?: Game;
  /** What the player wrote (may be empty: the replay alone says something). */
  text: string;
  /** The browser's user agent or the phone's model and system. */
  device: string;
  /** Where the run was: chapter, wave, hard, monk, relic. */
  chapter: number;
  wave: number;
  replay: ReplayWire | null;
}

/** A report as the operator lists it: everything but the replay's commands. */
export interface ReportSummary extends Omit<Report, 'replay'> {
  id: string;
  at: number;
  /** Ticks the replay covers, 0 without one. */
  ticks: number;
}

/** How a collected run ended; `hidden`: the game went to the background mid-run (the run so far). */
export const REPLAY_ENDS = ['won', 'lost', 'quit', 'hidden'] as const;
export type ReplayEnd = (typeof REPLAY_ENDS)[number];

/**
 * A run's replay on its own (`POST /v1/replays`), sent only while the server collects them and
 * says so to this install (`GET /v1/replays/wanted`, replying `{ want }`): at the run's end, and
 * as the game goes to the background mid-run. A later one of the same run replaces the earlier.
 */
export interface RunReplay {
  install: string;
  host: Host;
  build: string;
  locale: string;
  game?: Game;
  /** The run's random id, made as it began: the replays of one run share it. */
  run: string;
  end: ReplayEnd;
  replay: ReplayWire;
  /** The install's experiment arms, as EventBatch `exp` (`npm run replays -- --exp=`). */
  exp?: string;
}
