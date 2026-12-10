import type { LiveVault } from './liveVault';
import { LIVE_LIMITS, addDays, checkLiveChange, utcDay, type LiveEvent } from './protocol';
import type { Reply, Req } from './routes';

// The event schedule's routes (liveWire.ts, docs/live-ops.md "Events"). Every lobby asks
// GET /v1/live, so it answers from a list read at most LIVE_TTL_MS ago; an operator's change
// clears it. A vault that cannot be read answers what was read last (none at first: the client
// keeps the shipped schedule). Events that ended over LIVE_LIMITS.keepDays ago are not sent.

export const LIVE_TTL_MS = 15_000;

const cached = new WeakMap<LiveVault, { at: number; events: LiveEvent[] }>();

/** The events a lobby is sent on UTC day `today`: none that ended long ago. */
export function liveNow(events: readonly LiveEvent[], today: number): LiveEvent[] {
  const since = addDays(today, -LIVE_LIMITS.keepDays);
  return events.filter((e) => e.to >= since);
}

/** GET /v1/live. */
export async function publicLive(vault: LiveVault, now: number): Promise<Reply> {
  let c = cached.get(vault);
  if (!c || now - c.at >= LIVE_TTL_MS) {
    try {
      c = { at: now, events: await vault.liveEvents() };
      cached.set(vault, c);
    } catch {
      c = c ?? { at: -Infinity, events: [] };
    }
  }
  return { status: 200, body: { events: liveNow(c.events, utcDay(now)) } };
}

/** The operator's GET and POST /v1/admin/live; the caller has checked the admin key. */
export async function adminLive(req: Req, vault: LiveVault, now: number): Promise<Reply> {
  try {
    if (req.method === 'GET') return { status: 200, body: { events: await vault.liveEvents() } };
    if (req.method !== 'POST') return { status: 405 };
    const ch = checkLiveChange(req.body);
    if (!ch.ok) return { status: 400, body: { error: ch.reason } };
    const change = ch.value;
    cached.delete(vault);
    if ('add' in change) {
      if (!(await vault.putLive(change.add, LIVE_LIMITS.events))) return { status: 409, body: { error: 'too many events' } };
    } else if ('remove' in change) {
      if (!(await vault.removeLive(change.remove))) return { status: 404, body: { error: 'no such event' } };
    } else {
      // ending: today is its last day; one that has not started yet goes
      const e = (await vault.liveEvents()).find((x) => x.id === change.end);
      if (!e) return { status: 404, body: { error: 'no such event' } };
      const today = utcDay(now);
      if (e.from > today) await vault.removeLive(e.id);
      else await vault.putLive({ ...e, to: Math.min(e.to, today) }, LIVE_LIMITS.events);
    }
    return { status: 200, body: { events: await vault.liveEvents() } };
  } catch {
    return { status: 503, body: { error: 'store' } };
  }
}
