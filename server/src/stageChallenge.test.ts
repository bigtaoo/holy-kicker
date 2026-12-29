import { ENGINE_VERSION, Engine, SIGN_IDS, STATS, stageConfig, type RunConfig } from '@hk/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { DAY_MS, WEEK_MS, challengeFor, dailyOf, misfit, playsStages, weeklyOf } from './challenge';
import { ahead, challengeUpdate, type ChallengeDoc } from './challengeDocs';
import { engineFor } from './engines';
import { MemoryStore } from './memoryStore';
import { STAGES, STAGE_CHALLENGES_FROM, challengeBoardId, type Challenge, type ChallengeBoardReply, type ReplayWire,
  type RunEntry } from './protocol';
import { ResimQueue } from './resimQueue';
import { route, type Deps, type Req } from './routes';
import { checkChallengeRun } from './rules';
import { CHALLENGE_CAPS } from './statCaps';
import { STAGE_TICKS, playRun } from './testPlay';

// The daily and the weekly as stages (docs/yard-design.md section 9), switched on here by `stagesFrom`; runs are
// the engine's bot playing here and now, so no number of the stages is pinned.

type Played = { run: RunEntry; replay: ReplayWire };

const NOW = Date.parse('2026-12-26T09:30:00Z');
const WEEKLY = weeklyOf(NOW, ENGINE_VERSION, true);
const WEEK_BOARD = challengeBoardId(WEEKLY.id, ENGINE_VERSION, WEEKLY.chapter as number);

/** The first of a few days whose daily the skilled bot clears, and that run. */
function wonDaily(): { now: number; daily: Challenge; played: Played } {
  for (let d = 0; d < 8; d++) {
    const now = NOW + d * DAY_MS;
    const daily = dailyOf(now, ENGINE_VERSION, true);
    const played = playRun(daily, STAGE_TICKS, 'install00001', 'skilled');
    if (played.run.won) return { now, daily, played };
  }
  throw new Error('the skilled bot cleared no stage daily: are the numbers of 1-2 playable?');
}

let daily: Challenge;
let dayNow: number;
let won: Played;
let short: Played;
let long: Played;
beforeAll(() => {
  ({ now: dayNow, daily, played: won } = wonDaily());
  short = playRun(WEEKLY, 900);
  long = playRun(WEEKLY, 2700);
  // whole stages are played: seconds each, more on a busy machine
}, 300_000);

function setup(now = NOW, stagesFrom: number | null = ENGINE_VERSION) {
  const store = new MemoryStore();
  const resim = new ResimQueue(store, engineFor, () => now, () => {}, (fn) => setTimeout(fn, 0));
  const deps: Deps = { store, tagSalt: 'salt', adminKey: 'key', now: () => now, allow: () => true, resim, stagesFrom };
  return { store, resim, deps };
}

function req(method: string, path: string, body?: unknown, install = 'install00001'): Req {
  const [at, query] = path.split('?');
  return { method, path: at, query: new URLSearchParams(query), headers: { 'x-hk-install': install }, body, ip: '1.2.3.4' };
}

const list = async (d: Deps, query = '') => await route(req('GET', `/v1/challenge${query}`), d);
const send = async (d: Deps, c: Challenge, played: Played) =>
  await route(req('POST', '/v1/challenge/runs', { challenge: c.id, ...played }, played.run.install), d);
const board = async (d: Deps, id: string, install?: string) =>
  (await route(req('GET', `/v1/challenge/boards/${id}`, undefined, install), d)).body as ChallengeBoardReply;

describe('the list of challenges', () => {
  // As the server answered on 2026-12-26, before any of them could be a stage.
  const today = {
    status: 200,
    body: {
      now: 1798277400000,
      challenges: [
        { id: 'd20261226', kind: 'daily', start: 1798243200000, end: 1798329600000, seed: 1958221378, chapter: 'furthest', waves: 20,
          mutator: 'glass', loadout: null, engine: ENGINE_VERSION },
        { id: 'w2026-52', kind: 'weekly', start: 1797811200000, end: 1798416000000, seed: 779397805, chapter: 2, waves: 50, mutator: null,
          loadout: { relic: 'beads', monk: 'kicker', sutras: ['lotus', 'roar', 'focus'], chapter: 2 }, engine: ENGINE_VERSION },
      ],
    },
  };

  it('has no stage in it for anybody while the switch is off', async () => {
    for (const query of ['', `?engine=${ENGINE_VERSION}`, `?engine=${ENGINE_VERSION + 1}`])
      expect(await list(setup(NOW, null).deps, query), query).toStrictEqual(today);
  });

  it('keeps answering a client that names no engine, an older or a malformed one as before, once it is on', async () => {
    const { deps } = setup();
    for (const query of ['', '?engine=', `?engine=${ENGINE_VERSION - 1}`, '?engine=x', '?engine=-1', '?engine=1e9',
      `?engine=${ENGINE_VERSION}.5`])
      expect(await list(deps, query), query).toStrictEqual(today);
  });

  it('is switched on, if at all, from an engine this server has', () => {
    expect(STAGE_CHALLENGES_FROM ?? 0).toBeLessThanOrEqual(ENGINE_VERSION);
    expect(playsStages(ENGINE_VERSION)).toBe(STAGE_CHALLENGES_FROM !== null);
  });

  it('gives a client on an engine with stages the second and the last stage of a chapter', async () => {
    const [day, week] = today.body.challenges;
    // the stage form's own loadout; id, seed and hours are the open field's
    const loadout = { relic: 'staff', monk: 'kicker', sutras: ['halo', 'roar', 'focus'], chapter: 3 };
    expect(await list(setup().deps, `?engine=${ENGINE_VERSION}`)).toStrictEqual({ status: 200,
      body: { now: NOW, challenges: [{ ...day, stage: 2, waves: 17 }, { ...week, stage: 5, waves: 17, chapter: 3, loadout }] } });
  });

  it('waits for the engine the switch names, on both sides', () => {
    expect(playsStages(ENGINE_VERSION, ENGINE_VERSION)).toBe(true);
    expect(playsStages(ENGINE_VERSION - 1, ENGINE_VERSION)).toBe(false);
    expect(playsStages(null, ENGINE_VERSION)).toBe(false);
    // the server's own engine has to be there too: the record names it
    expect(playsStages(ENGINE_VERSION + 1, ENGINE_VERSION + 1)).toBe(false);
    expect(playsStages(ENGINE_VERSION, null)).toBe(false);
  });
});

describe('the doors of a stage challenge', () => {
  const offers = (config: RunConfig) => new Engine(config).state.yard!.stage!.offers;

  it('are the same for every run of a record, whoever plays it and however', () => {
    // two players' own monk, relic, gear and training on one daily, whose other half is the record's
    const of = (c: Challenge, chapter: number, more: Partial<RunConfig> = {}) =>
      offers({ ...(playRun(c, 1).replay.config as unknown as RunConfig), ...stageConfig(chapter, c.stage!), ...more });
    for (const chapter of [1, 7, 20]) {
      const mine = of(daily, chapter);
      expect(mine).toHaveLength(STAGES.yards - 1);
      expect(of(daily, chapter, { monk: 'fat', relic: 'staff', bonus: { attack: 40 }, technique: 'bomb' })).toEqual(mine);
    }
    expect(of(WEEKLY, WEEKLY.chapter as number)).toEqual(of(WEEKLY, WEEKLY.chapter as number));
    // played to the end or given up in the first yard
    const at = (ticks: number, style: 'casual' | 'skilled') =>
      playRun(daily, ticks, undefined, style).replay.config as unknown as RunConfig;
    expect(offers(at(300, 'casual'))).toEqual(offers(won.replay.config as unknown as RunConfig));
    // and the day changes them: not one set of doors for ever
    const days = Array.from({ length: 10 }, (_, d) => JSON.stringify(of(dailyOf(NOW + d * DAY_MS, ENGINE_VERSION, true), 7)));
    expect(new Set(days).size).toBeGreaterThan(1);
  });
});

describe('a run on a stage challenge', () => {
  const cfg = (p: Played, more: Record<string, unknown>): ReplayWire => ({ ...p.replay, config: { ...p.replay.config, ...more } });

  it('fits its record, as the wire carries it', () => {
    expect(won.run).toMatchObject({ chapter: 1, stage: 2, won: true, wave: 17, yards: 4 });
    expect(long.run).toMatchObject({ chapter: WEEKLY.chapter, stage: 5, won: false });
    for (const [c, p] of [[daily, won], [WEEKLY, short], [WEEKLY, long]] as const) {
      expect(misfit(c, p.run, p.replay)).toBeNull();
      expect(checkChallengeRun({ challenge: c.id, ...p })).toMatchObject({ ok: true, value: { run: p.run } });
    }
  });

  it('is refused with a revive, a mutator, a stage or a config that is not the record’s', () => {
    const why = (more: Record<string, unknown>, run: Partial<RunEntry> = {}, c = daily) =>
      misfit(c, { ...won.run, ...run }, cfg(won, more));
    expect(why({ revives: 1 })).toBe('revives');
    expect(why({ seed: 7 })).toBe('seed');
    expect(why({ mutator: null })).toBe('mutator');
    expect(why({ mutator: daily.mutator === 'swift' ? 'glass' : 'swift' })).toBe('mutator');
    expect(why({ waves: 20 })).toBe('waves');
    expect(why({}, { wave: 16 })).toBe('waves');
    expect(why({}, { chapter: 2 })).toBe('chapter');
    expect(why({ stage: 3 }, { stage: 3 })).toBe('stage');
    expect(why({ stage: 3 })).toBe('stage');
    expect(why({}, { stage: undefined })).toBe('stage');
    for (const bad of [{ variety: true }, { yard: 'open' }, { yard: undefined }, { arena: true }, { plan: 'x' }, { mobs: 1 }])
      expect(why(bad), JSON.stringify(bad)).toBe('config');
    expect(why({ firstRun: true })).toBe('mode');
    // stats up to the challenges' caps, never past them
    const capped = STATS.filter((stat) => stat in CHALLENGE_CAPS);
    expect(why({ bonus: Object.fromEntries(capped.map((stat) => [stat, CHALLENGE_CAPS[stat]])) })).toBeNull();
    for (const stat of capped)
      expect(why({ bonus: { [stat]: CHALLENGE_CAPS[stat] + 1 } }), stat).toBe('config');
    // the weekly's fixed loadout holds on a stage too
    expect(misfit(WEEKLY, long.run, cfg(long, { bonus: { attack: 5 } }))).toBe('loadout');
    expect(misfit(WEEKLY, long.run, cfg(long, { variety: true }))).toBe('config');
  });

  it('and one on an open field never pass for each other', () => {
    const field = dailyOf(dayNow);
    const open = playRun(field, 60);
    expect(misfit(field, open.run, open.replay)).toBeNull();
    expect(misfit(daily, open.run, open.replay)).not.toBeNull();
    expect(misfit(daily, open.run, cfg(open, { waves: STAGES.waves }))).toBe('stage');
    expect(misfit(field, won.run, won.replay)).not.toBeNull();
    // an open field's waves inside walls are neither
    expect(misfit(field, open.run, cfg(open, { yard: 'five' }))).toBe('stage');
    expect(misfit(field, open.run, cfg(open, { stage: 2 }))).toBe('stage');
  });

  it('cannot claim yards and doors its wave does not reach', () => {
    const ok = (run: Record<string, unknown>) => checkChallengeRun({ challenge: daily.id, ...won, run: { ...won.run, ...run } }).ok;
    expect(ok({})).toBe(true);
    for (const bad of [{ yards: 3 }, { yards: 5 }, { stage: 6 }, { doors: ['gold'] }, { wave: 16 }, { wave: 20 }, { stage: undefined }])
      expect(ok(bad), JSON.stringify(bad)).toBe(false);
  });
});

describe('the boards of stage challenges', () => {
  it('take a cleared daily once re-simulated, and count the first run of the day', async () => {
    const { deps, resim, store } = setup(dayNow);
    const id = challengeBoardId(daily.id, ENGINE_VERSION, 1);
    expect(await send(deps, daily, won)).toMatchObject({ status: 200, body: { board: id, status: 'pending', rank: 1, total: 1 } });
    await resim.idle();
    const { tenths } = won.run;
    expect(await board(deps, id)).toMatchObject({ total: 1, pending: false, mine: { rank: 1, wave: 17, won: true, tenths } });
    expect(store.reportList).toEqual([]);
    expect((await send(deps, daily, won)).body).toMatchObject({ status: 'repeat', rank: 1, total: 1 });
  }, 120_000);

  it('take every run of a weekly, one row per install with its best', async () => {
    const { deps, resim, store } = setup();
    expect((await send(deps, WEEKLY, short)).body).toMatchObject({ board: WEEK_BOARD, status: 'pending' });
    await resim.idle();
    expect((await send(deps, WEEKLY, short)).body).toMatchObject({ status: 'lower' });
    const other = { ...short, run: { ...short.run, install: 'install00002' } };
    expect((await send(deps, WEEKLY, other)).body).toMatchObject({ status: 'pending' });
    await resim.idle();
    expect((await send(deps, WEEKLY, long)).body).toMatchObject({ status: 'pending', rank: 1, total: 2 });
    await resim.idle();
    const b = await board(deps, WEEK_BOARD, long.run.install);
    expect(b.rows.map((r) => r.wave)).toEqual([long.run.wave, short.run.wave]);
    expect(b.mine).toMatchObject({ rank: 1 });
    // the top runs can be watched
    expect(b.top?.map((t) => t.replay)).toEqual([true, true]);
    expect(store.reportList).toEqual([]);
  }, 120_000);

  it('drop a run whose doors, yards or hash are not its replay’s', async () => {
    const { deps, resim, store } = setup();
    const doors = SIGN_IDS.filter((s) => !long.run.doors?.includes(s)).slice(0, 1);
    const lies: Played[] = [
      { run: { ...long.run, wave: 5, yards: 1, doors }, replay: long.replay },
      { run: long.run, replay: { ...long.replay, hash: (long.replay.hash ^ 1) >>> 0 } },
    ];
    for (const [k, lie] of lies.entries()) {
      expect((await send(deps, WEEKLY, { ...lie, run: { ...lie.run, install: `install1000${k}` } })).body).toMatchObject({
        status: 'pending',
      });
      await resim.idle();
      expect((await board(deps, WEEK_BOARD)).total).toBe(0);
      expect(store.reportList).toHaveLength(k + 1);
    }
  }, 120_000);

  it('refuse a stage run while the switch is off, and from an engine it does not reach', async () => {
    for (const from of [null, ENGINE_VERSION + 1]) {
      const { deps, store } = setup(NOW, from);
      expect((await send(deps, WEEKLY, long)).status, String(from)).toBe(400);
      expect(store.challenges.size).toBe(0);
    }
    // on, an open-field run is the one refused
    const field = weeklyOf(NOW);
    const open = playRun(field, 900);
    expect((await send(setup(NOW, null).deps, field, open)).status).toBe(200);
    expect((await send(setup().deps, field, open)).status).toBe(400);
    expect(challengeFor(WEEKLY.id, NOW + WEEK_MS, true)).toBeNull();
  });

  it('rank clears by time, and a lost run below every clear', () => {
    const entry = (won: boolean, wave: number, tenths: number) => ({ board: WEEK_BOARD, tag: 'tag1', challenge: WEEKLY.id,
      run: { ...long.run, won, wave, tenths }, replay: long.replay });
    const entered = (...run: Parameters<typeof entry>) => ({ ...(challengeUpdate(null, entry(...run), 1, false) as ChallengeDoc),
      verified: true, picks: [] });
    const docs = [entered(false, 17, 3300), entered(true, 17, 3500), entered(false, 8, 1500), entered(true, 17, 3100),
      entered(false, 17, 3000)];
    expect(docs.sort((a, b) => (ahead(a, b) ? -1 : 1)).map((d) => [d.run.won, d.run.wave, d.run.tenths])).toEqual([[true, 17, 3100], [true,
      17, 3500], [false, 17, 3000], [false, 17, 3300], [false, 8, 1500]]);
    // the best of unlimited tries keeps the install's one row
    expect(challengeUpdate(entered(true, 17, 3500), entry(true, 17, 3499), 2, false)).toMatchObject({ run: { tenths: 3499 } });
    expect(challengeUpdate(entered(true, 17, 3500), entry(true, 17, 3600), 2, false)).toBe('lower');
    expect(challengeUpdate(entered(true, 17, 3500), entry(false, 17, 3000), 2, false)).toBe('lower');
  });
});
