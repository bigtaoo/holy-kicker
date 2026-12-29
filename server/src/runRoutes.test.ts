import { ENGINE_VERSION } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { dailyOf, weeklyOf } from './challenge';
import { MemoryVault } from './cloudVault';
import { engineFor } from './engines';
import { MemoryStore } from './memoryStore';
import { NEAR_CAP, OWNED_SAVE_VERSION } from './owned';
import { RESIM_TOP, challengeBoardId, type ChallengeRunReply, type ReplayWire, type RunEntry, type RunReply } from './protocol';
import { ResimQueue } from './resimQueue';
import { route, type Deps, type Req } from './routes';
import { loadoutFault } from './runRoutes';
import { CHALLENGE_CAPS, chapterCaps } from './statCaps';
import { INSTALL, playRun } from './testPlay';

const NOW = Date.parse('2026-10-18T09:30:00Z');
const DAILY = dailyOf(NOW);
const PLAYED = playRun(DAILY);
const CODE = 'ABCDEFGHJKMN';

/** A server with a cloud slot under CODE holding `save` (none: no slot), and a record of every run the store was given. */
async function setup(save: Record<string, unknown> | null = {}, over: Partial<Deps> = {}) {
  const store = new MemoryStore();
  const kept: RunEntry[] = [];
  const submit = store.submitRun.bind(store);
  store.submitRun = (run, ...rest) => {
    kept.push(run);
    return submit(run, ...rest);
  };
  const vault = new MemoryVault();
  if (save) {
    await vault.create(CODE, 'monk', null, NOW);
    await vault.write(CODE, 0, OWNED_SAVE_VERSION, JSON.stringify({ version: OWNED_SAVE_VERSION, ...save }), NOW);
  }
  const resim = new ResimQueue(store, engineFor, () => NOW, () => {}, (fn) => setTimeout(fn, 0));
  const deps: Deps = { store, tagSalt: 'salt', adminKey: 'key', now: () => NOW, allow: () => true, resim,
    cloud: { vault, gcKey: async () => null }, boardReplay: (_run, replay) => replay, stagesFrom: null, ...over };
  return { store, vault, resim, deps, kept };
}

const req = (path: string, body: unknown): Req => ({ method: 'POST', path, query: new URLSearchParams(), headers: {}, body,
  ip: '1.2.3.4' });

/** A chapter-2 board run whose replay's config is `config` (the tests' boardReplay takes any). */
function boardPost(config: Record<string, unknown>, over: Record<string, unknown> = {}) {
  const run: RunEntry = { install: INSTALL, host: 'web', build: '0.0.1', chapter: 2, hard: false, won: false, wave: 12, tenths: 3000,
    level: 9, kills: 300, monk: 'kicker', relic: 'ball' };
  const replay: ReplayWire = { engine: ENGINE_VERSION, config: { seed: 5, relic: 'ball', monk: 'kicker', sutras: [], bonus: {}, ...config },
    wave: 12, cmds: [], tick: 9000, hash: 1 };
  return { ...run, replay, ...over };
}

const daily = (played: { run: RunEntry; replay: ReplayWire }, cloud?: string) => ({ challenge: DAILY.id, ...played, cloud });

describe('a chapter board run held against its cloud save', () => {
  it('is kept when the save owns its loadout', async () => {
    const { deps, kept } = await setup();
    const r = await route(req('/v1/runs', { ...boardPost({}), cloud: CODE }), deps);
    expect(r.status).toBe(200);
    expect(kept[0].flag).toBeUndefined();
  });

  it('is refused when the save does not own it', async () => {
    const { deps, kept } = await setup();
    const r = await route(req('/v1/runs', { ...boardPost({ monk: 'fat' }), cloud: CODE }), deps);
    expect(r).toEqual({ status: 400, body: { error: 'not owned: monk' } });
    expect(kept).toEqual([]);
    // the code as a player types it reads the same
    const typed = await route(req('/v1/runs', { ...boardPost({ relic: 'bowl' }), cloud: 'abcd-efgh-jkmn' }), deps);
    expect(typed.body).toEqual({ error: 'not owned: relic' });
  });

  it('is kept unflagged with no save to hold it against, unless its stats come near the cap', async () => {
    const { deps, kept } = await setup(null);
    const top = chapterCaps(2, false).attack;
    await route(req('/v1/runs', boardPost({ bonus: { attack: Math.floor(top / 2) } })), deps);
    await route(req('/v1/runs', boardPost({ bonus: { attack: Math.ceil(NEAR_CAP * top) } }, { install: 'other1234567' })), deps);
    expect(kept.map((r) => r.flag)).toEqual([undefined, 'cap']);
    // the flag stays off the board's rows
    const board = (await route({ ...req('/v1/boards/c2', undefined), method: 'GET' }, deps)).body as { rows: object[] };
    for (const row of board.rows) expect(row).not.toHaveProperty('flag');
  });

  it('counts a missing slot, a slot of another game, an old save and an old engine as no save', async () => {
    const { deps, vault, kept } = await setup(null);
    const run = { ...boardPost({ monk: 'fat' }), cloud: CODE };
    expect((await route(req('/v1/runs', run), deps)).status).toBe(200);
    await vault.create(CODE, 'corgi', null, NOW);
    await vault.write(CODE, 0, OWNED_SAVE_VERSION, JSON.stringify({ version: OWNED_SAVE_VERSION }), NOW);
    expect((await route(req('/v1/runs', run), deps)).status).toBe(200);
    expect(kept.length).toBe(2);
    const old = await setup({ version: OWNED_SAVE_VERSION - 1 });
    expect((await route(req('/v1/runs', run), old.deps)).status).toBe(200);
    const fresh = await setup();
    const oldEngine = { ...run, replay: { ...run.replay, engine: ENGINE_VERSION - 1 } };
    expect((await route(req('/v1/runs', oldEngine), fresh.deps)).status).toBe(200);
    // and a code that is no code
    expect((await route(req('/v1/runs', { ...run, cloud: 'not a code' }), fresh.deps)).status).toBe(200);
  });

  it("holds an arena run to a challenge run's caps", async () => {
    const vault = new MemoryVault();
    await vault.create(CODE, 'monk', null, NOW);
    await vault.write(CODE, 0, OWNED_SAVE_VERSION, JSON.stringify({ version: OWNED_SAVE_VERSION }), NOW);
    const replay = boardPost({ bonus: { attack: 1 } }).replay;
    const run = { ...boardPost({}), arena: true };
    expect(await loadoutFault(vault, CODE, run, replay, 'challenge')).toBe('stats');
    expect(await loadoutFault(vault, CODE, run, replay, { chapter: 2, hard: false })).toBeNull();
    expect(await loadoutFault(undefined, CODE, run, replay, 'challenge')).toBeUndefined();
    expect(await loadoutFault(vault, null, run, replay, 'challenge')).toBeUndefined();
  });
});

describe('a challenge run held against its cloud save', () => {
  it('passes a daily the save owns and refuses one it does not', async () => {
    const { deps } = await setup();
    expect((await route(req('/v1/challenge/runs', daily(PLAYED, CODE)), deps)).status).toBe(200);
    const poor = await setup({ monks: 0 });
    const fat = { run: { ...PLAYED.run, monk: 'fat' }, replay: { ...PLAYED.replay, config: { ...PLAYED.replay.config, monk: 'fat' } } };
    expect((await route(req('/v1/challenge/runs', daily(fat, CODE)), poor.deps)).body).toEqual({ error: 'not owned: monk' });
  });

  it('flags a daily near the cap that no save vouched for', async () => {
    const { deps, store } = await setup(null);
    const attack = Math.ceil(NEAR_CAP * CHALLENGE_CAPS.attack);
    const strong = { run: PLAYED.run, replay: { ...PLAYED.replay, config: { ...PLAYED.replay.config, bonus: { attack } } } };
    expect((await route(req('/v1/challenge/runs', daily(strong)), deps)).status).toBe(200);
    expect([...store.challenges.values()][0].run.flag).toBe('cap');
  });

  it("leaves a weekly's fixed loadout alone", async () => {
    const weekly = weeklyOf(NOW);
    const played = playRun(weekly);
    // a save that owns nothing past the start: the weekly's loadout is the challenge's
    const { deps } = await setup({ monks: 1 });
    const r = await route(req('/v1/challenge/runs', { challenge: weekly.id, ...played, cloud: CODE }), deps);
    expect(r.status).toBe(200);
  });
});

describe('the challenge spot check', () => {
  /** A board whose top RESIM_TOP all beat PLAYED. */
  function fullBoard(store: MemoryStore) {
    const board = challengeBoardId(DAILY.id, ENGINE_VERSION, 1);
    for (let i = 0; i < RESIM_TOP; i++) {
      const run = { ...PLAYED.run, install: `install${String(i).padStart(4, '0')}`, wave: 40 };
      store.challenges.set(`${board}/t${i}`, { board, tag: `t${i}`, challenge: DAILY.id, score: 40e6, run, at: NOW - 1000, state: 'entered',
        verified: true });
    }
    return board;
  }

  it('re-simulates a drawn run outside the top and enters it verified', async () => {
    const { deps, store, resim } = await setup(null, { spotCheck: () => true });
    const board = fullBoard(store);
    const reply = (await route(req('/v1/challenge/runs', daily(PLAYED)), deps)).body as ChallengeRunReply;
    expect(reply.status).toBe('pending');
    await resim.idle();
    const doc = [...store.challenges.values()].find((c) => c.board === board && c.run.install === INSTALL);
    expect(doc).toMatchObject({ state: 'entered', verified: true });
  });

  it('drops a drawn forged run', async () => {
    const { deps, store, resim } = await setup(null, { spotCheck: () => true });
    fullBoard(store);
    const forged = { run: PLAYED.run, replay: { ...PLAYED.replay, hash: (PLAYED.replay.hash ^ 1) >>> 0 } };
    await route(req('/v1/challenge/runs', daily(forged)), deps);
    await resim.idle();
    expect([...store.challenges.values()].some((c) => c.run.install === INSTALL)).toBe(false);
  });

  it('enters an undrawn run outside the top at once', async () => {
    const { deps, store } = await setup(null, { spotCheck: () => false });
    fullBoard(store);
    const reply = (await route(req('/v1/challenge/runs', daily(PLAYED)), deps)).body as RunReply;
    expect(reply).toMatchObject({ status: 'ranked', rank: RESIM_TOP + 1 });
  });
});
