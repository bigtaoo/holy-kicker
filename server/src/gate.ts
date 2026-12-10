import { randomBytes } from 'node:crypto';
import { GATE_LIMITS, checkGateChange, gateAsk, gateFor, type GateRule } from './protocol';
import type { Reply, Req } from './routes';
import type { Store } from './store';

// The kill switch's routes (gateWire.ts, docs/platforms.md "Kill switch"): every web and Playgama
// launch asks GET /v1/gate, so a launch answers from the rules read last and never waits on the
// database once any are known: a stale list is answered at once while a fresh read runs behind it.
// A store that cannot be read keeps the last rules known (none at first, so every build plays) and
// is tried again after GATE_RETRY_MS. The operator's reads and changes go to the store itself, and
// a store error there is a 503, never an empty list (build/gate.mjs then changes nothing).

/** How long the rules read from the store are trusted (ms). */
export const GATE_TTL_MS = 15_000;
/** How long after a failed read the store is left alone (ms). */
export const GATE_RETRY_MS = 5_000;

type GateStore = Pick<Store, 'gateRules' | 'addGateRule' | 'removeGateRule' | 'clearGateRules'>;

export class GateBook {
  private rules: GateRule[] | null = null;
  private readAt = -Infinity;
  private reading: Promise<GateRule[]> | null = null;
  /** Counts the operator's reads and changes: a launch's read started before one is older than it and not kept. */
  private generation = 0;

  constructor(
    private readonly store: GateStore,
    private readonly now: () => number,
    private readonly ttlMs = GATE_TTL_MS,
    private readonly retryMs = GATE_RETRY_MS,
    private readonly newId: () => string = () => randomBytes(4).toString('hex'),
  ) {}

  /** The rules in force for a launch: waits on the store only while nothing at all is known. */
  async current(): Promise<GateRule[]> {
    if (this.now() - this.readAt < this.ttlMs && this.rules) return this.rules;
    const read = this.refresh();
    return this.rules ?? read;
  }

  /** The stored rules, read now for the operator; throws when the store cannot be read. */
  async read(): Promise<GateRule[]> {
    return this.took(await this.store.gateRules());
  }

  /** Adds the operator's rule with a new id and the time: the rules after and its id, or null when the list is full. */
  async add(rule: GateRule): Promise<{ rules: GateRule[]; id: string } | null> {
    const id = this.newId();
    const rules = await this.store.addGateRule({ ...rule, id, at: this.now() }, GATE_LIMITS.rules);
    return rules && { rules: this.took(rules), id };
  }

  /** Takes the rule with this id away: the rules after, or null when none has it. */
  async remove(id: string): Promise<GateRule[] | null> {
    const rules = await this.store.removeGateRule(id);
    return rules && this.took(rules);
  }

  async clear(): Promise<GateRule[]> {
    await this.store.clearGateRules(this.now());
    return this.took([]);
  }

  /** The rules as the store holds them now, in force at once. */
  private took(rules: GateRule[]): GateRule[] {
    this.generation++;
    this.rules = rules;
    this.readAt = this.now();
    return rules;
  }

  /** One read behind the launches at a time; kept only if no operator read or change came after its start. */
  private refresh(): Promise<GateRule[]> {
    if (this.reading) return this.reading;
    const gen = this.generation;
    const current = () => gen === this.generation;
    const reading: Promise<GateRule[]> = this.store.gateRules().then(
      (rules) => {
        if (!current()) return this.rules ?? rules;
        this.rules = rules;
        this.readAt = this.now();
        return rules;
      },
      () => {
        if (current()) {
          this.rules ??= [];
          // tried again GATE_RETRY_MS from now, not on every launch while the database is down
          this.readAt = this.now() - this.ttlMs + this.retryMs;
        }
        return this.rules ?? [];
      },
    ).finally(() => {
      if (this.reading === reading) this.reading = null;
    });
    this.reading = reading;
    return reading;
  }
}

const books = new WeakMap<GateStore, GateBook>();

/** The book a store's routes share, made on first use (app.ts passes its own in Deps). */
export function bookOf(store: GateStore, now: () => number): GateBook {
  let b = books.get(store);
  if (!b) books.set(store, b = new GateBook(store, now));
  return b;
}

/** GET /v1/gate for anyone; GET and POST /v1/admin/gate for the operator (`admin`: the key matched). */
export async function gateRoute(req: Req, book: GateBook, admin: boolean): Promise<Reply> {
  if (req.path === '/v1/gate') {
    if (req.method !== 'GET') return { status: 404 };
    const ask = gateAsk(req.query);
    if (!ask) return { status: 400, body: { error: 'bad ask' } };
    return { status: 200, body: { action: gateFor(await book.current(), ask) } };
  }
  if (!admin) return { status: 401 };
  if (req.method !== 'GET' && req.method !== 'POST') return { status: 404 };
  const c = req.method === 'POST' ? checkGateChange(req.body) : null;
  if (c && !c.ok) return { status: 400, body: { error: c.reason } };
  try {
    if (!c) return { status: 200, body: { rules: await book.read() } };
    const change = c.value;
    if ('add' in change) {
      const added = await book.add(change.add);
      return added ? { status: 200, body: added } : { status: 409, body: { error: 'full' } };
    }
    if ('remove' in change) {
      const rules = await book.remove(change.remove);
      return rules ? { status: 200, body: { rules } } : { status: 404, body: { error: 'no such rule' } };
    }
    return { status: 200, body: { rules: await book.clear() } };
  } catch {
    // the store failed: never an empty list the operator's tool could mistake for "no rules"
    return { status: 503, body: { error: 'store' } };
  }
}
