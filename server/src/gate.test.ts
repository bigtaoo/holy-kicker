import { describe, expect, it, vi } from 'vitest';
import { GATE_RETRY_MS, GATE_TTL_MS, GateBook, gateRoute } from './gate';
import { GATE_LIMITS, checkGateChange, checkGateRule, gateAction, gateAnswer, gateAsk, gateField, gateFor, type GateAsk,
  type GateRule } from './protocol';
import { route, type Deps, type Req } from './routes';
import { MemoryStore } from './memoryStore';

const NOW = Date.parse('2026-12-07T12:00:00Z');
const ASK: GateAsk = { host: 'web', game: 'monk', build: '1.0.0+abc1234', engine: 58 };

function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Req {
  const [pathname, query = ''] = path.split('?');
  return { method, path: pathname, query: new URLSearchParams(query), headers, body, ip: '1.2.3.4' };
}

const ADMIN = { authorization: 'Bearer key' };
const askPath = (q: Record<string, string> = {}) =>
  `/v1/gate?${new URLSearchParams({ h: 'web', g: 'monk', b: '1.0.0+abc1234', e: '58', ...q }).toString()}`;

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

describe('gateAnswer', () => {
  const field: GateRule = { action: 'field', all: true };

  it('says the open field beside the action, only when a rule that fits asks for it', () => {
    expect(gateAnswer([], ASK)).toEqual({ action: 'play' });
    expect(gateAnswer([field], ASK)).toEqual({ action: 'play', field: true });
    const misses: GateRule[] = [
      { action: 'field', host: 'playgama' },
      { action: 'field', game: 'corgi' },
      { action: 'field', build: '1.0.0+other' },
      { action: 'field', engineBelow: 58 },
    ];
    expect(gateAnswer(misses, ASK)).toEqual({ action: 'play' });
    for (const r of [{ host: 'web' }, { game: 'monk' }, { build: ASK.build }, { engineBelow: 59 }] as const)
      expect(gateAnswer([...misses, { action: 'field', ...r }], ASK)).toEqual({ action: 'play', field: true });
  });

  it('holds beside a stop and a reload whatever the order, and changes neither', () => {
    for (const action of ['stop', 'reload'] as const) {
      const other: GateRule = { action, all: true };
      expect(gateAnswer([field, other], ASK)).toEqual({ action, field: true });
      expect(gateAnswer([other, field], ASK)).toEqual({ action, field: true });
      expect(gateAnswer([other], ASK)).toEqual({ action });
    }
  });

  it('is read from a clear yes alone', () => {
    expect(gateField({ action: 'play', field: true })).toBe(true);
    for (const r of [null, undefined, 'field', {}, { action: 'play' }, { field: 'yes' }, { field: 1 }]) expect(gateField(r)).toBe(false);
  });
});

describe('gateAsk and gateAction', () => {
  it('reads a build question, the game monk when unsaid', () => {
    expect(gateAsk(new URLSearchParams('h=playgama&b=1.2%2Bx&e=7'))).toEqual({ host: 'playgama', game: 'monk', build: '1.2+x', engine: 7 });
    expect(gateAsk(new URLSearchParams('h=web&g=corgi&b=b&e=58'))?.game).toBe('corgi');
  });

  it('turns away hosts that do not ask and odd fields', () => {
    const odd = ['h=ios&b=b&e=1', 'h=web&g=cat&b=b&e=1', 'h=web&b=&e=1', 'h=web&b=a%20b&e=1', `h=web&b=${'x'.repeat(33)}&e=1`,
      'h=web&b=b&e=', 'h=web&b=b&e=1234567', 'h=web&b=b&e=-1'];
    for (const q of odd) expect(gateAsk(new URLSearchParams(q)), q).toBeNull();
  });

  it('takes only the three actions from a reply', () => {
    expect(gateAction({ action: 'stop' })).toBe('stop');
    expect(gateAction({ action: 'play' })).toBe('play');
    for (const r of [null, undefined, 'stop', {}, { action: 'halt' }, { action: 1 }]) expect(gateAction(r)).toBeNull();
  });
});

describe('checkGateRule and checkGateChange', () => {
  it('keeps the known fields of a good rule', () => {
    const stop = { action: 'stop', host: 'web', game: 'corgi', build: 'b1', engineBelow: 50, note: 'crash on load' };
    expect(checkGateRule(stop)).toEqual({ ok: true, value: stop });
    expect(checkGateRule({ action: 'reload', all: true })).toEqual({ ok: true, value: { action: 'reload', all: true } });
    expect(checkGateRule({ action: 'field', host: 'web', all: true })).toEqual({ ok: true,
      value: { action: 'field', host: 'web', all: true } });
    // as wide as a stop, it has to say so
    expect(checkGateRule({ action: 'field', host: 'web' })).toEqual({ ok: false, reason: 'rule too wide' });
  });

  it('says what is wrong with a bad rule', () => {
    const bad: [unknown, string][] = [
      [null, 'bad rule'],
      [[], 'bad rule'],
      [{ action: 'stop', all: true, extra: 1 }, 'unknown field'],
      // the id and the time are the server's
      [{ action: 'stop', all: true, id: 'aaaa0001' }, 'unknown field'],
      [{ action: 'stop', all: true, at: 5 }, 'unknown field'],
      [{ action: 'play', all: true }, 'bad action'],
      [{ action: 'stop', host: 'ios', all: true }, 'bad host'],
      [{ action: 'stop', game: 'cat', all: true }, 'bad game'],
      [{ action: 'stop', build: 'a b' }, 'bad build'],
      [{ action: 'stop', engineBelow: 0 }, 'bad engine'],
      [{ action: 'stop', engineBelow: 1.5 }, 'bad engine'],
      [{ action: 'stop', all: false }, 'bad all'],
      [{ action: 'stop', all: true, note: 'x'.repeat(GATE_LIMITS.note + 1) }, 'bad note'],
      // a slip of the flags (only a host) must not stop every build on it
      [{ action: 'stop', host: 'web' }, 'rule too wide'],
    ];
    for (const [rule, reason] of bad) expect(checkGateRule(rule), reason).toEqual({ ok: false, reason });
  });

  it('takes exactly one change: add, remove by id or clear', () => {
    expect(checkGateChange({ add: { action: 'stop', build: 'b' } })).toEqual({ ok: true, value: { add: { action: 'stop', build: 'b' } } });
    expect(checkGateChange({ remove: '0123abcd' })).toEqual({ ok: true, value: { remove: '0123abcd' } });
    expect(checkGateChange({ clear: true })).toEqual({ ok: true, value: { clear: true } });
    expect(checkGateChange({ add: { action: 'stop' } })).toEqual({ ok: false, reason: 'rule too wide' });
    for (const id of ['2', '0123ABCD', 'x', 3]) expect(checkGateChange({ remove: id })).toEqual({ ok: false, reason: 'bad id' });
    for (const body of [null, [], {}, { clear: 1 }, { rules: [] }, { clear: true, remove: '0123abcd' }])
      expect(checkGateChange(body)).toEqual({ ok: false, reason: 'bad change' });
  });
});

/** A book on a memory store whose ids count up, its clock in the test's hands. */
function booked(at = { now: NOW }) {
  const store = new MemoryStore();
  let n = 0;
  const book = new GateBook(store, () => at.now, GATE_TTL_MS, GATE_RETRY_MS, () => (++n).toString(16).padStart(8, '0'));
  return { store, book, at };
}

/** Lets the store's settled reads run their callbacks. */
const settle = () => new Promise((done) => setTimeout(done, 0));

describe('GateBook', () => {
  it('reads the store once for callers at the same time, then answers from the last read while a new one runs', async () => {
    const { store, book, at } = booked();
    await store.addGateRule({ action: 'stop', all: true }, 9);
    const read = vi.spyOn(store, 'gateRules');
    const [a, b] = await Promise.all([book.current(), book.current()]);
    expect(a).toEqual([{ action: 'stop', all: true }]);
    expect(b).toEqual(a);
    expect(read).toHaveBeenCalledTimes(1);
    at.now += GATE_TTL_MS - 1;
    await book.current();
    expect(read).toHaveBeenCalledTimes(1);
    // stale: answered at once from the last read, the fresh read behind it
    await store.clearGateRules(NOW);
    at.now += 1;
    expect(await book.current()).toEqual([{ action: 'stop', all: true }]);
    expect(read).toHaveBeenCalledTimes(2);
    await settle();
    expect(await book.current()).toEqual([]);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('keeps the last rules known when the store fails, none at first, and leaves the store alone a while', async () => {
    const { store, book, at } = booked();
    const read = vi.spyOn(store, 'gateRules').mockRejectedValue(new Error('down'));
    expect(await book.current()).toEqual([]);
    expect(await book.current()).toEqual([]);
    at.now += GATE_RETRY_MS - 1;
    expect(await book.current()).toEqual([]);
    expect(read).toHaveBeenCalledTimes(1);
    read.mockRestore();
    await store.addGateRule({ action: 'reload', all: true }, 9);
    at.now += 1;
    await book.current();
    await settle();
    expect(await book.current()).toEqual([{ action: 'reload', all: true }]);
    at.now += GATE_TTL_MS;
    vi.spyOn(store, 'gateRules').mockRejectedValue(new Error('down'));
    await book.current();
    await settle();
    expect(await book.current()).toEqual([{ action: 'reload', all: true }]);
  });

  it('never lets a read that started before an operator change put the old rules back', async () => {
    const { store, book } = booked();
    let release: (rules: GateRule[]) => void = () => undefined;
    vi.spyOn(store, 'gateRules').mockImplementationOnce(() => new Promise((done) => (release = done)));
    const launch = book.current();
    const added = await book.add({ action: 'stop', build: ASK.build });
    release([]);
    expect(await launch).toEqual(added?.rules);
    await settle();
    expect(await book.current()).toEqual([{ action: 'stop', build: ASK.build, id: '00000001', at: NOW }]);
  });

  it('gives each rule an id and the time, removes by id, and throws for the operator when the store fails', async () => {
    const { store, book } = booked();
    const a = await book.add({ action: 'stop', engineBelow: 50 });
    const b = await book.add({ action: 'reload', all: true });
    expect(b).toEqual({ id: '00000002',
      rules: [{ action: 'stop', engineBelow: 50, id: '00000001', at: NOW }, { action: 'reload', all: true, id: '00000002', at: NOW }] });
    expect(await book.remove(a!.id)).toEqual([b!.rules[1]]);
    expect(await book.remove(a!.id)).toBeNull();
    expect(await book.current()).toEqual([b!.rules[1]]);
    expect(await book.clear()).toEqual([]);
    vi.spyOn(store, 'gateRules').mockRejectedValue(new Error('down'));
    await expect(book.read()).rejects.toThrow('down');
  });

  it('refuses a rule past the limit', async () => {
    const { book } = booked();
    for (let i = 0; i < GATE_LIMITS.rules; i++) expect(await book.add({ action: 'stop', all: true })).not.toBeNull();
    expect(await book.add({ action: 'stop', all: true })).toBeNull();
  });
});

describe('gate routes', () => {
  it('answers a build question, 400 for a bad one', async () => {
    const { book } = booked();
    expect(await gateRoute(req('GET', askPath()), book, false)).toEqual({ status: 200, body: { action: 'play' } });
    expect(await gateRoute(req('GET', askPath({ h: 'ios' })), book, false)).toEqual({ status: 400, body: { error: 'bad ask' } });
    expect(await gateRoute(req('POST', askPath()), book, false)).toEqual({ status: 404 });
  });

  it('lets only the operator read and change the rules, one change at a time', async () => {
    const { book } = booked();
    expect(await gateRoute(req('GET', '/v1/admin/gate'), book, false)).toEqual({ status: 401 });
    expect(await gateRoute(req('POST', '/v1/admin/gate', { clear: true }), book, false)).toEqual({ status: 401 });
    expect(await gateRoute(req('PUT', '/v1/admin/gate'), book, true)).toEqual({ status: 404 });
    expect(await gateRoute(req('POST', '/v1/admin/gate', { add: { action: 'stop' } }), book, true)).toEqual({ status: 400,
      body: { error: 'rule too wide' } });
    const rule = { action: 'stop', build: ASK.build, note: 'bad deploy', id: '00000001', at: NOW };
    const added = await gateRoute(req('POST', '/v1/admin/gate', { add: { action: 'stop', build: ASK.build, note: 'bad deploy' } }), book,
      true);
    expect(added).toEqual({ status: 200, body: { rules: [rule], id: '00000001' } });
    expect(await gateRoute(req('GET', '/v1/admin/gate'), book, true)).toEqual({ status: 200, body: { rules: [rule] } });
    expect(await gateRoute(req('GET', askPath()), book, false)).toEqual({ status: 200, body: { action: 'stop' } });
    expect(await gateRoute(req('GET', askPath({ b: 'other' })), book, false)).toEqual({ status: 200, body: { action: 'play' } });
    expect(await gateRoute(req('POST', '/v1/admin/gate', { remove: '0000000f' }), book, true)).toEqual({ status: 404,
      body: { error: 'no such rule' } });
    expect(await gateRoute(req('POST', '/v1/admin/gate', { remove: '00000001' }), book, true)).toEqual({ status: 200,
      body: { rules: [] } });
    expect(await gateRoute(req('GET', askPath()), book, false)).toEqual({ status: 200, body: { action: 'play' } });
    expect(await gateRoute(req('POST', '/v1/admin/gate', { clear: true }), book, true)).toEqual({ status: 200, body: { rules: [] } });
  });

  it('sends builds back to the open field with a rule of its own, beside a stop or a reload, until it is removed', async () => {
    const { book } = booked();
    const ask = async () => (await gateRoute(req('GET', askPath()), book, false)).body;
    await gateRoute(req('POST', '/v1/admin/gate', { add: { action: 'field', build: ASK.build } }), book, true);
    expect(await ask()).toEqual({ action: 'play', field: true });
    expect((await gateRoute(req('GET', askPath({ b: 'other' })), book, false)).body).toEqual({ action: 'play' });
    await gateRoute(req('POST', '/v1/admin/gate', { add: { action: 'stop', all: true } }), book, true);
    expect(await ask()).toEqual({ action: 'stop', field: true });
    await gateRoute(req('POST', '/v1/admin/gate', { remove: '00000001' }), book, true);
    expect(await ask()).toEqual({ action: 'stop' });
  });

  it('answers 409 on a full list and 503 when the store fails, never an empty list', async () => {
    const { store, book } = booked();
    for (let i = 0; i < GATE_LIMITS.rules; i++) await book.add({ action: 'stop', all: true });
    expect(await gateRoute(req('POST', '/v1/admin/gate', { add: { action: 'stop', all: true } }), book, true)).toEqual({ status: 409,
      body: { error: 'full' } });
    vi.spyOn(store, 'gateRules').mockRejectedValue(new Error('down'));
    vi.spyOn(store, 'addGateRule').mockRejectedValue(new Error('down'));
    expect(await gateRoute(req('GET', '/v1/admin/gate'), book, true)).toEqual({ status: 503, body: { error: 'store' } });
    expect(await gateRoute(req('POST', '/v1/admin/gate', { add: { action: 'stop', all: true } }), book, true)).toEqual({ status: 503,
      body: { error: 'store' } });
    // a launch still gets its answer from the rules known
    expect(await gateRoute(req('GET', askPath()), book, false)).toEqual({ status: 200, body: { action: 'stop' } });
  });

  it('runs through route() with the admin key and the gate rate', async () => {
    const allow = vi.fn(() => true);
    const d = { store: new MemoryStore(), tagSalt: 'salt', adminKey: 'key', now: () => NOW, allow, resim: { push: () => {} } } as Deps;
    expect((await route(req('POST', '/v1/admin/gate', { add: { action: 'reload', all: true } }, ADMIN), d)).status).toBe(200);
    expect((await route(req('POST', '/v1/admin/gate', { clear: true }, { authorization: 'Bearer nope' }), d)).status).toBe(401);
    expect(await route(req('GET', askPath()), d)).toEqual({ status: 200, body: { action: 'reload' } });
    expect(allow).toHaveBeenCalledWith('gate', '1.2.3.4');
  });
});
