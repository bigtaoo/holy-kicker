import { describe, expect, it, vi } from 'vitest';
import { DICE, LIMITS, checkName, packDice, rollDice, runScore, unpackDice, type RunEntry } from './protocol';
import { HEALTH_TIMEOUT_MS, INSTALL_LIMITED, Limiter, RATES, rateOf, route, tagOf, type Deps, type Req } from './routes';
import { checkBatch, checkReport, checkRun } from './rules';
import type { ResimRef } from './store';
import { MemoryStore } from './memoryStore';

const NOW = Date.parse('2026-10-05T12:00:00Z');
const INSTALL = 'abcdefgh1234';

// a board run's replay is taken as it is and its re-simulation passes at once (board.test.ts checks the real thing)
function deps(over: Partial<Deps> = {}): Deps & { store: MemoryStore } {
  const store = new MemoryStore();
  const resim = { push: (r: ResimRef) => void store.settleBoardRun(r.board, r.tag, r.at, true) };
  return { store, tagSalt: 'salt', adminKey: 'key', now: () => NOW, allow: () => true, resim, boardReplay: (_r, p) => p, ...over } as Deps
    & { store: MemoryStore };
}

function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Req {
  const [pathname, query = ''] = path.split('?');
  return { method, path: pathname, query: new URLSearchParams(query), headers, body, ip: '1.2.3.4' };
}

const batch = (over: object = {}) => ({
  install: INSTALL,
  session: 'session01',
  host: 'web',
  build: '0.0.1',
  locale: 'zh-CN',
  events: [{ e: 'run_start', t: NOW - 1000, p: { chapter: 2, hard: false } }],
  ...over,
});

const run = (over: Partial<RunEntry> = {}): RunEntry => ({
  install: INSTALL,
  host: 'crazygames',
  build: '0.0.1',
  chapter: 1,
  hard: false,
  won: false,
  wave: 20,
  tenths: 3000,
  level: 12,
  kills: 900,
  monk: 'kicker',
  relic: 'ball',
  ...over,
});

const replay = { engine: 31, config: { seed: 5, waves: 50 }, wave: 1, cmds: [1, 0, 16384, 255, 0, 31, 0, 0, 0, 6], tick: 900,
  hash: 123456 };
const post = (over: Partial<RunEntry> = {}) => ({ ...run(over), replay });
const report = (over: object = {}) => ({
  install: INSTALL,
  host: 'web',
  build: '0.0.1',
  locale: 'de',
  text: 'The boss got stuck',
  device: 'Mozilla/5.0',
  chapter: 1,
  wave: 12,
  replay,
  ...over,
});

describe('checks', () => {
  it('take a good batch and refuse a bad one whole', () => {
    expect(checkBatch(batch(), NOW).ok).toBe(true);
    expect(checkBatch(batch({ install: 'short' }), NOW).ok).toBe(false);
    expect(checkBatch(batch({ host: 'steam' }), NOW).ok).toBe(false);
    expect(checkBatch(batch({ events: [] }), NOW).ok).toBe(false);
    expect(checkBatch(batch({ events: [{ e: 'hack', t: NOW }] }), NOW).ok).toBe(false);
    expect(checkBatch(batch({ events: [{ e: 'session', t: NOW - LIMITS.late - 1 }] }), NOW).ok).toBe(false);
    expect(checkBatch(batch({ events: [{ e: 'session', t: NOW, p: { x: { y: 1 } } }] }), NOW).ok).toBe(false);
    expect(checkBatch(batch({ events: Array.from({ length: LIMITS.batchEvents + 1 }, () => ({ e: 'session', t: NOW })) }), NOW).ok).toBe(
      false,
    );
    expect(checkBatch(batch({ events: [{ e: 'session', t: NOW, n: 0 }] }), NOW).ok).toBe(false);
    expect(checkBatch(batch({ events: [{ e: 'session', t: NOW, n: 1.5 }] }), NOW).ok).toBe(false);
  });

  it('take a full perf snapshot and an anomaly', () => {
    const p = { why: 'end', secs: 240, fps: 58, p5: 41, long: 3, lv0: 'high', lvMin: 'phone', lv: 'high', mobs: 210, nth: 2, heap: 96,
      heapUp: 12, tex: 140, texUp: 4, texMB: 88, nodes: 2400, nodesUp: 1900 };
    expect(Object.keys(p).length).toBeLessThanOrEqual(LIMITS.props);
    const lost = { kind: 'webgl_lost', place: 'run', wave: 9, heap: 300, tex: 180, texMB: 210, nodes: 3000 };
    const error = { kind: 'error', place: 'run', msg: 'x is undefined', src: 'index-abc.js:1:2345', wave: 9 };
    expect(
      checkBatch(batch({ events: [{ e: 'perf', t: NOW, p }, { e: 'anomaly', t: NOW, p: lost }, { e: 'anomaly', t: NOW, p: error }] }), NOW)
        .ok,
    ).toBe(true);
    const tooMany = Object.fromEntries(Array.from({ length: LIMITS.props + 1 }, (_, i) => [`k${i}`, i]));
    expect(checkBatch(batch({ events: [{ e: 'perf', t: NOW, p: tooMany }] }), NOW).ok).toBe(false);
  });

  it('refuse a run that could not have happened', () => {
    expect(checkRun(run()).ok).toBe(true);
    expect(checkRun(run({ won: true, wave: LIMITS.waves, tenths: 8000 })).ok).toBe(true);
    expect(checkRun(run({ won: true, wave: 30 })).ok).toBe(false);
    expect(checkRun(run({ wave: 20, tenths: 20 * LIMITS.minSecondsPerWave * 10 - 1 })).ok).toBe(false);
    expect(checkRun(run({ chapter: LIMITS.chapters + 1 })).ok).toBe(false);
    expect(checkRun(run({ level: 0 })).ok).toBe(false);
  });

  it('rank a win over any loss, then waves, then the faster time', () => {
    expect(runScore({ won: true, wave: 50, tenths: 9000 })).toBeGreaterThan(runScore({ won: false, wave: 50, tenths: 100 }));
    expect(runScore({ won: false, wave: 21, tenths: 9000 })).toBeGreaterThan(runScore({ won: false, wave: 20, tenths: 100 }));
    expect(runScore({ won: true, wave: 50, tenths: 7000 })).toBeGreaterThan(runScore({ won: true, wave: 50, tenths: 7001 }));
  });
});

describe('routes', () => {
  it('answers /health only while the database does', async () => {
    vi.useFakeTimers();
    try {
      const d = deps();
      expect(await route(req('GET', '/health'), d)).toEqual({ status: 200, body: { ok: true } });
      d.store.ping = () => Promise.reject(new Error('down'));
      expect((await route(req('GET', '/health'), d)).status).toBe(503);
      // a database that never answers: unhealthy after HEALTH_TIMEOUT_MS, not a hung check
      d.store.ping = () => new Promise(() => {});
      const hung = route(req('GET', '/health'), d);
      await vi.advanceTimersByTimeAsync(HEALTH_TIMEOUT_MS);
      expect((await hung).status).toBe(503);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a checked batch and refuses the rest', async () => {
    const d = deps();
    expect((await route(req('POST', '/v1/events', batch()), d)).status).toBe(204);
    expect((await route(req('POST', '/v1/events', batch({ host: 'x' })), d)).status).toBe(400);
    expect(d.store.events.length).toBe(1);
    expect(d.store.events[0].at).toBe(NOW);
  });

  it('keeps a numbered event once when its batch comes again, and counts the run once', async () => {
    const d = deps();
    const end = { e: 'run_end', t: NOW - 500, n: 2,
      p: { chapter: 1, hard: false, won: true, wave: 50, tenths: 9000, kills: 900, level: 30 } };
    const first = batch({ events: [{ e: 'run_start', t: NOW - 1000, n: 1, p: { chapter: 1, hard: false } }, end] });
    await route(req('POST', '/v1/events', first), d);
    const progress = structuredClone(d.store.players.get(INSTALL)!.progress);
    // the reply was lost: the same two go again with a newer one
    await route(req('POST', '/v1/events', { ...first, events: [...first.events, { e: 'leave', t: NOW, n: 3 }] }), d);
    expect(d.store.events.map((b) => b.events.map((e) => e.n))).toEqual([[1, 2], [3]]);
    expect(d.store.players.get(INSTALL)!.progress).toEqual(progress);
    // another launch numbers from 1 again
    await route(req('POST', '/v1/events', batch({ session: 'session02', events: [{ e: 'session', t: NOW, n: 1 }] })), d);
    expect(d.store.events).toHaveLength(3);
  });

  it('keeps who a new install is from the request, once', async () => {
    const d = deps();
    const ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36';
    await route(req('POST', '/v1/events', batch(), { 'user-agent': ua, 'cf-ipcountry': 'EG' }), d);
    await route(req('POST', '/v1/events', batch(), { 'cf-ipcountry': 'DE' }), d);
    expect(d.store.players.get(INSTALL)!.aud).toEqual({ device: 'mobile', browser: 'Chrome', os: 'Android', country: 'EG',
      app: 'browser' });
  });

  it('drops what a headless browser sends', async () => {
    const d = deps();
    const ua = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36';
    expect((await route(req('POST', '/v1/events', batch(), { 'user-agent': ua }), d)).status).toBe(204);
    expect(d.store.events).toHaveLength(0);
    expect(d.store.players.has(INSTALL)).toBe(false);
    expect((await route(req('GET', '/v1/beacon?h=web&s=open_touch&b=abc1234', undefined, { 'user-agent': ua }), d)).status).toBe(204);
    expect((await d.store.stats(1, NOW, 'web')).beacons).toEqual([]);
  });

  it("keeps each install's best run per board and ranks it", async () => {
    const d = deps();
    const first = await route(req('POST', '/v1/runs', post()), d);
    expect(first.body).toMatchObject({ board: 'c1', rank: 1, best: true, tag: tagOf(INSTALL, 'salt') });
    // a worse run does not replace it, a better one from someone else goes above
    expect((await route(req('POST', '/v1/runs', post({ wave: 10, tenths: 1000 })), d)).body).toMatchObject({ best: false, rank: 1 });
    await route(req('POST', '/v1/runs', post({ install: 'zzzzzzzz9999', wave: 30, tenths: 5000 })), d);
    await route(req('POST', '/v1/runs', post({ hard: true })), d);
    const b = await route(req('GET', '/v1/boards/c1', undefined, { 'x-hk-install': INSTALL }), d);
    const body = b.body as { total: number; rows: { wave: number; tag: string }[]; mine: { rank: number } };
    expect(body.total).toBe(2);
    expect(body.rows.map((r) => r.wave)).toEqual([30, 20]);
    expect(body.mine.rank).toBe(2);
    // the install id itself never goes out
    expect(JSON.stringify(b.body)).not.toContain(INSTALL);
    expect(((await route(req('GET', '/v1/boards/c1h'), d)).body as { total: number }).total).toBe(1);
    expect((await route(req('GET', '/v1/boards/c21'), d)).status).toBe(400);
  });

  it('shows portal names from CrazyGames and dice names from everyone', async () => {
    const d = deps();
    const dice = packDice(3, 7, 42);
    await route(req('POST', '/v1/runs', post()), d);
    await route(req('POST', '/v1/runs', post({ install: 'zzzzzzzz9999', wave: 30, tenths: 5000, name: 'kicker42' })), d);
    expect((await route(req('POST', '/v1/name', { install: INSTALL, host: 'web', dice }), d)).body).toEqual({ ok: true });
    // only a portal with accounts names players in text, and a dice name has to be one
    expect((await route(req('POST', '/v1/name', { install: INSTALL, host: 'web', name: 'Iron Head' }), d)).status).toBe(400);
    expect((await route(req('POST', '/v1/name', { install: INSTALL, host: 'web', dice: 0 }), d)).status).toBe(400);
    expect((await route(req('POST', '/v1/name', { install: INSTALL, host: 'crazygames', name: 'Sh1t head' }), d)).status).toBe(400);
    // a run whose name is refused still counts, under the name kept before
    expect((await route(req('POST', '/v1/runs', post({ wave: 25, tenths: 4000, host: 'poki', name: 'Iron Head' })), d)).status).toBe(200);
    const b = (await route(req('GET', '/v1/boards/c1', undefined, { 'x-hk-install': INSTALL }), d)).body as {
      rows: { name: string; dice: number }[];
      mine: { dice: number };
    };
    expect(b.rows.map((r) => [r.name, r.dice])).toEqual([['kicker42', 0], ['', dice]]);
    expect(b.mine.dice).toBe(dice);
    // signing in to the portal later swaps the dice name for the account's
    await route(req('POST', '/v1/name', { install: INSTALL, host: 'crazygames', name: 'IronHead' }), d);
    expect(((await route(req('GET', '/v1/boards/c1'), d)).body as { rows: { name: string; dice: number }[] }).rows[1]).toMatchObject({
      name: 'IronHead',
      dice: 0,
    });
    // and so does Game Center's nickname on iOS
    expect((await route(req('POST', '/v1/name', { install: INSTALL, host: 'ios', name: 'Sh1t head' }), d)).status).toBe(400);
    await route(req('POST', '/v1/name', { install: INSTALL, host: 'ios', name: 'KickerGC' }), d);
    expect(((await route(req('GET', '/v1/boards/c1'), d)).body as { rows: { name: string }[] }).rows[1].name).toBe('KickerGC');
    expect((await route(req('POST', '/v1/name', { install: INSTALL, host: 'web', dice }), deps({ allow: () => false }))).status).toBe(429);
  });

  it('packs every dice name into one integer and back', () => {
    expect(unpackDice(packDice(15, 15, DICE.numMax))).toEqual({ adj: 15, noun: 15, num: DICE.numMax });
    expect(unpackDice(packDice(0, 0, DICE.numMin))).toEqual({ adj: 0, noun: 0, num: DICE.numMin });
    expect(unpackDice(packDice(15, 15, DICE.numMax) + 1)).toBeNull();
    expect(unpackDice(rollDice(() => 0.9999999))).toEqual({ adj: 15, noun: 15, num: DICE.numMax });
    expect(unpackDice(rollDice(() => 0))).toEqual({ adj: 0, noun: 0, num: DICE.numMin });
  });

  it('takes portal names in any script and refuses rude or staff ones however spelt', () => {
    for (const ok of ['小和尚', 'Kicker Monk', 'Сергей_7', '김민수', 'glass', 'Computer', 'Rick Tracy', 'Shotgun', 'Slot 2024', 'Bob 1987'])
      expect(checkName(ok)).toMatchObject({ ok: true });
    expect(checkName('a')).toEqual({ ok: false, why: 'length' });
    expect(checkName('x'.repeat(LIMITS.nameMax + 1))).toEqual({ ok: false, why: 'length' });
    expect(checkName('<b>hi</b>')).toEqual({ ok: false, why: 'chars' });
    expect(checkName('😀😀')).toEqual({ ok: false, why: 'chars' });
    for (const rude of ['F u c k', 'F4ck off', 'sh1t', 'b1tch', '5lut', 'f4ggot', 'a55', 'D1ck', 'big ass', '傻逼玩家', 'Admin',
      'ＡＤＭＩＮ', 'kurwa_mac']) expect(checkName(rude)).toEqual({ ok: false, why: 'rude' });
  });

  it('guards the stats with the admin key and limits each caller', async () => {
    expect((await route(req('GET', '/v1/stats'), deps())).status).toBe(401);
    expect((await route(req('GET', '/v1/stats', undefined, { authorization: 'Bearer nope' }), deps())).status).toBe(401);
    expect((await route(req('GET', '/v1/stats?days=7', undefined, { authorization: 'Bearer key' }), deps())).status).toBe(200);
    expect((await route(req('GET', '/v1/stats?host=poki', undefined, { authorization: 'Bearer key' }), deps())).status).toBe(200);
    expect((await route(req('GET', '/v1/stats?host=steam', undefined, { authorization: 'Bearer key' }), deps())).status).toBe(400);
    expect((await route(req('GET', '/v1/stats?days=1&to=2026-10-09', undefined, { authorization: 'Bearer key' }), deps())).status).toBe(
      200,
    );
    expect((await route(req('GET', '/v1/stats?exp=first20:short&testers=1', undefined, { authorization: 'Bearer key' }), deps())).status)
      .toBe(200);
    expect((await route(req('GET', '/v1/stats?exp=first20', undefined, { authorization: 'Bearer key' }), deps())).status).toBe(200);
    expect((await route(req('GET', '/v1/stats?exp=First$', undefined, { authorization: 'Bearer key' }), deps())).status).toBe(400);
    for (const to of ['2026-13-01', '2026-02-30', 'yesterday', '2026-1-9']) {
      expect((await route(req('GET', `/v1/stats?to=${to}`, undefined, { authorization: 'Bearer key' }), deps())).status).toBe(400);
    }
    expect((await route(req('GET', '/v1/stats', undefined, { authorization: 'Bearer key' }), deps({ adminKey: '' }))).status).toBe(401);
    expect((await route(req('POST', '/v1/runs', post()), deps({ allow: () => false }))).status).toBe(429);
    expect((await route(req('GET', '/nope'), deps())).status).toBe(404);
  });

  it('limits the runs of one install, from however many addresses, with its own error', async () => {
    let t = NOW;
    const limiter = new Limiter(RATES, () => t);
    const d = deps({ allow: limiter.allow.bind(limiter), now: () => t });
    // each from a new address: the address buckets never fill, the install's does
    const send = (n: number, install = INSTALL) =>
      route({ ...req('POST', '/v1/runs', post({ install, wave: 20 + (n % 10) })), ip: `10.0.0.${n}` }, d);
    for (let n = 0; n < RATES.install.burst; n++) expect((await send(n)).status).toBe(200);
    expect(await send(99)).toEqual(INSTALL_LIMITED);
    expect(INSTALL_LIMITED).toEqual({ status: 429, body: { error: 'install rate' } });
    // the challenge's runs draw on the same bucket
    expect(await route(req('POST', '/v1/challenge/runs', { challenge: 'd20261005', run: run(), replay }), d)).toEqual(INSTALL_LIMITED);
    // another install is not held back, and the first one's bucket refills
    expect((await send(100, 'otherinst123')).status).toBe(200);
    t += 60_000 / RATES.install.perMinute;
    expect((await send(101)).status).toBe(200);
    expect(await send(102)).toEqual(INSTALL_LIMITED);
  });

  it('counts anonymous load checkpoints by day, host and build, and refuses unknown ones', async () => {
    const d = deps();
    for (let i = 0; i < 3; i++) expect((await route(req('GET', '/v1/beacon?h=crazygames&s=open_touch&b=abc1234'), d)).status).toBe(204);
    expect((await route(req('GET', '/v1/beacon?h=crazygames&s=loaded_touch&b=abc1234&ms=2400'), d)).status).toBe(204);
    expect((await route(req('GET', '/v1/beacon?h=crazygames&s=art_touch&b=abc1234&ms=1900'), d)).status).toBe(204);
    expect((await route(req('GET', '/v1/beacon?h=crazygames&s=quit_touch&b=abc1234&ms=75000'), d)).status).toBe(204);
    expect((await route(req('GET', '/v1/beacon?h=crazygames&s=quit_touch&b=abc1234&ms=-1'), d)).status).toBe(400);
    expect((await route(req('GET', '/v1/beacon?h=web&s=open_touch&b=abc1234'), d)).status).toBe(204);
    expect((await route(req('GET', '/v1/beacon?h=steam&s=open_touch&b=abc1234'), d)).status).toBe(400);
    expect((await route(req('GET', '/v1/beacon?h=web&s=opened&b=abc1234'), d)).status).toBe(400);
    expect((await route(req('GET', '/v1/beacon?h=web&s=open_touch&b=a/b'), d)).status).toBe(400);
    expect((await route(req('GET', '/v1/beacon?h=web&s=open_touch&b=x'), deps({ allow: () => false }))).status).toBe(429);
    const s = await d.store.stats(1, NOW, 'crazygames');
    expect(s.beacons).toEqual([
      { day: '2026-10-05', build: 'abc1234', step: 'art_touch', n: 1, t: { 2: 1 } },
      { day: '2026-10-05', build: 'abc1234', step: 'loaded_touch', n: 1, t: { 3: 1 } },
      { day: '2026-10-05', build: 'abc1234', step: 'open_touch', n: 3 },
      { day: '2026-10-05', build: 'abc1234', step: 'quit_touch', n: 1, t: { '60+': 1 } },
    ]);
  });

  it('keeps a problem report with its replay, for the operator only', async () => {
    const d = deps();
    const sent = await route(req('POST', '/v1/reports', report()), d);
    expect(sent.status).toBe(200);
    const id = (sent.body as { id: string }).id;
    expect(id).toMatch(/^[0-9a-f]{16}$/);
    expect((await route(req('GET', '/v1/reports'), d)).status).toBe(401);
    const list = await route(req('GET', '/v1/reports', undefined, { authorization: 'Bearer key' }), d);
    expect(list.body).toEqual([expect.objectContaining({ id, text: 'The boss got stuck', ticks: 900 })]);
    expect((list.body as object[])[0]).not.toHaveProperty('replay');
    const one = await route(req('GET', `/v1/reports/${id}`, undefined, { authorization: 'Bearer key' }), d);
    expect((one.body as { replay: { cmds: number[] } }).replay.cmds).toEqual(replay.cmds);
    expect((await route(req('GET', '/v1/reports/0123456789abcdef', undefined, { authorization: 'Bearer key' }), d)).status).toBe(404);
    expect((await route(req('POST', '/v1/reports', report()), deps({ allow: () => false }))).status).toBe(429);
  });

  it('refuses a broken report', () => {
    expect(checkReport(report()).ok).toBe(true);
    expect(checkReport(report({ replay: null, text: '' })).ok).toBe(true);
    expect(checkReport(report({ text: 'x'.repeat(LIMITS.reportText + 1) })).ok).toBe(false);
    expect(checkReport(report({ replay: { ...replay, cmds: [1, 2, 3] } })).ok).toBe(false);
    expect(checkReport(report({ replay: { ...replay, cmds: [1, 0, 0.5, 0, 0] } })).ok).toBe(false);
    expect(checkReport(report({ replay: { ...replay, config: 'x' } })).ok).toBe(false);
  });

  it('lists the newest reports first, as many as asked for', async () => {
    let t = NOW;
    const d = deps({ now: () => t++ });
    for (const text of ['a', 'b', 'c']) await route(req('POST', '/v1/reports', report({ text })), d);
    const admin = { authorization: 'Bearer key' };
    const list = async (
      q: string,
    ) => ((await route(req('GET', `/v1/reports${q}`, undefined, admin), d)).body as { text: string; at: number }[]);
    expect((await list('')).map((r) => r.text)).toEqual(['c', 'b', 'a']);
    expect((await list('?limit=2')).map((r) => r.text)).toEqual(['c', 'b']);
    // a nonsense limit falls back to the default rather than to nothing
    expect(await list('?limit=0')).toHaveLength(3);
    expect((await list(''))[0].at).toBe(NOW + 2);
  });

  it('takes the longest replay a client sends inside the body limit', () => {
    // the client drops a replay past replayNumbers; four hours of a stick turning every tick
    const cmds: number[] = [];
    for (let i = 0; cmds.length < LIMITS.replayNumbers; i++) cmds.push(LIMITS.maxSeconds * 30 - i, 0, 65535 - (i % 9), 255, 2 + 4 * 3);
    const big = report({ text: 'x'.repeat(LIMITS.reportText), device: 'd'.repeat(LIMITS.device), replay: { ...replay, cmds } });
    expect(checkReport(big).ok).toBe(true);
    expect(Buffer.byteLength(JSON.stringify(big))).toBeLessThan(LIMITS.reportBytes);
    expect(checkReport(report({ replay: { ...replay, cmds: [...cmds, 1, 0, 0, 0, 0] } })).ok).toBe(false);
  });

  it('refuses a report missing what an operator needs to read it', () => {
    expect(checkReport(report({ device: 'd'.repeat(LIMITS.device + 1) })).ok).toBe(false);
    expect(checkReport(report({ chapter: LIMITS.chapters + 1 })).ok).toBe(false);
    expect(checkReport(report({ wave: LIMITS.arenaWaves + 1 })).ok).toBe(false);
    expect(checkReport(report({ install: 'short' })).ok).toBe(false);
    expect(checkReport(report({ replay: { ...replay, tick: -1 } })).ok).toBe(false);
    expect(checkReport(report({ replay: { ...replay, config: { pad: 'x'.repeat(LIMITS.replayConfig) } } })).ok).toBe(false);
  });

  it("refills each caller's bucket over time", () => {
    let t = 0;
    const l = new Limiter({ runs: { burst: 2, perMinute: 6 } }, () => t);
    expect([l.allow('runs', 'a'), l.allow('runs', 'a'), l.allow('runs', 'a')]).toEqual([true, true, false]);
    expect(l.allow('runs', 'b')).toBe(true);
    t += 10_000;
    expect(l.allow('runs', 'a')).toBe(true);
    expect(l.allow('runs', 'a')).toBe(false);
    expect(l.allow('other', 'a')).toBe(true);
  });

  it('forgets the callers whose buckets have refilled, so the map does not grow forever', () => {
    let t = 0;
    const l = new Limiter({ runs: { burst: 2, perMinute: 1 } }, () => t);
    for (let i = 0; i < 1000; i++) l.allow('runs', `ip${i}`);
    expect(l.size).toBe(1000);
    t += Limiter.SWEEP_MS;
    l.allow('runs', 'late');
    expect(l.size).toBe(1);
    // a caller still short of tokens is kept, and stays limited
    t += 1;
    l.allow('runs', 'late');
    l.allow('runs', 'late');
    t += Limiter.SWEEP_MS - 1;
    l.allow('runs', 'other');
    expect(l.size).toBe(2);
  });
});

describe('rateOf', () => {
  it('names every limited route from its method and path, before the body is read', () => {
    expect(rateOf('POST', '/v1/runs')).toBe('runs');
    expect(rateOf('POST', '/v1/reports')).toBe('reports');
    expect(rateOf('POST', '/v1/replays')).toBe('replays');
    expect(rateOf('POST', '/v1/challenge/runs')).toBe('challenge');
    expect(rateOf('POST', '/v1/cloud/new')).toBe('cloudNew');
    expect(rateOf('POST', '/v1/cloud/write')).toBe('cloud');
    expect(rateOf('GET', '/v1/boards/2026-W40')).toBe('boards');
    expect(rateOf('GET', '/v1/beacon')).toBe('beacons');
    expect(rateOf('GET', '/health')).toBeNull();
    expect(rateOf('GET', '/v1/stats')).toBeNull();
  });
});
