// What the operator's admin commands share (build/codes.mjs, build/live.mjs): flags as --name or
// --name=value, the admin key from the environment (never printed), one fetch per call, and a
// refusal that stops the command with a message rather than process.exit (an open fetch socket on
// Windows trips libuv). build/gate.mjs predates this and keeps its own copy.

export class Refused extends Error {}

/** Stops the command with this message. */
export function fail(message) {
  throw new Refused(message);
}

export function cli(argv = process.argv.slice(2)) {
  const flag = (name) => {
    const a = argv.find((x) => x === `--${name}` || x.startsWith(`--${name}=`));
    return a === undefined ? undefined : a.includes('=') ? a.slice(a.indexOf('=') + 1) : true;
  };
  const words = argv.filter((a) => !a.startsWith('--'));
  const api = String(flag('api') ?? 'https://hk.gamestao.com').replace(/\/$/, '');
  return { flag, words, api, dry: flag('dry') === true };
}

/** A flag that must carry a value when given. */
export function valueOf(flag, name) {
  const v = flag(name);
  if (v === true || v === '') fail(`--${name} needs a value, as --${name}=...`);
  return v;
}

/** A whole-number flag from `min` up, or undefined. */
export function wholeOf(flag, name, min = 0) {
  const v = valueOf(flag, name);
  if (v === undefined) return undefined;
  if (!/^\d+$/.test(String(v)) || Number(v) < min) fail(`--${name} needs a whole number from ${min} up`);
  return Number(v);
}

/** A day flag, written 2026-12-21 or 20261221, as the server's yyyymmdd number. */
export function dayOf(flag, name) {
  const v = valueOf(flag, name);
  if (v === undefined) return undefined;
  const m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(String(v));
  if (!m) fail(`--${name} needs a day, as --${name}=2026-12-21`);
  return Number(m[1] + m[2] + m[3]);
}

/** 20261221 → 2026-12-21. */
export const dayText = (d) => (d === undefined ? '' : `${String(d).slice(0, 4)}-${String(d).slice(4, 6)}-${String(d).slice(6)}`);

const REFUSED = {
  401: 'the admin key was refused',
  503: 'the server could not reach its database; nothing changed, try again',
};

/** One call to an admin route; `extra` names what a 409 or 404 means there. */
export async function admin(api, path, method, body, extra = {}) {
  const key = process.env.HK_ADMIN_KEY;
  if (!key) fail('HK_ADMIN_KEY is not set (docs/retention.md: read it through sops, never paste it here)');
  const res = await fetch(`${api}${path}`, {
    method,
    headers: { authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const reply = await res.json().catch(() => ({}));
  if (!res.ok) fail(`${method} ${path}: ${res.status} ${reply.error ?? extra[res.status] ?? REFUSED[res.status] ?? ''}`.trim());
  return reply;
}

/** Runs the command, printing a refusal instead of a stack. */
export async function run(main) {
  await main().catch((e) => {
    if (!(e instanceof Refused)) throw e;
    console.error(e.message);
    process.exitCode = 1;
  });
}
