// The kill switch's rules on hk.gamestao.com (docs/design.md "Kill switch", server/src/gateWire.ts):
// every web and Playgama build asks GET /v1/gate before its first screen, and a rule here can stop
// it (a page asking the player to come back later) or send a web player to the current deploy.
// The server takes a change at once and its cache of the rules lasts 15 s; builds remember a stop.
//   node build/gate.mjs                                    list the rules
//   node build/gate.mjs stop --build=0.0.1+e552959 --note="blank screen on iOS 17"
//   node build/gate.mjs stop --engine-below=58 --host=playgama
//   node build/gate.mjs reload --build=0.0.1+e552959      a web player on that build loads the current deploy
//   node build/gate.mjs stop --all --game=corgi           every build of a game (or host): `--all` says so on purpose
//   node build/gate.mjs remove 2                           take rule 2 (as listed) away
//   node build/gate.mjs clear                              no rules: every build plays
// A rule names a build (`version+sha`, the dashboard's build column), an engine below which it
// applies, or `--all`; --host (web, playgama) and --game (monk, corgi) narrow it. Add --dry to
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

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function admin(method, body) {
  const key = process.env.HK_ADMIN_KEY;
  if (!key) fail('HK_ADMIN_KEY is not set (docs/retention.md: read it through sops, never paste it here)');
  const res = await fetch(`${API}/v1/admin/gate`, {
    method,
    headers: { authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const reply = await res.json().catch(() => ({}));
  if (!res.ok) fail(`${method} /v1/admin/gate: ${res.status} ${reply.error ?? ''}`.trim());
  return reply.rules;
}

/** One line per rule: what it does to which builds. */
function describe(rule, i) {
  const who = [
    rule.game ?? 'both games',
    rule.host ?? 'web and playgama',
    rule.build ? `build ${rule.build}` : rule.engineBelow ? `engine < ${rule.engineBelow}` : 'every build',
  ];
  if (rule.build && rule.engineBelow) who.push(`engine < ${rule.engineBelow}`);
  const at = rule.at ? new Date(rule.at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'new';
  return `${String(i + 1).padStart(2)}. ${rule.action.toUpperCase().padEnd(6)} ${who.join(', ')}  (${at})${rule.note ? `  ${rule.note}` : ''}`;
}

function show(rules) {
  if (!rules.length) console.log('no rules: every build plays');
  else rules.forEach((r, i) => console.log(describe(r, i)));
}

/** The rule the flags describe (the server checks it again). */
function ruleOf(action) {
  const rule = { action };
  for (const [k, name] of [['host', 'host'], ['game', 'game'], ['build', 'build'], ['note', 'note']]) {
    const v = flag(name);
    if (v === true) fail(`--${name} needs a value`);
    if (v !== undefined) rule[k] = v;
  }
  const below = flag('engine-below');
  if (below !== undefined) {
    if (!/^\d+$/.test(String(below))) fail('--engine-below needs a number');
    rule.engineBelow = Number(below);
  }
  if (flag('all') === true) rule.all = true;
  if (!rule.build && !rule.engineBelow && !rule.all) fail('name a --build, an --engine-below, or say --all on purpose');
  return rule;
}

async function send(rules) {
  if (dry) {
    console.log('would send:');
    console.log(JSON.stringify({ rules }, null, 2));
    return;
  }
  show(await admin('POST', { rules }));
}

async function main() {
  const rules = await admin('GET');
  if (command === 'list') return show(rules);
  if (command === 'stop' || command === 'reload') return send([...rules, ruleOf(command)]);
  if (command === 'remove') {
    const n = Number(rest[0]);
    if (!Number.isInteger(n) || n < 1 || n > rules.length) fail(`remove needs a rule number, 1 to ${rules.length}`);
    console.log(`removing ${describe(rules[n - 1], n - 1).trim()}`);
    return send(rules.filter((_, i) => i !== n - 1));
  }
  if (command === 'clear') return send([]);
  fail(`unknown command ${command}: list, stop, reload, remove <n> or clear`);
}

await main();
