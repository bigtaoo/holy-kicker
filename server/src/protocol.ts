// The wire format between the game and its backend (server/README.md), shared as source by the
// client (`@hk/protocol`) and the server, so both sides agree on names and limits. Pure: no Node or
// browser APIs. This file holds what every part shares (the hosts, the limits, a replay); each subject
// has its module, re-exported below: analytics events (eventWire.ts, perfWire.ts, runWire.ts),
// leaderboards (boardWire.ts), problem reports and collected replays (reportWire.ts), challenges
// (challengeWire.ts), cloud saves (cloudWire.ts), the operator's levers (opsWire.ts).

/** Hosts the game ships on. */
export const HOSTS = ['web', 'crazygames', 'poki', 'playgama', 'gamedistribution', 'wechat', 'ios'] as const;
export type Host = (typeof HOSTS)[number];

export const LIMITS = {
  idMin: 8,
  idMax: 64,
  batchEvents: 50,
  /** Props an event may carry: raised from 20 when `perf` grew its pacing fields; a server
   *  older than that drops a `perf` with them, so the server deploys before the clients. */
  props: 40,
  propKey: 24,
  propString: 64,
  build: 32,
  locale: 16,
  /** A batch may be sent this late (ms; a phone offline for a day) or this early (clock skew). */
  late: 7 * 24 * 3600 * 1000,
  early: 24 * 3600 * 1000,
  chapters: 20,
  /** Waves a chapter has; a run can not go further. */
  waves: 50,
  /** Waves an arena run has (it never ends by them; engine ARENA.waves). */
  arenaWaves: 999,
  /** A run can not be shorter than this many seconds per wave reached, nor longer than this. */
  minSecondsPerWave: 4,
  maxSeconds: 4 * 3600,
  maxLevel: 200,
  maxKills: 1_000_000,
  /** A problem report: the player's note, the device line, and the replay. */
  reportText: 2000,
  device: 300,
  /** Numbers in a replay's packed commands (5 per kept command), and its config as JSON. */
  replayNumbers: 500_000,
  replayConfig: 8 * 1024,
  /** A report's whole body; every other request stays under 32 kB. */
  reportBytes: 3 * 1024 * 1024,
  /** A portal account's name on the boards, in characters. */
  nameMin: 2,
  nameMax: 24,
} as const;

/**
 * A replay as it goes over the wire: @hk/engine's Replay (engine/replay.ts), with the config
 * left opaque so the server does not depend on the engine.
 */
export interface ReplayWire {
  engine: number;
  config: Record<string, unknown>;
  wave: number;
  cmds: number[];
  tick: number;
  hash: number;
}

export * from './boardWire';
export * from './challengeWire';
export * from './game';
export * from './cloudWire';
export * from './eventWire';
export * from './nameCheck';
export * from './runWire';
export * from './opsWire';
export * from './perfWire';
export * from './reportWire';
