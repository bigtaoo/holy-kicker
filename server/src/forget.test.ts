import { describe, expect, it } from 'vitest';
import { MemoryVault } from './cloudVault';
import { MemoryLiveVault } from './liveVault';
import { checkForget } from './forget';
import { challengeBoardId } from './protocol';
import { MemoryShelf } from './replayShelf';
import { route, tagOf, type Deps, type Req } from './routes';
import { MemoryStore } from './memoryStore';

// POST /v1/admin/forget: the operator deletes one player's data on their request; POST /v1/forget:
// the player does it from the game (forget.ts).

const NOW = Date.parse('2026-10-22T09:30:00Z');
const PLAYER = 'player000001';
const OTHER = 'player000002';
const REPLAY = { engine: 1, config: { seed: 1 }, wave: 1, cmds: [1, 2, 3], tick: 300, hash: 7 };
const run = (install: string) => ({ install, host: 'web' as const, build: '1.0', chapter: 1, hard: false, won: false, wave: 10, tenths: 900,
  level: 5, kills: 0, monk: 'novice', relic: 'staff' });

function deps() {
  const d = {
    store: new MemoryStore(),
    tagSalt: 'salt',
    adminKey: 'key',
    now: () => NOW,
    allow: () => true,
    resim: { push() {} },
    replays: new MemoryShelf(),
    cloud: { vault: new MemoryVault(), gcKey: async () => null },
    live: { vault: new MemoryLiveVault() },
  };
  return d as Deps & typeof d;
}

const post = (body: unknown, key = 'key'): Req => ({ method: 'POST', path: '/v1/admin/forget', query: new URLSearchParams(),
  headers: { authorization: `Bearer ${key}` }, body, ip: '1.2.3.4' });

/** Everything an install leaves on the server: events, a board and a challenge row, a name, a report, a replay, a gift code taken. */
async function play(d: ReturnType<typeof deps>, install: string): Promise<void> {
  const tag = tagOf(install, d.tagSalt);
  await d.store.addEvents({ install, session: `s-${install}`, host: 'web', build: '1.0', locale: 'en',
    events: [{ e: 'run_start', t: NOW, n: 1 }] }, NOW);
  const t = await d.store.submitRun(run(install), tag, REPLAY, NOW);
  await d.store.settleBoardRun(t.board, tag, NOW, true);
  const daily = challengeBoardId('d20261022', 50, 1);
  await d.store.challengeRun({ board: daily, tag, challenge: 'd20261022', run: run(install), replay: REPLAY }, NOW);
  await d.store.setName(tag, { dice: 42 }, NOW);
  await d.store.addReport({ install, host: 'web', build: '1.0', locale: 'en', text: 'stuck', device: 'test', chapter: 1, wave: 3,
    replay: null }, NOW);
  await d.live.vault.claim('0000000a', tag, NOW);
  await d.replays.put(`${tag}-run0000001`, { tag, host: 'web', build: '1.0', locale: 'en', end: 'lost', at: NOW, replay: REPLAY });
}

describe('checkForget', () => {
  it('takes an install id, a restore code as a player types it, or both', () => {
    expect(checkForget({ install: PLAYER })).toEqual({ ok: true, value: { install: PLAYER, code: null } });
    expect(checkForget({ code: 'abcd-efgh-jkmo' })).toEqual({ ok: true, value: { install: null, code: 'ABCDEFGHJKM0' } });
    expect(checkForget({})).toMatchObject({ ok: false, reason: 'nothing to forget' });
    expect(checkForget(null)).toMatchObject({ ok: false });
    expect(checkForget({ install: 'short' })).toMatchObject({ ok: false, reason: 'bad install' });
    expect(checkForget({ install: 7 })).toMatchObject({ ok: false, reason: 'bad install' });
    expect(checkForget({ code: 'ABC' })).toMatchObject({ ok: false, reason: 'bad code' });
  });
});

describe('the forget route', () => {
  it("is the operator's only", async () => {
    const d = deps();
    await play(d, PLAYER);
    expect((await route(post({ install: PLAYER }, 'nope'), d)).status).toBe(401);
    expect((await route(post({ install: PLAYER }), { ...d, adminKey: '' })).status).toBe(401);
    expect((await route(post({}), d)).status).toBe(400);
    expect(d.store.reportList.length).toBe(1);
  });

  it('deletes everything of one install and its cloud slot, and nothing of another', async () => {
    const d = deps();
    await play(d, PLAYER);
    await play(d, OTHER);
    await d.cloud.vault.create('ABCDEFGHJKM0', 'monk', null, NOW);
    await d.cloud.vault.create('ZZZZZZZZZZZZ', 'monk', null, NOW);

    const reply = await route(post({ install: PLAYER, code: 'abcd-efgh-jkmo' }), d);
    expect(reply).toEqual({ status: 200,
      body: { install: { events: 1, installs: 1, active: 1, boards: 1, challenges: 1, names: 1, reports: 1, replays: 1, codes: 1 },
        cloud: true } });

    const mine = tagOf(PLAYER, d.tagSalt);
    expect(d.store.events.map((b) => b.install)).toEqual([OTHER]);
    expect([...d.store.players.keys()]).toEqual([OTHER]);
    expect(d.store.names.has(mine)).toBe(false);
    expect(d.store.reportList.map((r) => r.install)).toEqual([OTHER]);
    expect([...d.store.challenges.values()].map((c) => c.tag)).toEqual([tagOf(OTHER, d.tagSalt)]);
    expect((await d.store.board('c1', 10, mine)).rows.map((r) => r.tag)).toEqual([tagOf(OTHER, d.tagSalt)]);
    expect([...d.replays.docs.keys()]).toEqual([`${tagOf(OTHER, d.tagSalt)}-run0000001`]);
    expect([...d.cloud.vault.slots.keys()]).toEqual(['ZZZZZZZZZZZZ']);
    expect([...d.live.vault.claims.keys()]).toEqual([`0000000a:${tagOf(OTHER, d.tagSalt)}`]);

    // again: nothing left, and a code with no slot
    expect((await route(post({ install: PLAYER, code: 'ABCDEFGHJKM0' }), d)).body).toEqual({
      install: { events: 0, installs: 0, active: 0, boards: 0, challenges: 0, names: 0, reports: 0, replays: 0, codes: 0 },
      cloud: false,
    });
  });

  it('forgets only what it is given, without a shelf or a vault', async () => {
    const d = deps();
    await play(d, PLAYER);
    expect((await route(post({ code: 'ABCDEFGHJKM0' }), d)).body).toEqual({ cloud: false });
    expect(d.store.reportList.length).toBe(1);
    const bare = { ...d, replays: undefined, cloud: undefined, live: undefined };
    expect((await route(post({ install: PLAYER, code: 'ABCDEFGHJKM0' }), bare)).body).toMatchObject({
      install: { events: 1, replays: 0, codes: 0 },
      cloud: false,
    });
  });

  it('forgets in a memory store holding more batches than a call can take arguments', async () => {
    const d = deps();
    await play(d, PLAYER);
    // past the engine's argument limit, which a spread into splice would hit
    for (let i = 0; i < 300_000; i++)
      d.store.events.push({ install: OTHER, session: 's', host: 'web', build: '1.0', locale: 'en', events: [], at: NOW });
    expect((await route(post({ install: PLAYER }), d)).body).toMatchObject({ install: { events: 1 } });
    expect(d.store.events.length).toBe(300_000);
    expect(d.store.events.every((b) => b.install === OTHER)).toBe(true);
  });

  it("lets a player delete their own install's data and cloud slot, without a key but never by code alone", async () => {
    const d = deps();
    await play(d, PLAYER);
    await play(d, OTHER);
    await d.cloud.vault.create('ABCDEFGHJKM0', 'monk', null, NOW);
    const mine = (body: unknown): Req => ({ method: 'POST', path: '/v1/forget', query: new URLSearchParams(), headers: {}, body,
      ip: '1.2.3.4' });
    expect(await route(mine({ code: 'ABCDEFGHJKM0' }), d)).toEqual({ status: 400, body: { error: 'no install' } });
    expect((await route(mine({ install: 'short' }), d)).status).toBe(400);
    expect(d.cloud.vault.slots.size).toBe(1);

    expect(await route(mine({ install: PLAYER, code: 'ABCDEFGHJKM0' }), d)).toEqual({ status: 200,
      body: { install: { events: 1, installs: 1, active: 1, boards: 1, challenges: 1, names: 1, reports: 1, replays: 1, codes: 1 },
        cloud: true } });
    expect(d.store.events.map((b) => b.install)).toEqual([OTHER]);
    expect(d.cloud.vault.slots.size).toBe(0);
  });

  it("charges a player's requests to a bucket of their own", async () => {
    const d = deps();
    const asked: string[] = [];
    const req: Req = { method: 'POST', path: '/v1/forget', query: new URLSearchParams(), headers: {}, body: { install: PLAYER },
      ip: '1.2.3.4' };
    expect(await route(req, { ...d, allow: (rate) => (asked.push(rate), false) })).toEqual({ status: 429 });
    expect(asked).toEqual(['forget']);
  });
});
