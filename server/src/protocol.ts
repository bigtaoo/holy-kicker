// The wire format between the game and its backend (server/README.md), shared as source by the
// client (`@hk/protocol`) and the server, so both sides agree on names and limits. Pure: no Node or
// browser APIs. This file holds what every part shares (the hosts, the limits from limits.ts, a replay); each subject
// has its module, re-exported below: analytics events (eventWire.ts, perfWire.ts, runWire.ts),
// leaderboards (boardWire.ts), stage runs (stageWire.ts), problem reports and collected replays (reportWire.ts), challenges
// (challengeWire.ts), cloud saves (cloudWire.ts), the operator's levers (opsWire.ts).

/** Hosts the game ships on. */
export const HOSTS = ['web', 'crazygames', 'poki', 'playgama', 'gamedistribution', 'wechat', 'ios'] as const;
export type Host = (typeof HOSTS)[number];

export { LIMITS } from './limits';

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
export * from './stageWire';
