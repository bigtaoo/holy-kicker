import type { Host } from './protocol';
import { isGame, type Game } from './game';

// The kill switch's wire format (docs/design.md "Kill switch"): the operator's rules, the question
// a build asks before its first screen and the answer. Pure, shared by the client and the server.
//   GET  /v1/gate?h=<host>&g=<game>&b=<build>&e=<engine>   → GateAnswer (anyone)
//   GET  /v1/admin/gate                                   → { rules: GateRule[] } (the admin key)
//   POST /v1/admin/gate  { rules: GateRule[] }            → the rules kept, in place of the old (the admin key)
// build/gate.mjs reads and writes the rules.

export const GATE_ACTIONS = ['play', 'reload', 'stop'] as const;
export type GateAction = (typeof GATE_ACTIONS)[number];

/** The hosts that ask: iOS has its hot update's stop and revoke, GameDistribution is offline, the rest are shelved. */
export const GATE_HOSTS: readonly Host[] = ['web', 'playgama'];

export interface GateRule {
  /** `stop` keeps the build from starting; `reload` asks a web player to load the current deploy. */
  action: Exclude<GateAction, 'play'>;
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
  /** When the rule was set (ms), filled in by the server. */
  at?: number;
}

export interface GateAnswer {
  action: GateAction;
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

/** The action in a reply, or null for anything else. */
export function gateAction(reply: unknown): GateAction | null {
  const a = (reply as { action?: unknown } | null)?.action;
  return (GATE_ACTIONS as readonly unknown[]).includes(a) ? (a as GateAction) : null;
}

/** The asked build's action: a stop beats a reload, and no rule that fits means play. */
export function gateFor(rules: readonly GateRule[], q: GateAsk): GateAction {
  let action: GateAction = 'play';
  for (const r of rules) {
    if (r.host !== undefined && r.host !== q.host) continue;
    if (r.game !== undefined && r.game !== q.game) continue;
    if (r.build !== undefined && r.build !== q.build) continue;
    if (r.engineBelow !== undefined && !(q.engine < r.engineBelow)) continue;
    if (r.action === 'stop') return 'stop';
    action = r.action;
  }
  return action;
}

/** A build's question from its query string, or null when it does not make sense (a host that does not ask included). */
export function gateAsk(query: URLSearchParams): GateAsk | null {
  const host = query.get('h') ?? '', game = query.get('g') ?? 'monk', build = query.get('b') ?? '', engine = query.get('e') ?? '';
  if (!GATE_HOSTS.includes(host as Host) || !isGame(game) || !BUILD.test(build) || !/^\d{1,6}$/.test(engine)) return null;
  return { host: host as Host, game, build, engine: Number(engine) };
}

type Checked<T> = { ok: true; value: T } | { ok: false; reason: string };

/** The operator's rules as sent, checked field by field; a rule without `at` is new (the server stamps it). */
export function checkGateRules(body: unknown): Checked<GateRule[]> {
  const list = (body as { rules?: unknown } | null)?.rules;
  if (!Array.isArray(list) || list.length > GATE_LIMITS.rules) return { ok: false, reason: 'bad rules' };
  const rules: GateRule[] = [];
  for (const raw of list) {
    const r = raw as Record<string, unknown> | null;
    if (!r || typeof r !== 'object') return { ok: false, reason: 'bad rule' };
    const known = ['action', 'host', 'game', 'build', 'engineBelow', 'all', 'note', 'at'];
    if (Object.keys(r).some((k) => !known.includes(k))) return { ok: false, reason: 'unknown field' };
    if (r.action !== 'stop' && r.action !== 'reload') return { ok: false, reason: 'bad action' };
    if (r.host !== undefined && !GATE_HOSTS.includes(r.host as Host)) return { ok: false, reason: 'bad host' };
    if (r.game !== undefined && !isGame(r.game)) return { ok: false, reason: 'bad game' };
    if (r.build !== undefined && (typeof r.build !== 'string' || !BUILD.test(r.build))) return { ok: false, reason: 'bad build' };
    if (r.engineBelow !== undefined && !(Number.isInteger(r.engineBelow) && (r.engineBelow as number) > 0)) return { ok: false, reason: 'bad engine' };
    if (r.all !== undefined && r.all !== true) return { ok: false, reason: 'bad all' };
    if (r.note !== undefined && (typeof r.note !== 'string' || r.note.length > GATE_LIMITS.note)) return { ok: false, reason: 'bad note' };
    if (r.at !== undefined && !(Number.isSafeInteger(r.at) && (r.at as number) > 0)) return { ok: false, reason: 'bad at' };
    // a rule over every build must say so: a slip of the flags cannot stop the whole game
    if (r.build === undefined && r.engineBelow === undefined && r.all !== true) return { ok: false, reason: 'rule too wide' };
    const rule: GateRule = { action: r.action };
    for (const k of ['host', 'game', 'build', 'engineBelow', 'all', 'note', 'at'] as const) if (r[k] !== undefined) Object.assign(rule, { [k]: r[k] });
    rules.push(rule);
  }
  return { ok: true, value: rules };
}
