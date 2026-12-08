import { isDayNumber } from './codeWire';
import { isGame, type Game } from './game';

// Limited-time events' wire format (docs/design.md "Events"): the operator's schedule on top of
// the one shipped in balance.json (events.schedule). Pure, shared by the client and the server (live.ts).
//   GET  /v1/live                     → { events: LiveEvent[] } (anyone; ended ones dropped)
//   GET  /v1/admin/live               → { events: LiveEvent[] } (the admin key)
//   POST /v1/admin/live  LiveChange   → { events: LiveEvent[] } (the admin key)
// An event is a template the client knows (its rules and rewards in balance.json) and the UTC days
// it runs, from and to inclusive. The server's event with the id of a shipped one replaces it, so
// the operator can move or end a shipped event without a release. build/live.mjs changes them.

export const LIVE_TEMPLATES = ['lanterns', 'bounty'] as const;
export type LiveTemplate = (typeof LIVE_TEMPLATES)[number];

export interface LiveEvent {
  id: string;
  template: LiveTemplate;
  /** The first and the last UTC day it runs, yyyymmdd. */
  from: number;
  to: number;
  /** Only this game; both without. */
  game?: Game;
  note?: string;
}

export type LiveChange = { add: LiveEvent } | { end: string } | { remove: string };

export const LIVE_ID = /^[a-z][a-z0-9]{2,23}$/;
/** At most this many events kept, each at most this many days long; one that ended this many days ago is no longer sent. */
export const LIVE_LIMITS = { events: 40, days: 62, keepDays: 14, note: 200 } as const;

type Checked<T> = { ok: true; value: T } | { ok: false; reason: string };

const FIELDS: ReadonlySet<string> = new Set(['id', 'template', 'from', 'to', 'game', 'note']);

/** Days from `a` to `b` (yyyymmdd), as whole UTC days. */
export function daysBetween(a: number, b: number): number {
  const ms = (n: number) => Date.UTC(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100);
  return Math.round((ms(b) - ms(a)) / 86_400_000);
}

/** The UTC day `n` days after `day` (yyyymmdd); `n` may be negative. */
export function addDays(day: number, n: number): number {
  const d = new Date(Date.UTC(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, (day % 100) + n));
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

export function checkLiveEvent(raw: unknown): Checked<LiveEvent> {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { ok: false, reason: 'bad event' };
  if (Object.keys(r).some((k) => !FIELDS.has(k))) return { ok: false, reason: 'unknown field' };
  if (typeof r.id !== 'string' || !LIVE_ID.test(r.id)) return { ok: false, reason: 'bad id' };
  if (!(LIVE_TEMPLATES as readonly unknown[]).includes(r.template)) return { ok: false, reason: 'bad template' };
  if (!isDayNumber(r.from) || !isDayNumber(r.to)) return { ok: false, reason: 'bad days' };
  if (r.to < r.from) return { ok: false, reason: 'ends before it starts' };
  if (daysBetween(r.from, r.to) + 1 > LIVE_LIMITS.days) return { ok: false, reason: 'too long' };
  if (r.game !== undefined && !isGame(r.game)) return { ok: false, reason: 'bad game' };
  if (r.note !== undefined && (typeof r.note !== 'string' || r.note.length > LIVE_LIMITS.note)) return { ok: false, reason: 'bad note' };
  const e: LiveEvent = { id: r.id, template: r.template as LiveTemplate, from: r.from, to: r.to };
  if (r.game !== undefined) e.game = r.game as Game;
  if (r.note !== undefined) e.note = r.note as string;
  return { ok: true, value: e };
}

/** The operator's change, read from a POST body: exactly one of add (or replace, by id), end (today the last day) or remove. */
export function checkLiveChange(body: unknown): Checked<LiveChange> {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).length !== 1) return { ok: false, reason: 'bad change' };
  if ('add' in b) {
    const c = checkLiveEvent(b.add);
    return c.ok ? { ok: true, value: { add: c.value } } : c;
  }
  for (const k of ['end', 'remove'] as const) {
    if (k in b)
      return typeof b[k] === 'string' && LIVE_ID.test(b[k] as string)
        ? { ok: true, value: { [k]: b[k] } as LiveChange }
        : { ok: false, reason: 'bad id' };
  }
  return { ok: false, reason: 'bad change' };
}

/** The server's list as the client reads it: the events that make sense, the rest dropped one by one. */
export function liveAnswer(body: unknown): LiveEvent[] | null {
  const list = (body as { events?: unknown } | null)?.events;
  if (!Array.isArray(list)) return null;
  const out: LiveEvent[] = [];
  for (const e of list.slice(0, LIVE_LIMITS.events)) {
    const c = checkLiveEvent(e);
    if (c.ok) out.push(c.value);
  }
  return out;
}

/** The shipped schedule with the server's on top: an id the server has is the server's. */
export function mergeSchedule(shipped: readonly LiveEvent[], server: readonly LiveEvent[]): LiveEvent[] {
  const ids = new Set(server.map((e) => e.id));
  return [...shipped.filter((e) => !ids.has(e.id)), ...server].sort((a, b) => a.from - b.from || (a.id < b.id ? -1 : 1));
}
