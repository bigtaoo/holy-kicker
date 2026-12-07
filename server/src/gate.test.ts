import { describe, expect, it, vi } from 'vitest';
import { GATE_TTL_MS, GateBook, gateRoute } from './gate';
import { GATE_LIMITS, checkGateRules, gateAction, gateAsk, gateFor, type GateAsk, type GateRule } from './protocol';
import { route, type Deps, type Req } from './routes';
import { MemoryStore } from './store';

const NOW = Date.parse('2026-12-07T12:00:00Z');
const ASK: GateAsk = { host: 'web', game: 'monk', build: '1.0.0+abc1234', engine: 58 };

function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Req {
  const [pathname, query = ''] = path.split('?');
  return { method, path: pathname, query: new URLSearchParams(query), headers, body, ip: '1.2.3.4' };
}

const ADMIN = { authorization: 'Bearer key' };
const askPath = (q: Record<string, string> = {}) => `/v1/gate?${new URLSearchParams({ h: 'web', g: 'monk', b: '1.0.0+abc1234', e: '58', ...q })}`;

describe('gateFor', () => {
  it('plays when no rule fits, and every field narrows a rule', () => {
    expect(gateFor([], ASK)).toBe('play');
    const misses: GateRule[] = [
      { action: 'stop', host: 'playgama', all: true },
      { action: 'stop', game: 'corgi', all: true },
      { action: 'stop', build: '1.0.0+other' },
      { action: 'stop', engineBelow: 58 },
    ];
    expect(gateFor(misses, ASK)).toBe('play');
    expect(gateFor([{ action: 'stop', engineBelow: 59 }], ASK)).toBe('stop');
    expect(gateFor([{ action: 'reload', build: ASK.build, host: 'web', game: 'monk' }], ASK)).toBe('reload');
    expect(gateFor([{ action: 'reload', all: true }], ASK)).toBe('reload');
  });

  it('lets a stop beat a reload whatever the order', () => {
    const reload: GateRule = { action: 'reload', all: true };
    const stop: GateRule = { action: 'stop', build: ASK.build };
    expect(gateFor([reload, stop], ASK)).toBe('stop');
    expect(gateFor([stop, reload], ASK)).toBe('stop');
  });
});

describe('gateAsk and gateAction', () => {
  it('reads a build question, the game monk when unsaid', () => {
    expect(gateAsk(new URLSearchParams('h=playgama&b=1.2%2Bx&e=7'))).toEqual({ host: 'playgama', game: 'monk', build: '1.2+x', engine: 7 });
    expect(gateAsk(new URLSearchParams('h=web&g=corgi&b=b&e=58'))?.game).toBe('corgi');
  });

  it('turns away hosts that do not ask and odd fields', () => {
    const odd = ['h=ios&b=b&e=1', 'h=web&g=cat&b=b&e=1', 'h=web&b=&e=1', 'h=web&b=a%20b&e=1', `h=web&b=${'x'.repeat(33)}&e=1`, 'h=web&b=b&e=', 'h=web&b=b&e=1234567', 'h=web&b=b&e=-1'];
    for (const q of odd) expect(gateAsk(new URLSearchParams(q)), q).toBeNull();
  });

  it('takes only the three actions from a reply', () => {
    expect(gateAction({ action: 'stop' })).toBe('stop');
    expect(gateAction({ action: 'play' })).toBe('play');
    for (const r of [null, undefined, 'stop', {}, { action: 'halt' }, { action: 1 }]) expect(gateAction(r)).toBeNull();
  });
});

describe('checkGateRules', () => {
  it('keeps the known fields of good rules', () => {
    const stop = { action: 'stop', host: 'web', game: 'corgi', build: 'b1', engineBelow: 50, note: 'crash on load', at: NOW };
    expect(checkGateRules({ rules: [stop, { action: 'reload', all: true }] })).toEqual({ ok: true, value: [stop, { action: 'reload', all: true }] });
    expect(checkGateRules({ rules: [] })).toEqual({ ok: true, value: [] });
  });

  it('says what is wrong with a bad list or rule', () => {
    const bad: [unknown, string][] = [
      [null, 'bad rules'],
      [{ rules: 'x' }, 'bad rules'],
      [{ rules: Array.from({ length: GATE_LIMITS.rules + 1 }, () => ({ action: 'stop', all: true })) }, 'bad rules'],
      [{ rules: [null] }, 'bad rule'],
      [{ rules: [{ action: 'stop', all: true, extra: 1 }] }, 'unknown field'],
      [{ rules: [{ action: 'play', all: true }] }, 'bad action'],
      [{ rules: [{ action: 'stop', host: 'ios', all: true }] }, 'bad host'],
      [{ rules: [{ action: 'stop', game: 'cat', all: true }] }, 'bad game'],
      [{ rules: [{ action: 'stop', build: 'a b' }] }, 'bad build'],
      [{ rules: [{ action: 'stop', engineBelow: 0 }] }, 'bad engine'],
      [{ rules: [{ action: 'stop', engineBelow: 1.5 }] }, 'bad engine'],
      [{ rules: [{ action: 'stop', all: false }] }, 'bad all'],
      [{ rules: [{ action: 'stop', all: true, note: 'x'.repeat(GATE_LIMITS.note + 1) }] }, 'bad note'],
      [{ rules: [{ action: 'stop', all: true, at: -5 }] }, 'bad at'],
      // a slip of the flags (only a host) must not stop every build on it
      [{ rules: [{ action: 'stop', host: 'web' }] }, 'rule too wide'],
    ];
    for (const [body, reason] of bad) expect(checkGateRules(body), reason).toEqual({ ok: false, reason });
  });
});

describe('GateBook', () => {
  it('reads the store once per TTL, one read for callers at the same time', async () => {
    let now = NOW;
    const store = new MemoryStore();
    await store.setGateRules([{ action: 'stop', all: true }], NOW);
    const read = vi.spyOn(store, 'gateRules');
    const book = new GateBook(store, () => now);
    const [a, b] = await Promise.all([book.current(), book.current()]);
    expect(a).toEqual([{ action: 'stop', all: true }]);
    expect(b).toEqual(a);
    expect(read).toHaveBeenCalledTimes(1);
    now += GATE_TTL_MS - 1;
    await book.current();
    expect(read).toHaveBeenCalledTimes(1);
    now += 1;
    await book.current();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('keeps the last rules known when the store fails, none at first', async () => {
    let now = NOW;
    const store = new MemoryStore();
    const read = vi.spyOn(store, 'gateRules').mockRejectedValueOnce(new Error('down'));
    const book = new GateBook(store, () => now);
    expect(await book.current()).toEqual([]);
    await store.setGateRules([{ action: 'reload', all: true }], NOW);
    expect(await book.current()).toEqual([{ action: 'reload', all: true }]);
    now += GATE_TTL_MS;
    read.mockRejectedValueOnce(new Error('down'));
    expect(await book.current()).toEqual([{ action: 'reload', all: true }]);
  });

  it('takes a change at once and stamps new rules with the time', async () => {
    const store = new MemoryStore();
    const book = new GateBook(store, () => NOW);
    expect(await book.current()).toEqual([]);
    const kept = await book.set([{ action: 'stop', engineBelow: 50 }, { action: 'reload', all: true, at: 5 }]);
    expect(kept).toEqual([{ action: 'stop', engineBelow: 50, at: NOW }, { action: 'reload', all: true, at: 5 }]);
    expect(await book.current()).toEqual(kept);
    expect(await store.gateRules()).toEqual(kept);
  });
});

describe('gate routes', () => {
  const book = () => new GateBook(new MemoryStore(), () => NOW);

  it('answers a build question, 400 for a bad one', async () => {
    const b = book();
    expect(await gateRoute(req('GET', askPath()), b, false)).toEqual({ status: 200, body: { action: 'play' } });
    expect(await gateRoute(req('GET', askPath({ h: 'ios' })), b, false)).toEqual({ status: 400, body: { error: 'bad ask' } });
    expect(await gateRoute(req('POST', askPath()), b, false)).toEqual({ status: 404 });
  });

  it('lets only the operator read and set the rules', async () => {
    const b = book();
    expect(await gateRoute(req('GET', '/v1/admin/gate'), b, false)).toEqual({ status: 401 });
    expect(await gateRoute(req('POST', '/v1/admin/gate', { rules: [] }), b, false)).toEqual({ status: 401 });
    expect(await gateRoute(req('PUT', '/v1/admin/gate'), b, true)).toEqual({ status: 404 });
    expect(await gateRoute(req('POST', '/v1/admin/gate', { rules: [{ action: 'stop' }] }), b, true)).toEqual({ status: 400, body: { error: 'rule too wide' } });
    const set = await gateRoute(req('POST', '/v1/admin/gate', { rules: [{ action: 'stop', build: ASK.build, note: 'bad deploy' }] }), b, true);
    expect(set).toEqual({ status: 200, body: { rules: [{ action: 'stop', build: ASK.build, note: 'bad deploy', at: NOW }] } });
    expect(await gateRoute(req('GET', '/v1/admin/gate'), b, true)).toEqual(set);
    expect(await gateRoute(req('GET', askPath()), b, false)).toEqual({ status: 200, body: { action: 'stop' } });
    expect(await gateRoute(req('GET', askPath({ b: 'other' })), b, false)).toEqual({ status: 200, body: { action: 'play' } });
  });

  it('runs through route() with the admin key and the gate rate', async () => {
    const allow = vi.fn(() => true);
    const d = { store: new MemoryStore(), tagSalt: 'salt', adminKey: 'key', now: () => NOW, allow, resim: { push: () => {} } } as Deps;
    expect((await route(req('POST', '/v1/admin/gate', { rules: [{ action: 'reload', all: true }] }, ADMIN), d)).status).toBe(200);
    expect((await route(req('POST', '/v1/admin/gate', { rules: [] }, { authorization: 'Bearer nope' }), d)).status).toBe(401);
    expect(await route(req('GET', askPath()), d)).toEqual({ status: 200, body: { action: 'reload' } });
    expect(allow).toHaveBeenCalledWith('gate', '1.2.3.4');
  });
});
