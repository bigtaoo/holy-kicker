import { randomBytes } from 'node:crypto';
import type { Audience } from './audience';
import { jobOf, type Best, type ChallengeDoc, type ChallengeEntry } from './challengeDocs';
import { boardJob, type BoardDoc } from './boardDocs';
import type { Beacon, BoardName, BoardReply, BoardRow, ChallengeBoardReply, ChallengeRunReply, EventBatch, Game, GateRule, Host, PickWire,
  ReplayWire, Report, ReportSummary, RunEntry } from './protocol';
import { dayOf } from './rules';
import type { Cohort, Stats } from './stats';

// Where the backend keeps things. The routes only see this interface: mongoStore.ts is the real
// one, MemoryStore (memoryStore.ts) serves the tests and a local run without a database.

export interface Store {
  /** Keeps a checked batch received at `now` (ms); `aud` is kept on a new install. */
  addEvents(batch: EventBatch, now: number, aud?: Audience): Promise<void>;
  /**
   * Counts one anonymous load checkpoint for its day, host, build and game, and its load-time bucket
   * (protocol loadBucket) if it has one.
   */
  beacon(host: Host, step: Beacon, build: string, now: number, bucket: string | null, game?: Game): Promise<void>;
  /**
   * Takes a run for its chapter board (boardDocs.ts boardUpdate). A new best with a replay the
   * server can check waits for its re-simulation (`pending`, made `at`; settleBoardRun); one
   * without is not kept (`unverified`). The rank is where the run (or the install's standing
   * best, for `lower`) places among the shown rows: provisional until it is verified. A stage run no
   * board takes (stageWire.ts ranks) is `unranked`: nothing of it is kept, its name neither.
   */
  submitRun(run: RunEntry, tag: string, replay: ReplayWire | null, now: number): Promise<RunTaken>;
  /** Keeps the name the boards show for `tag`: a portal account's or a dice name. */
  setName(tag: string, name: BoardName, now: number): Promise<void>;
  /** The top `limit` rows of a board, and the row of `tag` (may be null). */
  board(board: string, limit: number, tag: string | null): Promise<BoardReply>;
  /**
   * The operator's numbers for one game (Holy Kicker's when not named) and one host or (null) all
   * of them, over the `days` days ending on `to` (a UTC day) or today, whichever is earlier.
   */
  /** `cohort` picks the installs of the per-install numbers (stats.ts Cohort); every one but testers when left out. */
  stats(days: number, now: number, host: Host | null, to?: string, game?: Game, cohort?: Cohort): Promise<Stats>;
  /** Keeps a problem report received at `now`; returns its id. */
  addReport(report: Report, now: number): Promise<string>;
  /** The newest `limit` reports, without their replays' commands. */
  reports(limit: number): Promise<ReportSummary[]>;
  /** One report whole, replay and all. */
  report(id: string): Promise<(Report & { id: string; at: number }) | null>;
  /**
   * Keeps an install's run for a challenge board (challengeDocs.ts challengeUpdate): a daily's
   * first (`repeat` after), a weekly's best (`lower` for one no better). A run that would rank in
   * the top RESIM_TOP waits with its replay until settleChallengeRun (`pending`); any other enters
   * at once (`ranked`).
   */
  challengeRun(entry: ChallengeEntry, now: number): Promise<Omit<ChallengeRunReply, 'tag'>>;
  /** The re-simulation's verdict on the run made at `at`: it enters the board with its pick timeline, or (null) is dropped. */
  settleChallengeRun(board: string, tag: string, at: number, picks: PickWire[] | null | 'stale'): Promise<void>;
  /** The re-simulation's verdict on the board run made at `at`: it shows on its board, or is dropped. */
  settleBoardRun(board: string, tag: string, at: number, ok: boolean | 'stale'): Promise<void>;
  /** Every run still waiting for its re-simulation, as references (to queue again after a restart). */
  pendingResims(): Promise<ResimRef[]>;
  /** The run and replay `ref` names, while its row still holds it waiting; else null. */
  resimJob(ref: ResimRef): Promise<ResimLoad | null>;
  /** The top `limit` rows of a challenge board, and the row of `tag` (pending or entered). */
  challengeBoard(board: string, limit: number, tag: string | null): Promise<ChallengeBoardReply>;
  /**
   * Deletes what is kept of one install (a player's request to erase their data): its events,
   * its install and active-day records, its board and challenge rows (by `tag`, its tagOf), its
   * name and its problem reports. Returns how many of each went; the anonymous beacons stay.
   */
  forget(install: string, tag: string): Promise<Forgotten>;
  /** The replay of `tag`'s run on a weekly board, while it is verified and in the top WATCH_TOP; else null. */
  challengeReplay(board: string, tag: string): Promise<ReplayWire | null>;
  /** Every board of the weekly `week` (one per engine version), as its tags in rank order. */
  weekRanks(week: string): Promise<string[][]>;
  /**
   * Deletes the `perf` and `anomaly` events older than PERF_KEEP_DAYS, at most once every
   * PRUNE_EVERY_DAYS (the last run is kept with the data, so a restart does not reset it).
   * Returns how many went, or null when it was not due. No other event or collection is touched.
   */
  prune(now: number): Promise<number | null>;
  /** The kill switch's rules (gate.ts), none until the operator sets some. */
  gateRules(): Promise<GateRule[]>;
  /** Adds a kill switch rule (id and time filled in) after the others: the rules after, or null when `max` are there already. */
  addGateRule(rule: GateRule, max: number): Promise<GateRule[] | null>;
  /** Takes away the kill switch rule with this id: the rules after, or null when none has it. */
  removeGateRule(id: string): Promise<GateRule[] | null>;
  /** No kill switch rules. */
  clearGateRules(now: number): Promise<void>;
  /** Resolves once the database answers a round trip (`/health`); rejects or hangs when it does not. */
  ping(): Promise<void>;
  close(): Promise<void>;
}

/** Raw perf telemetry is kept this many days (the longest window it matters in), then pruned weekly. */
export const PERF_KEEP_DAYS = 28;
export const PRUNE_EVERY_DAYS = 7;
/** The only events prune() deletes. */
export const PRUNED_EVENTS = ['perf', 'anomaly'] as const;
const DAY_MS = 86_400_000;

/** Whether a prune last run at `last` (ms; null: never) is due at `now`. */
export const pruneDue = (last: number | null, now: number) => last === null || now - last >= PRUNE_EVERY_DAYS * DAY_MS;
/** The first day prune() keeps: events received on an earlier day go. */
export const pruneKeepFrom = (now: number) => dayOf(now - PERF_KEEP_DAYS * DAY_MS);

export type { Best, ChallengeDoc, ChallengeEntry } from './challengeDocs';
export type { BoardDoc } from './boardDocs';

/** What submitRun did with a run. */
export interface RunTaken {
  board: string;
  rank: number;
  /** A new best for the install, kept and waiting for its re-simulation (`pending`); never for a run not kept. */
  best: boolean;
  status: 'pending' | 'lower' | 'unverified' | 'unranked';
  at: number;
}

/** A run waiting for its re-simulation, named but not held (its replay stays in the store until its turn). */
/** How many records of each kind Store.forget deleted (events counted one by one). */
export interface Forgotten {
  events: number;
  installs: number;
  active: number;
  boards: number;
  challenges: number;
  names: number;
  reports: number;
}

export interface ResimRef {
  kind: 'challenge' | 'board';
  board: string;
  tag: string;
  at: number;
}

/** A waiting run as the queue steps it; `what` names it in a problem report. */
export interface ResimLoad {
  run: RunEntry;
  replay: ReplayWire;
  what: string;
}

/** The references to a challenge row's and a board row's waiting runs. */
export function resimRefs(challenges: Iterable<Pick<ChallengeDoc, 'board' | 'tag' | 'at' | 'state' | 'next'>>,
  boards: Iterable<Pick<BoardDoc, 'board' | 'tag' | 'at' | 'state' | 'next'>>): ResimRef[] {
  const refs: ResimRef[] = [];
  for (const d of challenges)
    if (d.next || d.state === 'pending') refs.push({ kind: 'challenge', board: d.board, tag: d.tag, at: d.next?.at ?? d.at });
  for (const d of boards)
    if (d.next || d.state === 'pending') refs.push({ kind: 'board', board: d.board, tag: d.tag, at: d.next?.at ?? d.at });
  return refs;
}

/** The run `ref` names from its row (null: gone, or no longer waiting with that run). */
export function resimLoad(ref: ResimRef, doc: ChallengeDoc | BoardDoc | null | undefined): ResimLoad | null {
  if (!doc) return null;
  if (ref.kind === 'challenge') {
    const job = jobOf(doc as ChallengeDoc);
    return job && job.at === ref.at ? { run: job.run, replay: job.replay, what: `challenge ${job.challenge}` } : null;
  }
  const job = boardJob(doc as BoardDoc);
  return job && job.at === ref.at ? { run: job.run, replay: job.replay, what: `board ${ref.board}` } : null;
}

/** A report's id: 16 hex digits, unguessable (the reports are only for the operator anyway). */
export function reportId(): string {
  return randomBytes(8).toString('hex');
}

export function summaryOf(r: Report, id: string, at: number): ReportSummary {
  const { replay, ...rest } = r;
  return { ...rest, id, at, ticks: replay?.tick ?? 0 };
}

/** A run's name, if it carried one. */
export function runName(run: RunEntry): BoardName | null {
  return run.name ? { name: run.name } : run.dice ? { dice: run.dice } : null;
}

export function rowOf(b: Best, rank: number, names: Map<string, BoardName>): BoardRow {
  const r = b.run;
  const n = names.get(b.tag);
  return { rank, tag: b.tag, name: n && 'name' in n ? n.name : '', dice: n && 'dice' in n ? n.dice : 0, won: r.won, wave: r.wave,
    tenths: r.tenths, level: r.level, monk: r.monk, relic: r.relic };
}
