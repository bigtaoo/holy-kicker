import { rowsOf } from './codes';
import type { LiveVault } from './liveVault';
import { utcDay, type CodeRow, type Game, type LiveEvent, type PropValue } from './protocol';

// The live-ops part of the operator's numbers (GET /v1/stats `live`, the /dash "Live ops" section,
// docs/retention.md): share cards sent and the launches they brought, an event's rewards claimed
// step by step, and from the live vault every gift code's uses and the event schedule. A store
// tallies the window's events by liveKeys, the same rule for the memory store and MongoDB, and
// liveOf turns the tally into rows; the route adds the vault's part (withVault).

/** The events a store tallies for live ops, and the props liveKeys reads (MongoDB groups on them). */
export const LIVE_EVENTS = ['share', 'claim', 'session'] as const;
export const LIVE_PROPS = ['from', 'to', 'kind', 'ok', 'via', 'what', 'event', 'step', 'steps'] as const;

/** How many of each kind of live-ops event, by liveKeys. */
export type LiveTally = Map<string, number>;

export interface LiveStats {
  /** Shares by where from (`card`, `weekly`, `lobby`, …), which way (`system`, `download`, `link`, …) and what (`chapter`, `arena`, …). */
  shares: { from: string; to: string; kind: string; sent: number; ok: number }[];
  /** Launches opened from a share card's link (`session` with `via: card`). */
  cardOpens: number;
  /** Per event: how many claimed each step's reward. */
  claims: { event: string; steps: { step: number; n: number }[] }[];
  /** Every gift code by group, newest first (the route adds it from the vault). */
  codes?: CodeRow[];
  /** The schedule, with whether each runs today (the route adds it from the vault). */
  events?: (LiveEvent & { on: boolean })[];
}

const str = (v: PropValue | undefined): string => (typeof v === 'string' && v !== '' ? v : '?');

/** The most steps an event's track has that a claim may name (a save keeps them as bits). */
const MAX_STEP = 31;

/**
 * The steps an event claim paid: the client sends them as `steps: "0,1"` (one claim pays every step
 * reached); `step` alone counts as one, and a claim naming neither as step 0. Steps it names that
 * are not steps (empty, odd, out of range) are not counted, rather than counted as step 0.
 */
export function claimSteps(p: Partial<Record<string, PropValue>>): number[] {
  if (p.steps === undefined && p.step === undefined) return [0];
  const raw = typeof p.steps === 'string' ? p.steps.split(',') : p.steps !== undefined ? [p.steps] : [p.step];
  const steps = raw.filter((x) => typeof x === 'number' || (typeof x === 'string' && x !== '')).map((x) => Number(x)).filter((x) => Number.isInteger(x) && x >= 0 && x <= MAX_STEP);
  return [...new Set(steps)].sort((a, b) => a - b);
}

/** The tally keys of event `e` with props `p`: one per step an event claim paid, one for a counted event, none for one live ops does not count. */
export function liveKeys(e: string, p: Partial<Record<string, PropValue>>): string[] {
  if (e === 'share') return [JSON.stringify(['share', str(p.from), str(p.to), str(p.kind), p.ok !== false])];
  if (e === 'session') return p.via === 'card' ? [JSON.stringify(['card'])] : [];
  if (e === 'claim' && p.what === 'event') return claimSteps(p).map((step) => JSON.stringify(['claim', str(p.event), step]));
  return [];
}

/** Adds `n` of event `e` to the tally. */
export function tallyLive(t: LiveTally, e: string, p: Partial<Record<string, PropValue>> | undefined, n = 1): void {
  for (const k of liveKeys(e, p ?? {})) t.set(k, (t.get(k) ?? 0) + n);
}

/** The rows of a tally. */
export function liveOf(t: LiveTally): LiveStats {
  const shares = new Map<string, LiveStats['shares'][number]>();
  const claims = new Map<string, Map<number, number>>();
  let cardOpens = 0;
  for (const [key, n] of t) {
    const [what, ...rest] = JSON.parse(key) as [string, ...(string | number | boolean)[]];
    if (what === 'card') cardOpens += n;
    else if (what === 'share') {
      const [from, to, kind, ok] = rest as [string, string, string, boolean];
      const k = `${from}/${to}/${kind}`;
      const row = shares.get(k) ?? { from, to, kind, sent: 0, ok: 0 };
      row.sent += n;
      if (ok) row.ok += n;
      shares.set(k, row);
    } else {
      const [event, step] = rest as [string, number];
      const steps = claims.get(event) ?? new Map<number, number>();
      steps.set(step, (steps.get(step) ?? 0) + n);
      claims.set(event, steps);
    }
  }
  return {
    shares: [...shares.values()].sort((a, b) => b.sent - a.sent || `${a.from}/${a.to}/${a.kind}`.localeCompare(`${b.from}/${b.to}/${b.kind}`)),
    cardOpens,
    claims: [...claims].sort(([a], [b]) => a.localeCompare(b)).map(([event, s]) => ({ event, steps: [...s].sort(([a], [b]) => a - b).map(([step, n]) => ({ step, n })) })),
  };
}

/** `live` with the vault's codes and schedule for `game` on the day of `now`; as it was when the vault cannot be read. */
export async function withVault(live: LiveStats, vault: LiveVault, game: Game, now: number): Promise<LiveStats> {
  try {
    const [docs, events] = await Promise.all([vault.codes(), vault.liveEvents()]);
    const today = utcDay(now);
    const ours = <T extends { game?: Game }>(x: T) => x.game === undefined || x.game === game;
    return {
      ...live,
      codes: rowsOf(docs.filter(ours)),
      events: events.filter(ours).map((e) => ({ ...e, on: e.from <= today && today <= e.to })),
    };
  } catch {
    return live;
  }
}
