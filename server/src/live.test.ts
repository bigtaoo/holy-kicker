import { describe, expect, it } from 'vitest';
import { LIVE_TTL_MS, liveNow } from './live';
import { MemoryLiveVault } from './liveVault';
import { addDays, checkLiveChange, checkLiveEvent, daysBetween, liveAnswer, mergeSchedule, type LiveEvent } from './protocol';
import { rateOf, route, type Deps, type Req } from './routes';
import { MemoryStore } from './memoryStore';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const ADMIN = { authorization: 'Bearer key' };
const ev = (id: string, o: Partial<LiveEvent> = {}): LiveEvent => ({ id, template: 'lanterns', from: 20261221, to: 20270104, ...o });

function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Req {
  return { method, path, query: new URLSearchParams(), headers, body, ip: '1.2.3.4' };
}

function deps(now = { t: NOW }) {
  const vault = new MemoryLiveVault();
  const d: Deps = { store: new MemoryStore(), tagSalt: 'salt', adminKey: 'key', now: () => now.t, allow: () => true,
    resim: { push: () => {} }, live: { vault } };
  return { d, vault, now };
}

const change = (body: unknown, d: Deps) => route(req('POST', '/v1/admin/live', body, ADMIN), d);

describe('the wire', () => {
  it('checks an event and a change', () => {
    expect(checkLiveEvent(ev('lantern2026', { note: 'n', game: 'monk' }))).toEqual({ ok: true,
      value: ev('lantern2026', { note: 'n', game: 'monk' }) });
    const bad = [
      null,
      [],
      { ...ev('a') },
      ev('Lantern'),
      ev('l2', { template: 'other' as never }),
      ev('lantern', { from: 20261232 }),
      ev('lantern', { to: 20261201 }),
      ev('lantern', { from: 20261001, to: 20270101 }),
      ev('lantern', { game: 'cat' as never }),
      ev('lantern', { note: 'x'.repeat(201) }),
      { ...ev('lantern'), at: 1 },
    ];
    for (const b of bad) expect(checkLiveEvent(b).ok, JSON.stringify(b)).toBe(false);
    expect(checkLiveChange({ end: 'lantern2026' })).toEqual({ ok: true, value: { end: 'lantern2026' } });
    expect(checkLiveChange({ remove: 'lantern2026' })).toEqual({ ok: true, value: { remove: 'lantern2026' } });
    for (const b of [null, {}, { end: 'X' }, { add: ev('lantern'), end: 'lantern' }, { stop: 'lantern' }])
      expect(checkLiveChange(b).ok).toBe(false);
  });

  it('counts days across months and years', () => {
    expect(daysBetween(20261221, 20270104)).toBe(14);
    expect(addDays(20261231, 1)).toBe(20270101);
    expect(addDays(20270301, -1)).toBe(20270228);
  });

  it("reads the answer one event at a time and puts the server's on top of the shipped", () => {
    expect(liveAnswer({ events: [ev('lantern2026'), { id: 'bad' }, ev('bounty1', { template: 'bounty' })] })).toEqual([ev('lantern2026'),
      ev('bounty1', { template: 'bounty' })]);
    expect(liveAnswer({})).toBeNull();
    expect(liveAnswer(null)).toBeNull();
    const shipped = [ev('lantern2026'), ev('later', { from: 20270201, to: 20270205 })];
    const merged = mergeSchedule(shipped, [ev('lantern2026', { from: 20270201, to: 20270215 }),
      ev('bounty1', { template: 'bounty', from: 20261201, to: 20261203 })]);
    expect(merged.map((e) => [e.id, e.from])).toEqual([['bounty1', 20261201], ['lantern2026', 20270201], ['later', 20270201]]);
  });
});

describe('the routes', () => {
  it('sends the events to anyone, cached, and drops long-ended ones', async () => {
    const { d, vault, now } = deps();
    expect(rateOf('GET', '/v1/live')).toBe('live');
    expect(await route(req('GET', '/v1/live'), d)).toEqual({ status: 200, body: { events: [] } });
    await vault.putLive(ev('lantern2026'), 40);
    // the empty list read a moment ago is still the answer
    expect(await route(req('GET', '/v1/live'), d)).toEqual({ status: 200, body: { events: [] } });
    now.t += LIVE_TTL_MS;
    expect(await route(req('GET', '/v1/live'), d)).toEqual({ status: 200, body: { events: [ev('lantern2026')] } });
    expect(liveNow([ev('old', { from: 20261101, to: 20261107 }), ev('lantern2026')], 20261222)).toEqual([ev('lantern2026')]);
    expect((await route(req('POST', '/v1/live'), d)).status).toBe(405);
  });

  it('keeps answering what it read last when the vault fails', async () => {
    const { d, vault, now } = deps();
    await vault.putLive(ev('lantern2026'), 40);
    await route(req('GET', '/v1/live'), d);
    vault.liveEvents = async () => {
      throw new Error('down');
    };
    now.t += LIVE_TTL_MS;
    expect(await route(req('GET', '/v1/live'), d)).toEqual({ status: 200, body: { events: [ev('lantern2026')] } });
    expect((await route(req('GET', '/v1/admin/live', undefined, ADMIN), d)).status).toBe(503);
    const { d: fresh, vault: broken } = deps();
    broken.liveEvents = async () => {
      throw new Error('down');
    };
    expect(await route(req('GET', '/v1/live'), fresh)).toEqual({ status: 200, body: { events: [] } });
  });

  it('lets the operator add, replace, end and remove, and clears the cache', async () => {
    const { d } = deps();
    expect((await route(req('GET', '/v1/admin/live'), d)).status).toBe(401);
    await route(req('GET', '/v1/live'), d);
    expect((await change({ add: ev('lantern2026') }, d)).body).toEqual({ events: [ev('lantern2026')] });
    expect((await route(req('GET', '/v1/live'), d)).body).toEqual({ events: [ev('lantern2026')] });
    await change({ add: ev('lantern2026', { to: 20261230 }) }, d);
    await change({ add: ev('next', { from: 20270201, to: 20270210 }) }, d);
    // ending: today is the last day of a running event; one not started goes
    expect((await change({ end: 'lantern2026' }, d)).body).toEqual({
      events: [ev('lantern2026', { to: 20261222 }), ev('next', { from: 20270201, to: 20270210 })],
    });
    expect((await change({ end: 'next' }, d)).body).toEqual({ events: [ev('lantern2026', { to: 20261222 })] });
    expect(await change({ end: 'next' }, d)).toEqual({ status: 404, body: { error: 'no such event' } });
    expect(await change({ remove: 'next' }, d)).toEqual({ status: 404, body: { error: 'no such event' } });
    expect((await change({ remove: 'lantern2026' }, d)).body).toEqual({ events: [] });
    expect((await change({ add: ev('lantern2026', { to: 20261201 }) }, d)).status).toBe(400);
    expect((await route(req('PUT', '/v1/admin/live', {}, ADMIN), d)).status).toBe(405);
  });

  it('refuses an event past the most', async () => {
    const { d, vault } = deps();
    for (let i = 0; i < 40; i++) await vault.putLive(ev(`ev${i}`), 40);
    expect(await change({ add: ev('onemore') }, d)).toEqual({ status: 409, body: { error: 'too many events' } });
    expect((await route(req('GET', '/v1/live'), { ...d, live: undefined })).status).toBe(404);
  });
});
