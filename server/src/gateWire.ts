import type { Host } from './protocol';
import { isGame, type Game } from './game';

// The kill switch's wire format (docs/platforms.md "Kill switch"): the operator's rules, the question
// a build asks before its first screen and the answer. Pure, shared by the client and the server.
//   GET  /v1/gate?h=<host>&g=<game>&b=<build>&e=<engine>   → GateAnswer (anyone)
//   GET  /v1/admin/gate                                   → { rules: GateRule[] } (the admin key)
//   POST /v1/admin/gate  GateChange                       → { rules: GateRule[], id? } (the admin key)
// Each change is one step on the stored list (add one rule, remove one by its id, clear), so two
// operators' changes never undo each other; a store that cannot be read or written answers 503.
// build/gate.mjs reads and changes the rules.

export const GATE_ACTIONS = ['play', 'reload', 'stop'] as const;
export type GateAction = (typeof GATE_ACTIONS)[number];

/** The hosts that ask: iOS has its hot update's stop and revoke, GameDistribution is offline, the rest are shelved. */
export const GATE_HOSTS: readonly Host[] = ['web', 'playgama'];

/**
 * What a rule can do. `field` is no action of the answer: it sends the builds it fits back from the yard stages to the
 * open field (GateAnswer.field), beside whatever the other rules say.
 */
const GATE_RULES = ['stop', 'reload', 'field'] as const;

export interface GateRule {
  /** `stop` keeps the build from starting; `reload` asks a web player to load the current deploy; `field` plays the open field. */
  action: (typeof GATE_RULES)[number];
  /** Only builds on this host; every asking host without. */
  host?: Host;
  /** Only this game (game.ts); both without. */
  game?: Game;
  /** Only this build (`version+sha`, as __HK_BUILD__). */
  build?: string;
  /** Only builds whose engine is below this. */
  engineBelow?: number;
  /** Every build the other fields leave in: needed when a rule names neither a build nor an engine. */
  all?: true;
  /** Why, for the operator. */
  note?: string;
  /** The rule's id, given by the server when it is added: what a removal names. */
  id?: string;
  /** When the rule was set (ms), filled in by the server. */
  at?: number;
}

/** One change the operator sends: add a rule (without id and time), remove the rule with an id, or clear them all. */
export type GateChange = { add: GateRule } | { remove: string } | { clear: true };

export interface GateAnswer {
  action: GateAction;
  /** The build plays the open field, not the yard stages; left out unless a rule says so, and a build that does not know it ignores it. */
  field?: true;
}

/** What a build says about itself when it asks. */
export interface GateAsk {
  host: Host;
  game: Game;
  build: string;
  engine: number;
}

export const GATE_LIMITS = { rules: 50, note: 200 } as const;
const BUILD = /^[\w.+-]{1,32}$/;
/** A rule's id as the server gives it (gate.ts). */
export const GATE_ID = /^[0-9a-f]{8}$/;
/** The fields an operator's new rule may carry: `id` and `at` are the server's. */
const RULE_FIELDS: ReadonlySet<string> = new Set(['action', 'host', 'game', 'build', 'engineBelow', 'all', 'note']);

/** The action in a reply, or null for anything else. */
export function gateAction(reply: unknown): GateAction | null {
  const a = (reply as { action?: unknown } | null)?.action;
  return (GATE_ACTIONS as readonly unknown[]).includes(a) ? (a as GateAction) : null;
}

/** Whether a reply sends the build back to the open field; anything but a clear yes is no. */
export const gateField = (reply: unknown): boolean => (reply as { field?: unknown } | null)?.field === true;

/** Whether the asked build is one the rule names. */
const fits = (r: GateRule, q: GateAsk): boolean =>
  (r.host === undefined || r.host === q.host) &&
  (r.game === undefined || r.game === q.game) &&
  (r.build === undefined || r.build === q.build) &&
  (r.engineBelow === undefined || q.engine < r.engineBelow);

/** The asked build's action: a stop beats a reload, and no rule that fits means play. */
export function gateFor(rules: readonly GateRule[], q: GateAsk): GateAction {
  const told = new Set(rules.filter((r) => fits(r, q)).map((r) => r.action));
  return told.has('stop') ? 'stop' : told.has('reload') ? 'reload' : 'play';
}

/** The whole answer: the action, and beside it the open field when a rule sends the build there. */
export function gateAnswer(rules: readonly GateRule[], q: GateAsk): GateAnswer {
  const field = rules.some((r) => r.action === 'field' && fits(r, q));
  return { action: gateFor(rules, q), ...(field ? { field } : {}) };
}

/** A build's question from its query string, or null when it does not make sense (a host that does not ask included). */
export function gateAsk(query: URLSearchParams): GateAsk | null {
  const host = query.get('h') ?? '', game = query.get('g') ?? 'monk', build = query.get('b') ?? '', engine = query.get('e') ?? '';
  if (!GATE_HOSTS.includes(host as Host) || !isGame(game) || !BUILD.test(build) || !/^\d{1,6}$/.test(engine)) return null;
  return { host: host as Host, game, build, engine: Number(engine) };
}

type Checked<T> = { ok: true; value: T } | { ok: false; reason: string };

/** A new rule as the operator sends it, checked field by field (the server gives it its id and time). */
export function checkGateRule(raw: unknown): Checked<GateRule> {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { ok: false, reason: 'bad rule' };
  if (Object.keys(r).some((k) => !RULE_FIELDS.has(k))) return { ok: false, reason: 'unknown field' };
  if (!(GATE_RULES as readonly unknown[]).includes(r.action)) return { ok: false, reason: 'bad action' };
  if (r.host !== undefined && !GATE_HOSTS.includes(r.host as Host)) return { ok: false, reason: 'bad host' };
  if (r.game !== undefined && !isGame(r.game)) return { ok: false, reason: 'bad game' };
  if (r.build !== undefined && (typeof r.build !== 'string' || !BUILD.test(r.build))) return { ok: false, reason: 'bad build' };
  if (r.engineBelow !== undefined && !(Number.isInteger(r.engineBelow) && (r.engineBelow as number) > 0))
    return { ok: false, reason: 'bad engine' };
  if (r.all !== undefined && r.all !== true) return { ok: false, reason: 'bad all' };
  if (r.note !== undefined && (typeof r.note !== 'string' || r.note.length > GATE_LIMITS.note)) return { ok: false, reason: 'bad note' };
  // a rule over every build must say so: a slip of the flags cannot stop the whole game
  if (r.build === undefined && r.engineBelow === undefined && r.all !== true) return { ok: false, reason: 'rule too wide' };
  const rule: GateRule = { action: r.action as GateRule['action'] };
  for (const k of ['host', 'game', 'build', 'engineBelow', 'all', 'note'] as const)
    if (r[k] !== undefined) Object.assign(rule, { [k]: r[k] });
  return { ok: true, value: rule };
}

/** The operator's change, read from a POST body: exactly one of add, remove or clear. */
export function checkGateChange(body: unknown): Checked<GateChange> {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { ok: false, reason: 'bad change' };
  const keys = Object.keys(b);
  if (keys.length !== 1) return { ok: false, reason: 'bad change' };
  if ('add' in b) {
    const c = checkGateRule(b.add);
    return c.ok ? { ok: true, value: { add: c.value } } : c;
  }
  if ('remove' in b)
    return typeof b.remove === 'string' && GATE_ID.test(b.remove)
      ? { ok: true, value: { remove: b.remove } }
      : { ok: false, reason: 'bad id' };
  if ('clear' in b) return b.clear === true ? { ok: true, value: { clear: true } } : { ok: false, reason: 'bad change' };
  return { ok: false, reason: 'bad change' };
}
