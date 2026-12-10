import { DYE_COPPER_FROM, type PropValue } from './protocol';

// The economy part of the operator's numbers (GET /v1/stats `economy`, the /dash "Economy" section,
// docs/retention.md): what the lobby sells (`buy` by item, with the copper and jade spent) and what
// it pays out (`claim` by kind: tasks, the return gift, gift codes, the season trial, events, …).
// Counted by event over the host's whole traffic, like the live-ops numbers. A store tallies the
// window's buys and claims by economyKey, the same rule for the memory store and MongoDB, and
// economyOf turns the tally into rows.

/** The props economyKey reads (MongoDB groups on them, `big` being `spent` at DYE_COPPER_FROM or over). */
export const ECONOMY_PROPS = ['item', 'kind', 'pay', 'from', 'what', 'tier', 'code', 'event'] as const;
/** The props a tally sums. */
export const ECONOMY_SUMS = ['spent', 'copper', 'jade', 'drops'] as const;

type Props = Partial<Record<string, PropValue>>;

/** One key's count: events, the installs that sent them, and the props summed. */
interface EconomyCell {
  n: number;
  installs: Set<string>;
  spent: number;
  copper: number;
  jade: number;
  drops: number;
}

/** The window's buys and claims by economyKey. */
export type EconomyTally = Map<string, EconomyCell>;

/** One kind of buy: how many, by how many installs, the copper and jade spent and the haul it paid back (chests, patrols). */
interface BuyRow {
  item: string;
  /** How: a chest's `kind`, a patrol's `pay`, `results` for the results' power-up; '' for none. */
  how: string;
  n: number;
  installs: number;
  copperSpent: number;
  jadeSpent: number;
  copper: number;
  jade: number;
  drops: number;
}

/** One kind of claim: how many, by how many installs and what it paid out. */
interface ClaimRow {
  what: string;
  /** Which: a return gift's `tier`, a gift code's id, an event's id; '' for the rest. */
  which: string;
  n: number;
  installs: number;
  copper: number;
  jade: number;
  drops: number;
}

export interface EconomyStats {
  /** Installs that bought anything in the window. */
  buyers: number;
  copperSpent: number;
  jadeSpent: number;
  buys: BuyRow[];
  claims: ClaimRow[];
}

/** Items whose `spent` is copper; the rest are paid in jade, but a dye by its price (spentIn). */
const COPPER_ITEMS = new Set(['train', 'merge', 'lamp']);

/** The currency a buy's `spent` is in: a dye priced in copper costs DYE_COPPER_FROM or more, one in jade less. */
export function spentIn(item: string, spent: number): 'copper' | 'jade' {
  if (COPPER_ITEMS.has(item)) return 'copper';
  return item === 'dye' && spent >= DYE_COPPER_FROM ? 'copper' : 'jade';
}

const str = (v: PropValue | undefined): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const num = (v: PropValue | undefined): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** The detail a buy is split by. */
function how(p: Props): string {
  if (p.item === 'chest') return str(p.kind);
  if (p.item === 'patrol') return str(p.pay);
  return p.from === 'results' ? 'results' : '';
}

/** The detail a claim is split by: only the live-ops claims name one. */
function which(p: Props): string {
  if (p.what === 'back') return str(p.tier);
  if (p.what === 'code') return str(p.code);
  if (p.what === 'event') return str(p.event);
  return '';
}

/**
 * The tally key of event `e` with props `p` (`big`: its `spent` is DYE_COPPER_FROM or over, which
 * MongoDB groups on instead of every price), or null for an event the economy does not count.
 */
export function economyKey(e: string, p: Props, big = num(p.spent) >= DYE_COPPER_FROM): string | null {
  if (e === 'buy') {
    const item = str(p.item) || '?';
    return JSON.stringify(['buy', item, how(p), spentIn(item, big ? DYE_COPPER_FROM : 0)]);
  }
  if (e === 'claim') return JSON.stringify(['claim', str(p.what) || '?', which(p)]);
  return null;
}

/** Adds `n` events `e` with props `p` from `install`, its sums already added up in `sums` (one event's props by default). */
export function tallyEconomy(t: EconomyTally, e: string, p: Props | undefined, install: string, n = 1, sums: Props = p ?? {},
  big?: boolean): void {
  const key = economyKey(e, p ?? {}, big);
  if (key === null) return;
  const c = t.get(key) ?? { n: 0, installs: new Set<string>(), spent: 0, copper: 0, jade: 0, drops: 0 };
  c.n += n;
  c.installs.add(install);
  for (const k of ECONOMY_SUMS) c[k] += num(sums[k]);
  t.set(key, c);
}

/** The rows of a tally, the most common first. */
export function economyOf(t: EconomyTally): EconomyStats {
  const buys = new Map<string, BuyRow & { who: Set<string> }>();
  const claims: ClaimRow[] = [];
  const buyers = new Set<string>();
  let copperSpent = 0, jadeSpent = 0;
  for (const [key, c] of t) {
    const [kind, a, b, cur] = JSON.parse(key) as [string, string, string, string?];
    const haul = { copper: c.copper, jade: c.jade, drops: c.drops };
    if (kind === 'claim') {
      claims.push({ what: a, which: b, n: c.n, installs: c.installs.size, ...haul });
      continue;
    }
    for (const i of c.installs) buyers.add(i);
    const copper = cur === 'copper' ? c.spent : 0, jade = cur === 'copper' ? 0 : c.spent;
    copperSpent += copper;
    jadeSpent += jade;
    // a dye's copper and jade buys are one row
    const row = buys.get(`${a}/${b}`) ??
      { item: a, how: b, n: 0, installs: 0, copperSpent: 0, jadeSpent: 0, copper: 0, jade: 0, drops: 0, who: new Set<string>() };
    row.n += c.n;
    for (const i of c.installs) row.who.add(i);
    row.installs = row.who.size;
    row.copperSpent += copper;
    row.jadeSpent += jade;
    row.copper += c.copper;
    row.jade += c.jade;
    row.drops += c.drops;
    buys.set(`${a}/${b}`, row);
  }
  const order = <R extends { n: number }>(name: (r: R) => string) => (x: R, y: R) => y.n - x.n || name(x).localeCompare(name(y));
  return {
    buyers: buyers.size,
    copperSpent,
    jadeSpent,
    buys: [...buys.values()].map(({ who: _, ...r }) => r).sort(order((r) => `${r.item}/${r.how}`)),
    claims: claims.sort(order((r) => `${r.what}/${r.which}`)),
  };
}
