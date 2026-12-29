import type { Collection, ObjectId } from 'mongodb';
import { dayAfter, type Player } from './players';
import { DYE_COPPER_FROM, keptGame, type Game, type Host, type PropValue } from './protocol';
import { anomalyKey, sessionDevice, type AnomalyCount, type PerfSnap } from './perf';
import { dayOf } from './rules';
import { LIVE_PROPS, tallyLive, type LiveTally } from './liveStats';
import { ECONOMY_PROPS, ECONOMY_SUMS, tallyEconomy, type EconomyTally } from './economy';
import { STAGE_PROPS, tallyStage, type StageTally } from './stageStats';
import { ALL_INSTALLS, StatsFold, arenaEnd, shortRun, windowOf, type BeaconCount, type Cohort, type DayCounts, type EndCount,
  type Stats } from './stats';

// The dashboard's numbers out of the MongoDB store (mongoStore.ts): the window's new installs streamed
// into stats.ts StatsFold, the rest counted by aggregations in the database.

export interface EventDoc {
  /** `session/n` for a numbered event (ClientEvent.n), so a batch sent twice is kept once. */
  _id?: string | ObjectId;
  at: Date;
  day: string;
  install: string;
  session: string;
  host: string;
  build: string;
  locale: string;
  game?: Game;
  e: string;
  t: Date;
  p: Record<string, PropValue>;
}

/** One per install per day it sent anything (daily actives). */
export type ActiveDoc = { _id: string; day: string; install: string; host: Host; game?: Game };
/** Anonymous load checkpoints, one counter per day, host, build, step and game. */
export type BeaconDoc = { _id: string; day: string; host: string; build: string; step: string; game?: Game; n: number;
  t?: Record<string, number> };

/** The collections the dashboard reads. */
export interface StatsSource {
  events: Collection<EventDoc>;
  installs: Collection<Player>;
  active: Collection<ActiveDoc>;
  beacons: Collection<BeaconDoc>;
}

/** Store.stats for MongoStore. */
export async function mongoStats(db: StatsSource, days: number, now: number, host: Host | null, to?: string, game: Game = 'monk',
  cohort: Cohort = ALL_INSTALLS): Promise<Stats> {
  const today = dayOf(now);
  const list = windowOf(days, today, to);
  const window = { $gte: list[0], $lte: list[list.length - 1] };
  // the first game's documents carry no `game` (game.ts keptGame)
  const g = keptGame(game);
  const mine = { ...(host ? { host } : {}), game: g ?? { $exists: false } };
  const fold = new StatsFold(list, today);
  // one small document per new install, streamed: memory stays flat however many there are
  // the same rule as stats.ts inCohort: an arm is one element of `exp`, an experiment any arm of it
  const exp = cohort.exp === null ? {} : { exp: cohort.exp.includes(':') ? cohort.exp : { $regex: `^${cohort.exp}:` } };
  const testers = cohort.testers ? {} : { tester: { $exists: false } };
  for await (const p of db.installs.find({ first: window, ...mine, ...exp, ...testers }, {
    projection: { first: 1, build: 1, aud: 1, exp: 1, back: 1, d0: 1, progress: 1 },
  })) fold.add(p);
  type Count = { _id: string; n: number };
  type Outcome = {
    _id: { chapter: unknown; hard: unknown; won: unknown; gaveUp: unknown; wave: unknown; waves: unknown; trial: unknown;
      endless: unknown };
    n: number;
  };
  type Trouble = { _id: { day: string; build: string; kind: unknown; msg: unknown; src: unknown; level: unknown }; n: number };
  type LiveRow = { _id: { e: string } & Record<string, PropValue>; n: number };
  type StageGroup = { _id: { e: string } & Record<string, PropValue>; n: number };
  type EconomyRow = { _id: { e: string; install: string; big: boolean } & Record<string, PropValue>; n: number } & Record<string, number>;
  const [active, runs, [ends], beacons, perfDocs, trouble, liveRows, economyRows, stageRows] = await Promise.all([
    db.active.aggregate<Count>([{ $match: { day: window, ...mine } }, { $group: { _id: '$day', n: { $sum: 1 } } }]).toArray(),
    db.events.aggregate<Count>([{ $match: { e: 'run_start', day: window, ...mine } }, { $group: { _id: '$day', n: { $sum: 1 } } }])
      .toArray(),
    db.events.aggregate<{ days: Count[]; outcomes: Outcome[] }>([
      { $match: { e: 'run_end', day: window, ...mine } },
      {
        $facet: {
          days: [{ $group: { _id: '$day', n: { $sum: 1 } } }],
          outcomes: [{ $match: { 'p.stage': { $exists: false } } }, { $group: {
            _id: { chapter: '$p.chapter', hard: '$p.hard', won: '$p.won', gaveUp: '$p.gaveUp', wave: '$p.wave', waves: '$p.waves',
              trial: '$p.trial', endless: '$p.endless' },
            n: { $sum: 1 },
          } }],
        },
      },
    ]).toArray(),
    db.beacons.find({ day: window, ...mine }).toArray(),
    db.events.find({ e: 'perf', day: window, ...mine }, { projection: { _id: 0, day: 1, host: 1, build: 1, install: 1, session: 1, p: 1 } })
      .toArray(),
    db.events.aggregate<Trouble>([
      { $match: { e: 'anomaly', day: window, ...mine } },
      {
        $group: { _id: { day: '$day', build: '$build', kind: '$p.kind', msg: '$p.msg', src: '$p.src', level: '$p.level' }, n: { $sum: 1 } },
      },
    ]).toArray(),
    // the live-ops events, grouped on every prop liveStats.ts liveKeys reads
    db.events.aggregate<LiveRow>([
      { $match: { day: window, ...mine, $or: [{ e: 'share' }, { e: 'claim', 'p.what': 'event' }, { e: 'session', 'p.via': 'card' }] } },
      { $group: { _id: { e: '$e', ...Object.fromEntries(LIVE_PROPS.map((k) => [k, `$p.${k}`])) }, n: { $sum: 1 } } },
    ]).toArray(),
    // the buys and claims per install, grouped on every prop economy.ts economyKey reads, their sums added up
    db.events.aggregate<EconomyRow>([
      { $match: { day: window, ...mine, e: { $in: ['buy', 'claim'] } } },
      {
        $group: {
          _id: { e: '$e', install: '$install', big: { $gte: ['$p.spent', DYE_COPPER_FROM] },
            ...Object.fromEntries(ECONOMY_PROPS.map((k) => [k, `$p.${k}`])) },
          n: { $sum: 1 },
          ...Object.fromEntries(ECONOMY_SUMS.map((k) => [k, { $sum: `$p.${k}` }])),
        },
      },
    ]).toArray(),
    // the stage runs' ends and their doors, grouped on every prop stageStats.ts tallyStage reads
    db.events.aggregate<StageGroup>([
      { $match: { day: window, ...mine, $or: [{ e: 'run_end', 'p.stage': { $exists: true } }, { e: 'door' }] } },
      { $group: { _id: { e: '$e', ...Object.fromEntries(STAGE_PROPS.map((k) => [k, `$p.${k}`])) }, n: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const map = (rows: Count[]) => new Map(rows.map((r) => [r._id, r.n]));
  const counts: DayCounts = { active: map(active), runs: map(runs), ended: map(ends?.days ?? []) };
  const outcomes: EndCount[] = (ends?.outcomes ?? []).map(({ _id: o, n }) => ({ chapter: Number(o.chapter) || 0, hard: o.hard === true,
    won: o.won === true, gaveUp: o.gaveUp === true, wave: Number(o.wave) || 0, short: shortRun(o.waves), arena: arenaEnd(o.waves),
    endless: o.endless === true, trial: o.trial === true, n })
  );
  const loads: BeaconCount[] = beacons.map(({ day, build, step, n, t }) => ({ day, build, step, n, ...(t ? { t } : {}) }));
  // the device and system are the sending install's, kept once on its first batch
  // and the GPU class, memory and cores the launch's `session` event (the same day, or the one before for a run past midnight)
  const ids = [...new Set(perfDocs.map((d) => d.install))];
  const sessions = [...new Set(perfDocs.map((d) => d.session))];
  const [installs, launches] = await Promise.all([
    db.installs.find({ _id: { $in: ids } }, { projection: { aud: 1 } }).toArray(),
    db.events.find({ e: 'session', day: { $gte: dayAfter(list[0], -1), $lte: list[list.length - 1] }, session: { $in: sessions } }, {
      projection: { _id: 0, session: 1, 'p.mem': 1, 'p.cores': 1, 'p.gpu': 1 },
    }).toArray(),
  ]);
  const auds = new Map(installs.map((p) => [p._id, p.aud]));
  const devices = new Map(launches.map((l) => [l.session, sessionDevice(l.p)]));
  const snaps: PerfSnap[] = perfDocs.map((d) => ({
    day: d.day,
    host: d.host,
    build: d.build,
    device: auds.get(d.install)?.device ?? 'unknown',
    os: auds.get(d.install)?.os ?? 'unknown',
    ...(devices.get(d.session) ?? sessionDevice(undefined)),
    p: d.p ?? {},
  }));
  const anomalies: AnomalyCount[] = trouble.map(({ _id: { day, build, ...p }, n }) => ({
    ...anomalyKey(day, build ?? 'unknown', p as Record<string, PropValue>),
    n,
  }));
  const live: LiveTally = new Map();
  for (const { _id: { e, ...p }, n } of liveRows) tallyLive(live, e, p, n);
  const economy: EconomyTally = new Map();
  for (const { _id: { e, install, big, ...p }, n, ...sums } of economyRows) tallyEconomy(economy, e, p, install, n, sums, big);
  const stages: StageTally = new Map();
  for (const { _id: { e, ...p }, n } of stageRows) tallyStage(stages, e, p, n);
  return fold.result(host, game, cohort, counts, outcomes, loads, snaps, anomalies, live, economy, stages);
}
