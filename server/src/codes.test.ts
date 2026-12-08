import { describe, expect, it } from 'vitest';
import { CODE_CAPS, codeHash, liveGroups, madeCode, rowsOf } from './codes';
import { MemoryLiveVault } from './liveVault';
import { CODE_LIMITS, checkCodeChange, checkRedeem, checkReward, isDayNumber, readGiftCode, redeemAnswer, utcDay, type CodeRow } from './protocol';
import { RATES, rateOf, route, tagOf, type Deps, type Req } from './routes';
import { MemoryStore } from './store';

const NOW = Date.parse('2026-12-07T12:00:00Z');
const INSTALL = 'abcdefgh1234';
const ADMIN = { authorization: 'Bearer key' };

function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Req {
  return { method, path, query: new URLSearchParams(), headers, body, ip: '1.2.3.4' };
}

function deps(over: Partial<Deps> = {}) {
  const vault = new MemoryLiveVault();
  let n = 0;
  const d: Deps = {
    store: new MemoryStore(), tagSalt: 'salt', adminKey: 'key', now: () => NOW, allow: () => true,
    resim: { push: () => {} }, live: { vault, newId: () => (++n).toString(16).padStart(8, '0') }, ...over,
  };
  return { d, vault };
}

const ask = (code: string, o: object = {}) => ({ install: INSTALL, code, host: 'web', ...o });
const add = (code: string, o: object = {}) => req('POST', '/v1/admin/codes', { add: { code, reward: { copper: 500, jade: 20 }, ...o } }, ADMIN);

describe('the wire', () => {
  it('reads a code as a player types it', () => {
    expect(readGiftCode(' snow-2026 ')).toBe('SNOW2026');
    expect(readGiftCode('ab cd ef')).toBe('ABCDEF');
    expect(readGiftCode('abc')).toBeNull();
    expect(readGiftCode('x'.repeat(17))).toBeNull();
    expect(readGiftCode('SNÖW2026')).toBeNull();
  });

  it('checks rewards against the caps from balance.json', () => {
    expect(CODE_CAPS).toEqual({ copper: 5000, jade: 300, drops: 3 });
    expect(checkReward({ copper: 5000, drops: 0 }, CODE_CAPS)).toEqual({ ok: true, value: { copper: 5000 } });
    expect(checkReward({ copper: 5001 }, CODE_CAPS)).toEqual({ ok: false, reason: 'copper over 5000' });
    expect(checkReward({ dye: 1 }, CODE_CAPS).ok).toBe(false);
    expect(checkReward({ jade: 1.5 }, CODE_CAPS).ok).toBe(false);
    expect(checkReward({ jade: 0 }, CODE_CAPS)).toEqual({ ok: false, reason: 'empty reward' });
    expect(checkReward([], null).ok).toBe(false);
  });

  it('checks the operator\'s changes', () => {
    const reward = { jade: 10 };
    expect(checkCodeChange({ add: { code: 'snow-2026', reward, uses: 100, from: 20261201, to: 20261231, game: 'monk', note: 'n' } }, CODE_CAPS))
      .toEqual({ ok: true, value: { add: { code: 'SNOW2026', reward, uses: 100, from: 20261201, to: 20261231, game: 'monk', note: 'n' } } });
    expect(checkCodeChange({ batch: { n: 20, prefix: 'yt', reward } }, CODE_CAPS)).toEqual({ ok: true, value: { batch: { n: 20, prefix: 'YT', reward } } });
    expect(checkCodeChange({ stop: '0000000a' }, CODE_CAPS)).toEqual({ ok: true, value: { stop: '0000000a' } });
    const bad = [
      {}, [], { add: null }, { add: { code: 'SNOW2026', reward }, stop: '0000000a' }, { add: { code: 'no', reward } },
      { add: { code: 'SNOW2026', reward, extra: 1 } }, { add: { code: 'SNOW2026', reward, uses: 0 } },
      { add: { code: 'SNOW2026', reward, from: 20261232 } }, { add: { code: 'SNOW2026', reward, from: 20261210, to: 20261201 } },
      { add: { code: 'SNOW2026', reward, game: 'cat' } }, { add: { code: 'SNOW2026', reward, note: 'x'.repeat(201) } },
      { batch: { n: 0, reward } }, { batch: { n: 501, reward } }, { batch: { n: 2, reward, uses: 2 } }, { batch: { n: 2, reward, prefix: 'TOOLONG' } },
      { batch: { n: 2, reward, prefix: 'a-b' } }, { stop: 'zz' }, { what: 1 },
    ];
    for (const b of bad) expect(checkCodeChange(b, CODE_CAPS).ok, JSON.stringify(b)).toBe(false);
  });

  it('checks a player\'s ask and reads the answer', () => {
    expect(checkRedeem(ask('snow 2026', { game: 'corgi' }), 8, 64)).toEqual({ ok: true, value: { install: INSTALL, code: 'SNOW2026', host: 'web', game: 'corgi' } });
    for (const b of [null, ask('x'), ask('SNOW2026', { install: 'short' }), ask('SNOW2026', { host: 'Web!' }), ask('SNOW2026', { game: 'cat' }), ask('S'.repeat(41))]) {
      expect(checkRedeem(b, 8, 64).ok).toBe(false);
    }
    expect(redeemAnswer({ id: '0000000a', reward: { copper: 5 }, again: true })).toEqual({ id: '0000000a', reward: { copper: 5 }, again: true });
    expect(redeemAnswer({ id: 'nope', reward: { copper: 5 } })).toBeNull();
    expect(redeemAnswer({ id: '0000000a', reward: {} })).toBeNull();
    expect(redeemAnswer(null)).toBeNull();
  });

  it('knows real days', () => {
    expect(isDayNumber(20261231)).toBe(true);
    expect(isDayNumber(20270229)).toBe(false);
    expect(isDayNumber('20261231')).toBe(false);
    expect(utcDay(Date.parse('2026-12-31T23:59:59Z'))).toBe(20261231);
  });

  it('makes codes a player can read', () => {
    const code = madeCode('YT');
    expect(code).toMatch(/^YT[A-HJKMNP-Z2-9]{8}$/);
    expect(madeCode('', () => 0)).toBe('AAAAAAAA');
  });
});

describe('redeeming', () => {
  it('pays a code once per install, counts its uses and keeps only its hash', async () => {
    const { d, vault } = deps();
    expect((await route(add('SNOW2026', { uses: 2 }), d)).status).toBe(200);
    const [doc] = await vault.codes();
    expect(doc.hash).toBe(codeHash('SNOW2026', 'salt'));
    expect(JSON.stringify([...vault.docs.values()])).not.toContain('SNOW2026');
    const first = await route(req('POST', '/v1/codes/redeem', ask('snow-2026')), d);
    expect(first).toEqual({ status: 200, body: { id: '00000001', reward: { copper: 500, jade: 20 } } });
    expect(await route(req('POST', '/v1/codes/redeem', ask('SNOW2026')), d)).toEqual({ status: 200, body: { id: '00000001', reward: { copper: 500, jade: 20 }, again: true } });
    expect((await route(req('POST', '/v1/codes/redeem', ask('SNOW2026', { install: 'other-install-1' })), d)).status).toBe(200);
    expect(await route(req('POST', '/v1/codes/redeem', ask('SNOW2026', { install: 'third-install-1' })), d)).toEqual({ status: 409, body: { error: 'used up' } });
    // the refused install did not keep a claim: a code with room again would pay it
    expect(vault.claims.has(`00000001:${tagOf('third-install-1', 'salt')}`)).toBe(false);
    expect((await vault.codes())[0].used).toBe(2);
  });

  it('answers unknown, not yet, expired, stopped, another game\'s and a refused host', async () => {
    const { d } = deps();
    await route(add('FUTURE01', { from: 20261208 }), d);
    await route(add('PAST0001', { to: 20261206 }), d);
    await route(add('CORGI001', { game: 'corgi' }), d);
    await route(add('STOPPED1'), d);
    await route(req('POST', '/v1/admin/codes', { stop: '00000004' }, ADMIN), d);
    const r = (code: string, o: object = {}) => route(req('POST', '/v1/codes/redeem', ask(code, o)), d);
    expect(await r('NOSUCH01')).toEqual({ status: 404, body: { error: 'unknown' } });
    expect((await r('FUTURE01')).status).toBe(404);
    expect(await r('PAST0001')).toEqual({ status: 410, body: { error: 'expired' } });
    expect((await r('STOPPED1')).status).toBe(410);
    expect((await r('CORGI001')).status).toBe(404);
    expect((await r('CORGI001', { game: 'corgi' })).status).toBe(200);
    expect(await r('CORGI001', { host: 'ios', game: 'corgi' })).toEqual({ status: 403, body: { error: 'host' } });
    expect((await r('bad')).status).toBe(400);
  });

  it('pays one code of a batch per install', async () => {
    const { d } = deps();
    const made = await route(req('POST', '/v1/admin/codes', { batch: { n: 3, prefix: 'yt', reward: { drops: 1 } } }, ADMIN), d);
    const { id, made: codes } = made.body as { id: string; made: string[] };
    expect(codes).toHaveLength(3);
    for (const c of codes) expect(c).toMatch(/^YT/);
    const r = (code: string, install = INSTALL) => route(req('POST', '/v1/codes/redeem', ask(code, { install })), d);
    expect(await r(codes[0])).toEqual({ status: 200, body: { id, reward: { drops: 1 } } });
    expect(await r(codes[1])).toEqual({ status: 200, body: { id, reward: { drops: 1 }, again: true } });
    expect((await r(codes[1], 'other-install-1')).status).toBe(200);
    expect((await r(codes[0], 'third-install-1')).status).toBe(409);
    const [row] = ((await route(req('GET', '/v1/admin/codes', undefined, ADMIN), d)).body as { codes: CodeRow[] }).codes;
    expect(row).toMatchObject({ id, hint: 'YT', n: 3, uses: 3, used: 2 });
  });

  it('is charged per address before the body, then per install', async () => {
    expect(rateOf('POST', '/v1/codes/redeem')).toBe('codes');
    expect(RATES.codes.burst).toBeLessThanOrEqual(5);
    const asked: string[] = [];
    const { d } = deps({ allow: (route, key) => (asked.push(`${route}:${key}`), route !== 'codeInstall') });
    await route(add('SNOW2026'), d);
    expect(await route(req('POST', '/v1/codes/redeem', ask('SNOW2026')), d)).toEqual({ status: 429, body: { error: 'install rate' } });
    expect(asked).toEqual(['codes:1.2.3.4', `codeInstall:${tagOf(INSTALL, 'salt')}`]);
    const { d: none } = deps({ allow: () => false });
    expect((await route(req('POST', '/v1/codes/redeem', ask('SNOW2026')), none)).status).toBe(429);
  });

  it('answers 503 when the vault fails and 404 without one', async () => {
    const { d, vault } = deps();
    vault.codeByHash = async () => { throw new Error('down'); };
    expect((await route(req('POST', '/v1/codes/redeem', ask('SNOW2026')), d)).status).toBe(503);
    vault.codes = async () => { throw new Error('down'); };
    expect((await route(req('GET', '/v1/admin/codes', undefined, ADMIN), d)).status).toBe(503);
    expect((await route(req('POST', '/v1/codes/redeem', ask('SNOW2026')), { ...d, live: undefined })).status).toBe(404);
    expect((await route(req('GET', '/v1/codes/redeem'), d)).status).toBe(405);
  });
});

describe('the operator', () => {
  it('needs the key', async () => {
    const { d } = deps();
    expect((await route(req('GET', '/v1/admin/codes'), d)).status).toBe(401);
    expect((await route(req('GET', '/v1/admin/codes', undefined, { authorization: 'Bearer nope' }), d)).status).toBe(401);
    expect((await route(req('PUT', '/v1/admin/codes', {}, ADMIN), d)).status).toBe(405);
  });

  it('adds, lists and stops codes, and refuses a taken code, a bad change and an unknown id', async () => {
    const { d } = deps();
    const r1 = await route(add('SNOW2026', { uses: 50, note: 'stream', from: 20261201 }), d);
    expect(r1.body).toMatchObject({ id: '00000001', codes: [{ id: '00000001', hint: 'SNO', n: 1, uses: 50, used: 0, note: 'stream', from: 20261201, at: NOW }] });
    expect(await route(add('snow 2026'), d)).toEqual({ status: 409, body: { error: 'code taken' } });
    expect((await route(add('SNOW2027', { reward: { jade: 301 } }), d)).status).toBe(400);
    expect(await route(req('POST', '/v1/admin/codes', { stop: 'ffffffff' }, ADMIN), d)).toEqual({ status: 404, body: { error: 'no such code' } });
    const stopped = await route(req('POST', '/v1/admin/codes', { stop: '00000001' }, ADMIN), d);
    expect((stopped.body as { codes: CodeRow[] }).codes[0].stopped).toBe(true);
  });

  it('never reuses an id: a batch gets a group of its own, a single code no false "taken"', async () => {
    // the id source repeats itself: 00000001 again and again before it moves on
    const ids = ['00000001', '00000001', '00000002', '00000001', '00000002', '00000003', '00000004', '00000002', '00000005', '00000006'];
    let i = 0;
    let k = 0;
    const { d, vault } = deps();
    d.live = { vault, newId: () => ids[i++] ?? 'ffffffff', newCode: () => `CODE${String(++k).padStart(4, '0')}` };
    expect((await route(add('SNOW2026'), d)).body).toMatchObject({ id: '00000001' });
    expect((await route(add('SNOW2027'), d)).body).toMatchObject({ id: '00000002' });
    const batch = await route(req('POST', '/v1/admin/codes', { batch: { n: 2, reward: { copper: 100 } } }, ADMIN), d);
    expect(batch.body).toMatchObject({ id: '00000003' });
    const batch2 = await route(req('POST', '/v1/admin/codes', { batch: { n: 1, reward: { copper: 100 } } }, ADMIN), d);
    expect(batch2.body).toMatchObject({ id: '00000006' });
    const docs = [...vault.docs.values()];
    expect(docs.map((x) => x.id).sort()).toEqual(['00000001', '00000002', '00000004', '00000005', 'ffffffff']);
    expect(docs.filter((x) => x.group === '00000003').map((x) => x.id).sort()).toEqual(['00000004', '00000005']);
    // stopping one batch leaves the other redeemable
    await route(req('POST', '/v1/admin/codes', { stop: '00000003' }, ADMIN), d);
    expect(docs.length).toBe(5);
    expect([...vault.docs.values()].filter((x) => x.stopped).map((x) => x.id).sort()).toEqual(['00000004', '00000005']);
    // an id source that only repeats gives up instead of clashing
    d.live = { vault, newId: () => '00000001' };
    expect(await route(add('SNOW2028'), d)).toEqual({ status: 503, body: { error: 'codes clash' } });
  });

  it('caps live groups only: stopped and ended ones make room', async () => {
    const { d, vault } = deps();
    const base = { hint: 'A', reward: { copper: 1 }, uses: 1, used: 0, at: NOW };
    const many = Array.from({ length: CODE_LIMITS.groups }, (_, j) => {
      const id = `a${j.toString(16).padStart(7, '0')}`;
      return { ...base, id, hash: `h${j}`, group: id };
    });
    await vault.addCodes(many);
    expect(liveGroups(many, utcDay(NOW))).toBe(CODE_LIMITS.groups);
    expect(await route(add('SNOW2026'), d)).toEqual({ status: 409, body: { error: 'too many codes' } });
    await route(req('POST', '/v1/admin/codes', { stop: many[0].id }, ADMIN), d);
    vault.docs.get(many[1].id)!.to = utcDay(NOW) - 1;
    expect(liveGroups([...vault.docs.values()], utcDay(NOW))).toBe(CODE_LIMITS.groups - 2);
    expect((await route(add('SNOW2026'), d)).status).toBe(200);
    expect((await route(add('SNOW2027'), d)).status).toBe(200);
    expect((await route(add('SNOW2028'), d)).status).toBe(409);
  });

  it('lists groups newest first', () => {
    const base = { hash: 'h', hint: 'A', reward: { copper: 1 }, uses: 1, used: 0 };
    const rows = rowsOf([
      { ...base, id: '1', group: 'g1', at: 1 },
      { ...base, id: '2', group: 'g2', at: 2, used: 1, game: 'corgi', to: 20270101 },
      { ...base, id: '3', group: 'g2', at: 2 },
    ]);
    expect(rows.map((r) => [r.id, r.n, r.used])).toEqual([['g2', 2, 1], ['g1', 1, 0]]);
    expect(rows[0]).toMatchObject({ game: 'corgi', to: 20270101 });
  });
});
