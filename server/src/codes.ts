import { createHmac, randomBytes, randomInt } from 'node:crypto';
import balance from '../../client/src/meta/balance.json';
import type { LiveVault, CodeDoc } from './liveVault';
import {
  CODE_LIMITS, LIMITS, NO_CODE_HOSTS, REDEEM_STATUS, checkCodeChange, checkRedeem, utcDay,
  type CodeReward, type CodeRow, type CodeTerms, type RedeemAnswer, type RedeemError,
} from './protocol';
import type { Reply, Req } from './routes';

// Gift codes' routes (codeWire.ts, docs/design.md "Gift codes"). A player's redemption:
//   the code is looked up by its HMAC; unknown (or not started yet, or another game's) → 404,
//   stopped or past its last day → 410; the install's tag claims the code's group (its own id or
//   its batch's) once — a second ask is answered `again`, never paid twice by the server's count —
//   then one use is taken, or the claim goes back and the answer is 409 used up.
// Rate: an address's `codes` bucket (routes.ts RATES) before the body is read, then the install's
// `codeInstall`, so guessing codes costs one bucket however many addresses ask.

/** The most a code may pay, from balance.json (codes.max): the operator cannot give more by a slip. */
export const CODE_CAPS: Required<CodeReward> = balance.codes.max;

/** What the server keeps of a code: its HMAC with the tag salt. */
export function codeHash(code: string, salt: string): string {
  return createHmac('sha256', salt).update(`code:${code}`).digest('base64url');
}

/** Letters for made codes, without the ones a player misreads (0/O, 1/I/L). */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function madeCode(prefix: string, rand: (n: number) => number = randomInt): string {
  let s = prefix;
  while (s.length < prefix.length + 8) s += ALPHABET[rand(ALPHABET.length)];
  return s;
}

export interface CodeDeps {
  vault: LiveVault;
  newId?: () => string;
  /** A batch's next code (madeCode by default). */
  newCode?: (prefix: string) => string;
}

interface CodeCtx {
  live: CodeDeps;
  salt: string;
  now: () => number;
  allow(route: string, key: string): boolean;
  tagOf(install: string): string;
}

const fail = (error: RedeemError): Reply => ({ status: REDEEM_STATUS[error], body: { error } });

/** A player's POST /v1/codes/redeem. */
export async function redeem(body: unknown, c: CodeCtx): Promise<Reply> {
  const r = checkRedeem(body, LIMITS.idMin, LIMITS.idMax);
  if (!r.ok) return { status: 400, body: { error: r.reason } };
  const { install, code, host, game = 'monk' } = r.value;
  if (NO_CODE_HOSTS.includes(host)) return fail('host');
  const tag = c.tagOf(install);
  if (!c.allow('codeInstall', tag)) return { status: 429, body: { error: 'install rate' } };
  const { vault } = c.live;
  const doc = await vault.codeByHash(codeHash(code, c.salt));
  const today = utcDay(c.now());
  if (!doc || (doc.game ?? 'monk') !== game || (doc.from !== undefined && today < doc.from)) return fail('unknown');
  if (doc.stopped || (doc.to !== undefined && today > doc.to)) return fail('expired');
  const answer: RedeemAnswer = { id: doc.group, reward: doc.reward };
  if (!(await vault.claim(doc.group, tag, c.now()))) return { status: 200, body: { ...answer, again: true } };
  if (!(await vault.use(doc.id))) {
    await vault.unclaim(doc.group, tag);
    return fail('used up');
  }
  return { status: 200, body: answer };
}

/** Every code by group, as the operator lists them: newest first. */
export function rowsOf(docs: readonly CodeDoc[]): CodeRow[] {
  const rows = new Map<string, CodeRow>();
  for (const d of docs) {
    const row = rows.get(d.group);
    if (row) {
      row.n++;
      row.uses += d.uses;
      row.used += d.used;
      continue;
    }
    rows.set(d.group, {
      id: d.group, hint: d.hint, reward: d.reward, n: 1, uses: d.uses, used: d.used, at: d.at,
      ...(d.from !== undefined && { from: d.from }), ...(d.to !== undefined && { to: d.to }),
      ...(d.game !== undefined && { game: d.game }), ...(d.note !== undefined && { note: d.note }),
      ...(d.stopped && { stopped: true as const }),
    });
  }
  return [...rows.values()].sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : 1));
}

/** Groups still redeemable on `today`: not stopped, not past their last day. The cap counts only these. */
export function liveGroups(docs: readonly CodeDoc[], today: number): number {
  return rowsOf(docs).filter((r) => !r.stopped && (r.to === undefined || today <= r.to)).length;
}

const terms = (t: CodeTerms): Omit<CodeDoc, 'id' | 'hash' | 'group' | 'hint' | 'uses' | 'used' | 'at'> => ({
  reward: t.reward,
  ...(t.from !== undefined && { from: t.from }), ...(t.to !== undefined && { to: t.to }),
  ...(t.game !== undefined && { game: t.game }), ...(t.note !== undefined && { note: t.note }),
});

/** The operator's GET and POST /v1/admin/codes; the caller has checked the admin key. */
export async function adminCodes(req: Req, c: Omit<CodeCtx, 'allow' | 'tagOf'>): Promise<Reply> {
  const { vault, newId = () => randomBytes(4).toString('hex'), newCode = (p: string) => madeCode(p) } = c.live;
  try {
    if (req.method === 'GET') return { status: 200, body: { codes: rowsOf(await vault.codes()) } };
    if (req.method !== 'POST') return { status: 405 };
    const ch = checkCodeChange(req.body, CODE_CAPS);
    if (!ch.ok) return { status: 400, body: { error: ch.reason } };
    const change = ch.value;
    if ('stop' in change) {
      if (!(await vault.stopGroup(change.stop))) return { status: 404, body: { error: 'no such code' } };
      return { status: 200, body: { codes: rowsOf(await vault.codes()) } };
    }
    const known = await vault.codes();
    const at = c.now();
    if (liveGroups(known, utcDay(at)) >= CODE_LIMITS.groups) return { status: 409, body: { error: 'too many codes' } };
    // ids are random: one a code or a group has already is drawn again, so two batches never
    // share a group (stopping one would stop both) and a single code's id never clashes
    const taken = new Set(known.flatMap((d) => [d.id, d.group]));
    const fresh = (): string | null => {
      for (let tries = 0; tries < 16; tries++) {
        const id = newId();
        if (!taken.has(id)) return taken.add(id), id;
      }
      return null;
    };
    const clash: Reply = { status: 503, body: { error: 'codes clash' } };
    if ('add' in change) {
      const { code, uses = 1 } = change.add;
      const id = fresh();
      if (id === null) return clash;
      const doc: CodeDoc = { id, hash: codeHash(code, c.salt), group: id, hint: code.slice(0, 3), uses, used: 0, at, ...terms(change.add) };
      if (!(await vault.addCodes([doc]))) return { status: 409, body: { error: 'code taken' } };
      return { status: 200, body: { codes: rowsOf(await vault.codes()), id } };
    }
    const { n, prefix = '' } = change.batch;
    const group = fresh();
    if (group === null) return clash;
    // made codes are 31^8 apart: a clash is near impossible, and one more try makes it moot
    for (let tries = 0; tries < 2; tries++) {
      const made = new Set<string>();
      while (made.size < n) made.add(newCode(prefix));
      const docs: CodeDoc[] = [];
      for (const code of made) {
        const id = fresh();
        if (id === null) return clash;
        docs.push({ id, hash: codeHash(code, c.salt), group, hint: prefix, uses: 1, used: 0, at, ...terms(change.batch) });
      }
      if (await vault.addCodes(docs)) return { status: 200, body: { codes: rowsOf(await vault.codes()), id: group, made: [...made] } };
    }
    return clash;
  } catch {
    return { status: 503, body: { error: 'store' } };
  }
}
