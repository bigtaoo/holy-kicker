import { createHmac, randomBytes, randomInt } from 'node:crypto';
import balance from '../../client/src/meta/balance.json';
import type { LiveVault, CodeDoc } from './liveVault';
import { CODE_LIMITS, LIMITS, NO_CODE_HOSTS, REDEEM_STATUS, checkCodeChange, checkRedeem, utcDay, type CodeReward, type CodeRow,
  type CodeTerms, type RedeemAnswer, type RedeemError } from './protocol';
import type { Reply, Req } from './routes';

// Gift codes' routes (codeWire.ts, docs/live-ops.md "Gift codes"). A player's redemption:
//   the code is looked up by its HMAC; unknown (or not started yet, or another game's) → 404,
//   stopped or past its last day → 410; the install's tag claims the code's group (its own id or
//   its batch's) once — a second ask is answered `again` (`recent` within codes.retryMinutes of the
//   claim, for a retry after a lost reply), never paid twice by the server's count —
//   then one use is taken, or the claim goes back and the answer is 409 used up.
// Rate: an address's `codes` bucket (routes.ts RATES) before the body is read, then the install's
// `codeInstall`, so guessing codes costs one bucket however many addresses ask. A new claim is also
// charged to the address's `codeClaim` bucket for that code (an IPv6 address by its /64), so fresh
// install ids from one address cannot drain a shared code's uses: past it the claim goes back, 429.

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

/** The address a claim is charged to: an IPv4 address whole, an IPv6 one by its /64 (one subscriber's block). */
export function claimAddress(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [head, tail = ''] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = ip.includes('::') ? [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right] : left;
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/** A player's POST /v1/codes/redeem, from address `ip`. */
export async function redeem(body: unknown, c: CodeCtx, ip: string): Promise<Reply> {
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
  if (!(await vault.claim(doc.group, tag, c.now()))) {
    // a claim minutes old is most likely this install retrying after a lost reply: say so, and the
    // client pays it once if its save lacks the id (an older `again` never pays)
    const at = await vault.claimedAt(doc.group, tag);
    const recent = at !== null && c.now() - at <= balance.codes.retryMinutes * 60_000;
    return { status: 200, body: { ...answer, again: true, ...(recent && { recent: true }) } };
  }
  if (!c.allow('codeClaim', `${claimAddress(ip)}/${doc.group}`)) {
    await vault.unclaim(doc.group, tag);
    return { status: 429, body: { error: 'address rate' } };
  }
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
      id: d.group,
      hint: d.hint,
      reward: d.reward,
      n: 1,
      uses: d.uses,
      used: d.used,
      at: d.at,
      ...(d.from !== undefined && { from: d.from }),
      ...(d.to !== undefined && { to: d.to }),
      ...(d.game !== undefined && { game: d.game }),
      ...(d.note !== undefined && { note: d.note }),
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
  ...(t.from !== undefined && { from: t.from }),
  ...(t.to !== undefined && { to: t.to }),
  ...(t.game !== undefined && { game: t.game }),
  ...(t.note !== undefined && { note: t.note }),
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
    const adding = 'add' in change ? 1 : change.batch.n;
    if (liveGroups(known, utcDay(at)) >= CODE_LIMITS.groups || known.length + adding > CODE_LIMITS.stored)
      return { status: 409, body: { error: 'too many codes' } };
    // ids are random: one a code or a group has already is drawn again. A batch's group is its first
    // code's id, so the store's unique ids keep every group apart (stopping one batch never stops
    // another) even when two calls draw at once from their own snapshot; an insert the store refuses
    // for an id taken meanwhile reads the codes again and draws once more
    const taken = new Set(known.flatMap((d) => [d.id, d.group]));
    const fresh = (): string | null => {
      for (let tries = 0; tries < 16; tries++) {
        const id = newId();
        if (!taken.has(id)) return taken.add(id), id;
      }
      return null;
    };
    const retake = async () => {
      for (const d of await vault.codes()) taken.add(d.id).add(d.group);
    };
    const clash: Reply = { status: 503, body: { error: 'codes clash' } };
    if ('add' in change) {
      const { code, uses = 1 } = change.add;
      const hash = codeHash(code, c.salt);
      for (let tries = 0; tries < 2; tries++) {
        if (tries) await retake();
        const id = fresh();
        if (id === null) return clash;
        const doc: CodeDoc = { id, hash, group: id, hint: code.slice(0, 3), uses, used: 0, at, ...terms(change.add) };
        if (await vault.addCodes([doc])) return { status: 200, body: { codes: rowsOf(await vault.codes()), id } };
        if (await vault.codeByHash(hash)) return { status: 409, body: { error: 'code taken' } };
      }
      return clash;
    }
    const { n, prefix = '' } = change.batch;
    // made codes are 31^8 apart: a clash is near impossible, and one more try makes it moot
    for (let tries = 0; tries < 2; tries++) {
      if (tries) await retake();
      const made = new Set<string>();
      while (made.size < n) made.add(newCode(prefix));
      const docs: CodeDoc[] = [];
      for (const code of made) {
        const id = fresh();
        if (id === null) return clash;
        docs.push({ id, hash: codeHash(code, c.salt), group: docs[0]?.id ?? id, hint: prefix, uses: 1, used: 0, at,
          ...terms(change.batch) });
      }
      const group = docs[0].id;
      if (await vault.addCodes(docs)) return { status: 200, body: { codes: rowsOf(await vault.codes()), id: group, made: [...made] } };
    }
    return clash;
  } catch {
    return { status: 503, body: { error: 'store' } };
  }
}
