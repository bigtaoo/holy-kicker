import { readCode } from './cloudWire';
import { LIMITS } from './protocol';
import type { Deps, Reply } from './routes';
import type { Forgotten } from './store';

// A player's request to delete their data, two ways: from the game itself (Settings › Account &
// data › Delete my data: POST /v1/forget with the install id the device holds, a secret like a
// restore code, and the cloud save's code when it has one), or by email (privacy page "8. Your
// rights": they send the play ID), carried out by the operator: POST /v1/admin/forget with the
// admin key and that install id, a cloud save's restore code, or both (a slot is not linked to
// the install). The install's events, install and active-day records, board and
// challenge rows, name, problem reports, collected replays and gift code redemptions go, and the code's cloud slot.
// What stays is anonymous: the load beacons, and the weekly marks worked out from closed weeks
// (by tag, for at most an hour, marks.ts).

export interface ForgetRequest {
  install: string | null;
  code: string | null;
}

interface ForgetReply {
  /** What went of the install's, by kind; absent when no install was named. */
  install?: Forgotten & { replays: number; codes: number };
  /** Whether the code's cloud slot was there and went; absent when no code was named. */
  cloud?: boolean;
}

/** The body as asked: an install id and/or a restore code (as a player types it), at least one. */
export function checkForget(body: unknown): { ok: true; value: ForgetRequest } | { ok: false; reason: string } {
  if (typeof body !== 'object' || body === null) return { ok: false, reason: 'bad body' };
  const { install, code } = body as Record<string, unknown>;
  if (install !== undefined && (typeof install !== 'string' || install.length < LIMITS.idMin || install.length > LIMITS.idMax))
    return { ok: false, reason: 'bad install' };
  const read = code === undefined ? null : typeof code === 'string' ? readCode(code) : null;
  if (code !== undefined && !read) return { ok: false, reason: 'bad code' };
  if (install === undefined && code === undefined) return { ok: false, reason: 'nothing to forget' };
  return { ok: true, value: { install: install ?? null, code: read } };
}

/**
 * Erases what `body` names: the caller has checked the admin key, or `mine` is set, when the
 * player asks from the game and must name their install (a code alone would let anyone who saw
 * one erase a save without the install it came from).
 */
export async function forget(body: unknown, d: Deps, tagOf: (install: string) => string, mine = false): Promise<Reply> {
  const c = checkForget(body);
  if (!c.ok) return { status: 400, body: { error: c.reason } };
  const { install, code } = c.value;
  if (mine && install === null) return { status: 400, body: { error: 'no install' } };
  const reply: ForgetReply = {};
  if (install !== null) {
    const tag = tagOf(install);
    const [store, replays, codes] = await Promise.all([d.store.forget(install, tag), d.replays?.forget(tag) ?? 0,
      d.live?.vault.forgetTag(tag) ?? 0]);
    reply.install = { ...store, replays, codes };
  }
  if (code !== null) reply.cloud = d.cloud ? await d.cloud.vault.forget(code) : false;
  return { status: 200, body: reply };
}
