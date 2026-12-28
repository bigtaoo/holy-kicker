// The kill switch's rules on hk.gamestao.com (docs/platforms.md "Kill switch", server/src/gateWire.ts):
// every web and Playgama build asks GET /v1/gate before its first screen and on its way back to the
// lobby, and a rule here can stop it (a page asking the player to come back later) or send a web
// player to the current deploy, or send it back from the yard stages to the open field (`field`, beside
// the other two: docs/release.md "Release day of the yard stages"). The server takes a change at once; builds remember a stop.
//   node build/gate.mjs                                    list the rules, each with its id
//   node build/gate.mjs stop --build=0.0.1+e552959 --note="blank screen on iOS 17"
//   node build/gate.mjs stop --engine-below=58 --host=playgama
//   node build/gate.mjs reload --build=0.0.1+e552959      a web player on that build loads the current deploy
//   node build/gate.mjs stop --all --game=corgi           every build of a game (or host): `--all` says so on purpose
//   node build/gate.mjs field --all --game=monk            builds that ship the yard stages play the open field
//   node build/gate.mjs remove 3f2a9c01                    take the rule with that id away
//   node build/gate.mjs clear                              no rules: every build plays
// A rule names a build (`version+sha`, the dashboard's build column), an engine below which it
// applies, or `--all`; --host (web, playgama) and --game (monk, corgi) narrow it. Each command is one
// change on the server (add one rule, remove one by id, clear), so two operators never undo each
// other, and a server that cannot reach its database changes nothing and says so. Add --dry to
// print what would be sent, --api=http://localhost:8080 for a local server. HK_ADMIN_KEY in the
// environment (never printed): $env:HK_ADMIN_KEY = (sops -d --extract '["HK_ADMIN_KEY"]' ...).

const args = process.argv.slice(2);
const flag = (name) => {
  const a = args.find((x) => x === `--${name}` || x.startsWith(`--${name}=`));
  return a === undefined ? undefined : a.includes('=') ? a.slice(a.indexOf('=') + 1) : true;
};
const words = args.filter((a) => !a.startsWith('--'));
const [command = 'list', ...rest] = words;
const API = String(flag('api') ?? 'https://hk.gamestao.com').replace(/\/$/, '');
const dry = flag('dry') === true;

class Refused extends Error {}

/** Stops the command with this message (thrown, not process.exit: an open fetch socket on Windows trips libuv). */
function fail(message) {
  throw new Refused(message);
}

const REFUSED = {
  401: 'the admin key was refused',
  409: 'the list is full: remove a rule first',
  503: 'the server could not reach its database; nothing changed, try again',
};

async function admin(method, body) {
  const key = process.env.HK_ADMIN_KEY;
  if (!key) fail('HK_ADMIN_KEY is not set (docs/retention.md: read it through sops, never paste it here)');
  const res = await fetch(`${API}/v1/admin/gate`, {
    method,
    headers: { authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const reply = await res.json().catch(() => ({}));
  if (!res.ok) fail(`${method} /v1/admin/gate: ${res.status} ${REFUSED[res.status] ?? reply.error ?? ''}`.trim());
  if (!Array.isArray(reply.rules)) fail(`${method} /v1/admin/gate: no rules in the reply`);
  return reply;
}

/** One line per rule: its id, and what it does to which builds. */
function describe(rule) {
  const who = [
    rule.game ?? 'both games',
    rule.host ?? 'web and playgama',
    rule.build ? `build ${rule.build}` : rule.engineBelow ? `engine < ${rule.engineBelow}` : 'every build',
  ];
  if (rule.build && rule.engineBelow) who.push(`engine < ${rule.engineBelow}`);
  const at = rule.at ? new Date(rule.at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'new';
  return `${rule.id ?? '(no id)'}  ${rule.action.toUpperCase().padEnd(6)} ${who.join(', ')}  (${at})${rule.note ? `  ${rule.note}` : ''}`;
}

function show(rules) {
  if (!rules.length) console.log('no rules: every build plays');
  else rules.forEach((r) => console.log(describe(r)));
}

/** The rule the flags describe (the server checks it again). */
function ruleOf(action) {
  const rule = { action };
  for (const name of ['host', 'game', 'build', 'note']) {
    const v = flag(name);
    if (v === true || v === '') fail(`--${name} needs a value, as --${name}=...`);
    if (v !== undefined) rule[name] = v;
  }
  const below = flag('engine-below');
  if (below !== undefined) {
    if (!/^\d+$/.test(String(below)) || Number(below) < 1) fail('--engine-below needs a whole number from 1 up');
    rule.engineBelow = Number(below);
  }
  if (flag('all') === true) rule.all = true;
  if (rule.build === undefined && rule.engineBelow === undefined && !rule.all)
    fail('name a --build, an --engine-below, or say --all on purpose');
  return rule;
}

async function change(body) {
  if (dry) {
    console.log('would send:');
    console.log(JSON.stringify(body, null, 2));
    return;
  }
  const reply = await admin('POST', body);
  if (reply.id) console.log(`added ${reply.id}`);
  show(reply.rules);
}

async function main() {
  if (command === 'list') return show((await admin('GET')).rules);
  if (['stop', 'reload', 'field'].includes(command)) return change({ add: ruleOf(command) });
  if (command === 'remove') {
    const id = rest[0] ?? '';
    if (!/^[0-9a-f]{8}$/.test(id)) fail('remove needs a rule id, as `list` shows it (8 hex digits)');
    if (!dry) {
      const rule = (await admin('GET')).rules.find((r) => r.id === id);
      if (!rule) fail(`no rule ${id}`);
      console.log(`removing ${describe(rule)}`);
    }
    return change({ remove: id });
  }
  if (command === 'clear') return change({ clear: true });
  fail(`unknown command ${command}: list, stop, reload, field, remove <id> or clear`);
}

await main().catch((e) => {
  if (!(e instanceof Refused)) throw e;
  console.error(e.message);
  process.exitCode = 1;
});
