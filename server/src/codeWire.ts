import { isGame, type Game } from './game';

// Gift codes' wire format (docs/design.md "Gift codes"): what a player types, what the server
// answers and what the operator sends. Pure, shared by the client and the server (codes.ts).
//   POST /v1/codes/redeem  CodeRedeem                  → RedeemAnswer | { error: RedeemError }
//   GET  /v1/admin/codes                               → { codes: CodeRow[] } (the admin key)
//   POST /v1/admin/codes   CodeChange                  → { codes: CodeRow[], id?, made? } (the admin key)
// A code pays copper, jade and seal drops only: all three come from play, so no code reaches a stat
// a ranked run could not (statCaps.ts). The server keeps a code's HMAC, never its text; a batch's
// codes are answered once, in the reply that made them. build/codes.mjs reads and changes them.

export interface CodeReward {
  copper?: number;
  jade?: number;
  drops?: number;
}

export const REWARD_KEYS = ['copper', 'jade', 'drops'] as const;

/**
 * `groups` caps the live codes and batches; `stored` every code kept, stopped and ended ones too (the
 * store keeps them, so a stopped batch stays answered `stopped`), at what 500 full batches would hold.
 */
export const CODE_LIMITS = { min: 6, max: 16, note: 200, uses: 100_000, batch: 500, prefix: 6, groups: 500, stored: 250_000 } as const;

/** A code as the server stores it, and the id a player's save keeps: 8 hex digits. */
export const CODE_ID = /^[0-9a-f]{8}$/;

/** What a player typed, read as a code: case and spaces and dashes do not matter. Null when it cannot be one. */
export function readGiftCode(typed: string): string | null {
  const s = typed.replace(/[\s-]+/g, '').toUpperCase();
  return s.length >= CODE_LIMITS.min && s.length <= CODE_LIMITS.max && /^[A-Z0-9]+$/.test(s) ? s : null;
}

export interface CodeRedeem {
  install: string;
  code: string;
  host: string;
  game?: Game;
}

/**
 * A redeemed code: its id (a batch's, for every code of one batch), what it pays, and `again` when this
 * install had it already; `recent` with `again` when that claim is minutes old (balance.json
 * `codes.retryMinutes`), so a retry after a lost reply may still pay a save that lacks the id.
 */
export interface RedeemAnswer {
  id: string;
  reward: CodeReward;
  again?: true;
  recent?: true;
}

export type RedeemError = 'unknown' | 'expired' | 'used up' | 'host';

/** The answer's error by status: what the client tells the player. */
export const REDEEM_STATUS: Readonly<Record<RedeemError, number>> = { unknown: 404, expired: 410, 'used up': 409, host: 403 };

/** The hosts that may not take a code: iOS sells nothing that a code may give (App Store 3.1.1), WeChat is shelved. */
export const NO_CODE_HOSTS: readonly string[] = ['ios', 'wechat'];

/** A redeem reply read by the client: the answer, or null for anything else. */
export function redeemAnswer(body: unknown): RedeemAnswer | null {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== 'object' || typeof b.id !== 'string' || !CODE_ID.test(b.id)) return null;
  const reward = checkReward(b.reward, null);
  if (!reward.ok) return null;
  const again = b.again === true;
  return { id: b.id, reward: reward.value, ...(again && { again: true as const }),
    ...(again && b.recent === true && { recent: true as const }) };
}

/** The operator's new code or batch: what it pays, how often, when (UTC days yyyymmdd, inclusive) and for which game. */
export interface CodeTerms {
  reward: CodeReward;
  /** How many installs may take a shared code; a batch's codes are one use each. */
  uses?: number;
  from?: number;
  to?: number;
  game?: Game;
  note?: string;
}

export type CodeChange =
  | { add: CodeTerms & { code: string } }
  | { batch: CodeTerms & { n: number; prefix?: string } }
  | { stop: string };

/** One shared code or one batch as the operator sees it: the counts of its uses, never its text. */
export interface CodeRow {
  id: string;
  /** The first letters of a shared code, or a batch's prefix. */
  hint: string;
  reward: CodeReward;
  /** Codes in the batch (1 for a shared code). */
  n: number;
  uses: number;
  used: number;
  from?: number;
  to?: number;
  game?: Game;
  note?: string;
  stopped?: true;
  at: number;
}

type Checked<T> = { ok: true; value: T } | { ok: false; reason: string };

/** A day written yyyymmdd that is a real calendar day. */
export function isDayNumber(v: unknown): v is number {
  if (!Number.isInteger(v) || (v as number) < 20000101 || (v as number) > 21001231) return false;
  const n = v as number;
  const d = new Date(Date.UTC(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100));
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate() === n;
}

/** The UTC day of `ms` as yyyymmdd. */
export function utcDay(ms: number): number {
  const d = new Date(ms);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

/** A reward: whole amounts of copper, jade and drops, at least one above 0, none above `caps` (none without). */
export function checkReward(raw: unknown, caps: Required<CodeReward> | null): Checked<CodeReward> {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { ok: false, reason: 'bad reward' };
  if (Object.keys(r).some((k) => !(REWARD_KEYS as readonly string[]).includes(k))) return { ok: false, reason: 'bad reward' };
  const out: CodeReward = {};
  for (const k of REWARD_KEYS) {
    const v = r[k];
    if (v === undefined) continue;
    if (!Number.isInteger(v) || (v as number) < 0) return { ok: false, reason: 'bad reward' };
    if (caps && (v as number) > caps[k]) return { ok: false, reason: `${k} over ${caps[k]}` };
    if ((v as number) > 0) out[k] = v as number;
  }
  return Object.keys(out).length ? { ok: true, value: out } : { ok: false, reason: 'empty reward' };
}

const TERM_FIELDS = ['reward', 'uses', 'from', 'to', 'game', 'note'];

function checkTerms(r: Record<string, unknown>, own: string[], caps: Required<CodeReward>): Checked<CodeTerms> {
  if (Object.keys(r).some((k) => !TERM_FIELDS.includes(k) && !own.includes(k))) return { ok: false, reason: 'unknown field' };
  const reward = checkReward(r.reward, caps);
  if (!reward.ok) return reward;
  const t: CodeTerms = { reward: reward.value };
  if (r.uses !== undefined) {
    if (!Number.isInteger(r.uses) || (r.uses as number) < 1 || (r.uses as number) > CODE_LIMITS.uses)
      return { ok: false, reason: 'bad uses' };
    t.uses = r.uses as number;
  }
  for (const k of ['from', 'to'] as const) {
    if (r[k] === undefined) continue;
    if (!isDayNumber(r[k])) return { ok: false, reason: `bad ${k}` };
    t[k] = r[k] as number;
  }
  if (t.from !== undefined && t.to !== undefined && t.to < t.from) return { ok: false, reason: 'ends before it starts' };
  if (r.game !== undefined) {
    if (!isGame(r.game)) return { ok: false, reason: 'bad game' };
    t.game = r.game;
  }
  if (r.note !== undefined) {
    if (typeof r.note !== 'string' || r.note.length > CODE_LIMITS.note) return { ok: false, reason: 'bad note' };
    t.note = r.note;
  }
  return { ok: true, value: t };
}

/** The operator's change, read from a POST body: exactly one of add, batch or stop. */
export function checkCodeChange(body: unknown, caps: Required<CodeReward>): Checked<CodeChange> {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).length !== 1) return { ok: false, reason: 'bad change' };
  if ('stop' in b)
    return typeof b.stop === 'string' && CODE_ID.test(b.stop) ? { ok: true, value: { stop: b.stop } } : { ok: false, reason: 'bad id' };
  const raw = (b.add ?? b.batch) as Record<string, unknown> | null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reason: 'bad change' };
  if ('add' in b) {
    const terms = checkTerms(raw, ['code'], caps);
    if (!terms.ok) return terms;
    const code = typeof raw.code === 'string' ? readGiftCode(raw.code) : null;
    return code ? { ok: true, value: { add: { ...terms.value, code } } } : { ok: false, reason: 'bad code' };
  }
  if ('batch' in b) {
    const terms = checkTerms(raw, ['n', 'prefix'], caps);
    if (!terms.ok) return terms;
    if (terms.value.uses !== undefined) return { ok: false, reason: 'a batch code is one use' };
    if (!Number.isInteger(raw.n) || (raw.n as number) < 1 || (raw.n as number) > CODE_LIMITS.batch) return { ok: false, reason: 'bad n' };
    const prefix = raw.prefix === undefined ? '' : typeof raw.prefix === 'string' ? raw.prefix.toUpperCase() : null;
    if (prefix === null || !/^[A-Z0-9]*$/.test(prefix) || prefix.length > CODE_LIMITS.prefix) return { ok: false, reason: 'bad prefix' };
    return { ok: true, value: { batch: { ...terms.value, n: raw.n as number, ...(prefix && { prefix }) } } };
  }
  return { ok: false, reason: 'bad change' };
}

/** The player's question from a POST body. */
export function checkRedeem(body: unknown, idMin: number, idMax: number): Checked<CodeRedeem> {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { ok: false, reason: 'bad body' };
  const { install, code, host, game } = b;
  if (typeof install !== 'string' || install.length < idMin || install.length > idMax) return { ok: false, reason: 'bad install' };
  if (typeof host !== 'string' || !/^[a-z]{2,16}$/.test(host)) return { ok: false, reason: 'bad host' };
  if (game !== undefined && !isGame(game)) return { ok: false, reason: 'bad game' };
  const read = typeof code === 'string' && code.length <= 40 ? readGiftCode(code) : null;
  if (!read) return { ok: false, reason: 'bad code' };
  return { ok: true, value: { install, code: read, host, ...(game !== undefined && { game }) } };
}
