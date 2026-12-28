import type { Audience } from './audience';
import { counted, dayOffset, emptyDayZero, foldDayZero, foldProgress, retag, type Player } from './players';
import { ahead, challengeUpdate, freshDoc, settleDoc, standing, topRuns, waiting, type ChallengeDoc,
  type ChallengeEntry } from './challengeDocs';
import { boardStanding, boardUpdate, boardWaiting, holdsPlace, newBest, ownState, provisionalRank, settleBoardDoc, shown, unranked,
  type BoardDoc } from './boardDocs';
import { RESIM_TOP, WATCH_TOP, keptGame, runBoard, type Beacon, type BoardName, type BoardReply, type ChallengeBoardReply, type EventBatch,
  type Game, type GateRule, type Host, type PickWire, type ReplayWire, type Report, type ReportSummary, type RunEntry } from './protocol';
import { anomalyKey, sessionDevice, type AnomalyCount, type PerfSnap } from './perf';
import { dayOf } from './rules';
import { tallyLive, type LiveTally } from './liveStats';
import { tallyEconomy, type EconomyTally } from './economy';
import { tallyStage, type StageTally } from './stageStats';
import { ALL_INSTALLS, StatsFold, arenaEnd, inCohort, shortRun, windowOf, type BeaconCount, type Cohort, type DayCounts, type EndCount,
  type Stats } from './stats';
import { type Store, PRUNED_EVENTS, pruneDue, pruneKeepFrom, type RunTaken, type Forgotten, type ResimRef, type ResimLoad, resimRefs,
  resimLoad, reportId, summaryOf, runName, rowOf } from './store';

// The in-memory Store (store.ts): what the tests and a local run without a database talk to. It
// keeps every collection mongoStore.ts keeps, in maps, with the same rules (storeParity.test.ts).

/** In memory, for the tests and `npm run dev -w server` without HK_MONGO_URI. */
export class MemoryStore implements Store {
  readonly events: (EventBatch & { at: number })[] = [];
  readonly reportList: (Report & { id: string; at: number })[] = [];
  readonly players = new Map<string, Player>();
  /** `day/install` of every day an install sent anything. */
  private readonly active = new Set<string>();
  private readonly best = new Map<string, BoardDoc>();
  /** The boards' names by tag. */
  readonly names = new Map<string, BoardName>();
  /** Load checkpoints by `day/host/build/step/game` (game empty for the first): the count, and the counts by load-time bucket. */
  readonly beacons = new Map<string, { n: number; t: Record<string, number> }>();
  /** When prune() last ran (ms), null before the first. */
  lastPrune: number | null = null;
  /** `session/n` of every numbered event kept (ClientEvent.n). */
  private readonly seen = new Set<string>();
  /** Challenge runs by `board/tag`. */
  readonly challenges = new Map<string, ChallengeDoc>();
  /** The kill switch's rules. */
  private gate: GateRule[] = [];

  async beacon(host: Host, step: Beacon, build: string, now: number, bucket: string | null, game?: Game): Promise<void> {
    const key = `${dayOf(now)}/${host}/${build}/${step}/${keptGame(game) ?? ''}`;
    const b = this.beacons.get(key) ?? this.beacons.set(key, { n: 0, t: {} }).get(key)!;
    b.n++;
    if (bucket) b.t[bucket] = (b.t[bucket] ?? 0) + 1;
  }

  async addEvents(sent: EventBatch, now: number, aud?: Audience): Promise<void> {
    // a numbered event is kept once, even when the same batch carries it twice (Mongo's unique _id)
    const events = sent.events.filter((e) => {
      if (e.n === undefined) return true;
      const id = `${sent.session}/${e.n}`;
      if (this.seen.has(id)) return false;
      this.seen.add(id);
      return true;
    });
    if (events.length === 0) return;
    const batch = { ...sent, events };
    this.events.push({ ...batch, at: now });
    const day = dayOf(now);
    const p = this.players.get(batch.install) ??
      { _id: batch.install, first: day, host: batch.host, ...(batch.game ? { game: batch.game } : {}), build: batch.build,
        ...(aud ? { aud } : {}), back: [], d0: emptyDayZero() };
    if (p.first === day) p.d0 = foldDayZero(p.d0, batch.events);
    const key = `${day}/${batch.install}`;
    const offset = dayOffset(p.first, day);
    if (batch.events.some((e) => e.e === 'run_end')) p.progress = foldProgress(p.progress, batch.events, offset);
    if (!this.active.has(key) && counted(offset)) p.back = [...p.back, offset];
    this.active.add(key);
    this.players.set(batch.install, { ...p, ...retag(p, batch) });
  }

  private sorted(board: string): BoardDoc[] {
    // ties go to whoever got there first
    return [...this.best.values()].filter((b) => b.board === board && shown(b)).sort((a, b) => b.score - a.score || a.at - b.at);
  }

  async submitRun(run: RunEntry, tag: string, replay: ReplayWire | null, now: number): Promise<RunTaken> {
    const none = unranked(run, now);
    if (none) return none;
    const board = runBoard(run);
    const key = `${board}/${tag}`;
    const old = this.best.get(key) ?? null;
    const b = newBest(board, tag, run, now);
    const doc = boardUpdate(old, b, replay);
    if (typeof doc !== 'string') this.best.set(key, doc);
    const name = runName(run);
    if (name) await this.setName(tag, name);
    // a run not kept places nowhere: the install keeps the place it had (0: none yet)
    const placed = typeof doc === 'string' ? (old && holdsPlace(old) ? boardStanding(old) : null) : b;
    const rank = placed ? provisionalRank(placed, this.sorted(board)) : 0;
    return { board, rank, best: typeof doc !== 'string', status: typeof doc === 'string' ? doc : 'pending', at: now };
  }

  async settleBoardRun(board: string, tag: string, at: number, ok: boolean | 'stale'): Promise<void> {
    const key = `${board}/${tag}`;
    const doc = this.best.get(key);
    const next = doc && settleBoardDoc(doc, at, ok);
    if (next) this.best.set(key, next);
  }

  async pendingResims(): Promise<ResimRef[]> {
    return resimRefs([...this.challenges.values()].filter(waiting), [...this.best.values()].filter(boardWaiting));
  }

  async resimJob(ref: ResimRef): Promise<ResimLoad | null> {
    const key = `${ref.board}/${ref.tag}`;
    return resimLoad(ref, ref.kind === 'challenge' ? this.challenges.get(key) : this.best.get(key));
  }

  async board(board: string, limit: number, tag: string | null): Promise<BoardReply> {
    const all = this.sorted(board);
    const i = tag ? all.findIndex((b) => b.tag === tag) : -1;
    const rows = all.slice(0, limit).map((b, k) => rowOf(b, k + 1, this.names));
    const own = ownState(tag ? this.best.get(`${board}/${tag}`) : null);
    return { board, total: all.length, rows, mine: i >= 0 ? rowOf(all[i], i + 1, this.names) : null, ...(own ? { own } : {}) };
  }

  async setName(tag: string, name: BoardName): Promise<void> {
    this.names.set(tag, name);
  }

  async stats(days: number, now: number, host: Host | null, to?: string, game: Game = 'monk',
    cohort: Cohort = ALL_INSTALLS): Promise<Stats> {
    const today = dayOf(now);
    const list = windowOf(days, today, to);
    const fold = new StatsFold(list, today);
    const last = list[list.length - 1];
    const g = keptGame(game);
    const mine = (h: Host, of: Game | undefined) => (host === null || h === host) && of === g;
    for (const p of this.players.values()) if (mine(p.host, p.game) && inCohort(p, cohort)) fold.add(p);
    const counts: DayCounts = { active: new Map(), runs: new Map(), ended: new Map() };
    const inc = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
    for (const key of this.active) {
      const [day, install] = key.split('/');
      const p = this.players.get(install)!;
      if (day <= last && mine(p.host, p.game)) inc(counts.active, day);
    }
    const ends: EndCount[] = [];
    const snaps: PerfSnap[] = [];
    // the launch's device fields ride on its `session` event, whatever day it came
    const launches = new Map(this.events.flatMap((b) => b.events.filter((e) => e.e === 'session').map((e) => [b.session, e.p] as const)));
    const anomalies: AnomalyCount[] = [];
    const live: LiveTally = new Map();
    const economy: EconomyTally = new Map();
    const stages: StageTally = new Map();
    for (const b of this.events) {
      const day = dayOf(b.at);
      if (!mine(b.host, b.game) || day < list[0] || day > last) continue;
      const aud = this.players.get(b.install)?.aud;
      for (const e of b.events) {
        if (e.e === 'perf')
          snaps.push({ day, host: b.host, build: b.build, device: aud?.device ?? 'unknown', os: aud?.os ?? 'unknown',
            ...sessionDevice(launches.get(b.session)), p: e.p ?? {} });
        if (e.e === 'anomaly') anomalies.push({ ...anomalyKey(day, b.build, e.p ?? {}), n: 1 });
        tallyLive(live, e.e, e.p);
        tallyEconomy(economy, e.e, e.p, b.install);
        tallyStage(stages, e.e, e.p);
        if (e.e === 'run_start') inc(counts.runs, day);
        if (e.e !== 'run_end') continue;
        inc(counts.ended, day);
        const p = e.p ?? {};
        if (p.stage !== undefined) continue;
        ends.push({ chapter: Number(p.chapter) || 0, hard: p.hard === true, won: p.won === true, gaveUp: p.gaveUp === true,
          wave: Number(p.wave) || 0, short: shortRun(p.waves), arena: arenaEnd(p.waves), endless: p.endless === true,
          trial: p.trial === true, n: 1 });
      }
    }
    const beacons: BeaconCount[] = [];
    for (const [key, { n, t }] of this.beacons) {
      const [day, h, build, step, of] = key.split('/');
      if (day >= list[0] && day <= last && mine(h as Host, (of || undefined) as Game | undefined))
        beacons.push({ day, build, step, n, ...(Object.keys(t).length ? { t: { ...t } } : {}) });
    }
    return fold.result(host, game, cohort, counts, ends, beacons, snaps, anomalies, live, economy, stages);
  }

  async addReport(report: Report, now: number): Promise<string> {
    const id = reportId();
    this.reportList.push({ ...report, id, at: now });
    return id;
  }

  async reports(limit: number): Promise<ReportSummary[]> {
    return [...this.reportList].reverse().slice(0, limit).map((r) => summaryOf(r, r.id, r.at));
  }

  async report(id: string) {
    return this.reportList.find((r) => r.id === id) ?? null;
  }

  private entered(board: string): ChallengeDoc[] {
    return [...this.challenges.values()].filter((d) => d.board === board && d.state === 'entered').sort((a, b) => (ahead(a, b) ? -1 : 1));
  }

  private place(doc: ChallengeDoc): { rank: number; total: number } {
    const entered = this.entered(doc.board);
    return { rank: entered.filter((d) => ahead(d, doc)).length + 1, total: entered.length + (doc.state === 'pending' ? 1 : 0) };
  }

  async challengeRun(e: ChallengeEntry, now: number) {
    const key = `${e.board}/${e.tag}`;
    const old = this.challenges.get(key) ?? null;
    const doc = challengeUpdate(old, e, now, this.place(freshDoc(e, now)).rank <= RESIM_TOP);
    if (typeof doc === 'string') return { board: e.board, status: doc, ...this.place(standing(old!)) };
    this.challenges.set(key, doc);
    const name = runName(e.run);
    if (name) await this.setName(e.tag, name);
    return { board: e.board, status: waiting(doc) ? ('pending' as const) : ('ranked' as const), ...this.place(standing(doc)) };
  }

  async settleChallengeRun(board: string, tag: string, at: number, picks: PickWire[] | null | 'stale'): Promise<void> {
    const key = `${board}/${tag}`;
    const doc = this.challenges.get(key);
    const next = doc && settleDoc(doc, at, picks);
    if (next === null) this.challenges.delete(key);
    else if (next) this.challenges.set(key, next);
  }

  async challengeBoard(board: string, limit: number, tag: string | null): Promise<ChallengeBoardReply> {
    const entered = this.entered(board);
    const own = tag ? this.challenges.get(`${board}/${tag}`) : undefined;
    const rows = entered.slice(0, limit).map((d, k) => rowOf(d, k + 1, this.names));
    const total = entered.length + (own?.state === 'pending' ? 1 : 0);
    return { board, total, rows, mine: own ? rowOf(own, this.place(own).rank, this.names) : null, pending: own ? waiting(own) : false,
      top: topRuns(board, entered) };
  }

  async challengeReplay(board: string, tag: string): Promise<ReplayWire | null> {
    const doc = this.challenges.get(`${board}/${tag}`);
    if (!doc?.replay || doc.state !== 'entered' || !doc.verified) return null;
    return this.place(doc).rank <= WATCH_TOP ? doc.replay : null;
  }

  async weekRanks(week: string): Promise<string[][]> {
    const boards = new Set([...this.challenges.values()].map((d) => d.board).filter((b) => b.startsWith(`${week}-`)));
    return [...boards].map((b) => this.entered(b).map((d) => d.tag));
  }

  async forget(install: string, tag: string): Promise<Forgotten> {
    const n: Forgotten = { events: 0, installs: 0, active: 0, boards: 0, challenges: 0, names: 0, reports: 0 };
    // in place: a spread of a long list into splice's arguments overflows the stack
    const drop = <T>(list: T[], gone: (x: T) => boolean): number => {
      let kept = 0;
      for (const x of list) if (!gone(x)) list[kept++] = x;
      const n = list.length - kept;
      list.length = kept;
      return n;
    };
    for (const b of this.events.filter((b) => b.install === install)) {
      n.events += b.events.length;
      // as Mongo forgets the numbered events' ids with them
      for (const e of b.events) if (e.n !== undefined) this.seen.delete(`${b.session}/${e.n}`);
    }
    drop(this.events, (b) => b.install === install);
    n.installs = this.players.delete(install) ? 1 : 0;
    for (const key of this.active) {
      if (key.endsWith(`/${install}`)) {
        this.active.delete(key);
        n.active++;
      }
    }
    for (const [key, d] of this.best) {
      if (d.tag === tag) {
        this.best.delete(key);
        n.boards++;
      }
    }
    for (const [key, d] of this.challenges) {
      if (d.tag === tag) {
        this.challenges.delete(key);
        n.challenges++;
      }
    }
    n.names = this.names.delete(tag) ? 1 : 0;
    n.reports = drop(this.reportList, (r) => r.install === install);
    return n;
  }

  async prune(now: number): Promise<number | null> {
    if (!pruneDue(this.lastPrune, now)) return null;
    const keep = pruneKeepFrom(now);
    const old = (e: { e: string }) => (PRUNED_EVENTS as readonly string[]).includes(e.e);
    let n = 0;
    for (const b of this.events) {
      if (dayOf(b.at) >= keep) continue;
      const kept = b.events.filter((e) => !old(e));
      n += b.events.length - kept.length;
      b.events = kept;
    }
    this.lastPrune = now;
    return n;
  }

  async gateRules(): Promise<GateRule[]> {
    return this.gate.map((r) => ({ ...r }));
  }

  async addGateRule(rule: GateRule, max: number): Promise<GateRule[] | null> {
    if (this.gate.length >= max) return null;
    this.gate.push({ ...rule });
    return this.gateRules();
  }

  async removeGateRule(id: string): Promise<GateRule[] | null> {
    const i = this.gate.findIndex((r) => r.id === id);
    if (i < 0) return null;
    this.gate.splice(i, 1);
    return this.gateRules();
  }

  async clearGateRules(_now?: number): Promise<void> {
    this.gate = [];
  }

  async ping(): Promise<void> {}

  async close(): Promise<void> {}
}
