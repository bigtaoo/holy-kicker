import { checkGateRules, gateAsk, gateFor, type GateRule } from './protocol';
import type { Reply, Req } from './routes';
import type { Store } from './store';

// The kill switch's routes (gateWire.ts, docs/design.md "Kill switch"): every web and Playgama
// launch asks GET /v1/gate, so the rules are read from the store at most every GATE_TTL_MS and
// a launch never waits on the database twice; a change the operator sends takes effect at once.
// A store that cannot be read keeps the last rules known (none at first, so every build plays).

/** How long the rules read from the store are trusted (ms). */
export const GATE_TTL_MS = 15_000;

export class GateBook {
  private rules: GateRule[] | null = null;
  private readAt = -Infinity;
  private reading: Promise<GateRule[]> | null = null;

  constructor(
    private readonly store: Pick<Store, 'gateRules' | 'setGateRules'>,
    private readonly now: () => number,
    private readonly ttlMs = GATE_TTL_MS,
  ) {}

  /** The rules in force: the ones read last while fresh, else read again (one read for many callers). */
  async current(): Promise<GateRule[]> {
    if (this.rules && this.now() - this.readAt < this.ttlMs) return this.rules;
    this.reading ??= this.store.gateRules().then(
      (rules) => ((this.rules = rules), (this.readAt = this.now()), rules),
      () => this.rules ?? [],
    ).finally(() => (this.reading = null));
    return this.reading;
  }

  /** The operator's new rules in place of the old, each stamped with when it was first set. */
  async set(rules: GateRule[]): Promise<GateRule[]> {
    const now = this.now();
    const kept = rules.map((r) => ({ ...r, at: r.at ?? now }));
    await this.store.setGateRules(kept, now);
    this.rules = kept;
    this.readAt = now;
    return kept;
  }
}

const books = new WeakMap<Pick<Store, 'gateRules' | 'setGateRules'>, GateBook>();

/** The book a store's routes share, made on first use (app.ts passes its own in Deps). */
export function bookOf(store: Pick<Store, 'gateRules' | 'setGateRules'>, now: () => number): GateBook {
  let b = books.get(store);
  if (!b) books.set(store, (b = new GateBook(store, now)));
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
  if (req.method === 'GET') return { status: 200, body: { rules: await book.current() } };
  if (req.method !== 'POST') return { status: 404 };
  const c = checkGateRules(req.body);
  if (!c.ok) return { status: 400, body: { error: c.reason } };
  return { status: 200, body: { rules: await book.set(c.value) } };
}
