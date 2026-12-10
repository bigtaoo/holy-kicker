// Gift codes on hk.gamestao.com (docs/live-ops.md "Gift codes", server/src/codes.ts): a player types
// one in Settings → Account & data and gets its copper, jade and drops once per install. Never on
// iOS or WeChat. The server keeps only a code's HMAC, so a batch's codes are printed once, here.
//   node build/codes.mjs                                         list every code (or batch) with its id and uses
//   node build/codes.mjs add LANTERN26 --jade=60 --uses=5000 --from=2026-12-21 --to=2027-01-04 --note="stream"
//   node build/codes.mjs batch 200 --prefix=PG --copper=1500 --to=2027-01-31 --note="Playgama newsletter"
//   node build/codes.mjs stop 3f2a9c01                           no one else can take it (or any code of that batch)
// A reward is any of --copper, --jade, --drops, each up to balance.json codes.max. A single code
// may be taken by --uses installs (1 if not given); a batch's codes once each, one per install a batch.
// --game=monk|corgi limits it to a game (monk when not given). --dry prints what would be sent,
// --api=http://localhost:8080 talks to a local server. HK_ADMIN_KEY in the environment (never printed).

import { admin, cli, dayOf, dayText, fail, run, valueOf, wholeOf } from './adminCli.mjs';

const { flag, words, api, dry } = cli();
const [command = 'list', ...rest] = words;
const PATH = '/v1/admin/codes';
const EXTRA = { 404: 'no such code', 409: 'that code exists already, or the list is full' };

/** One line per code or batch. */
function describe(row) {
  const reward = Object.entries(row.reward).map(([k, v]) => `${v} ${k}`).join(' + ');
  const what = row.n > 1 ? `batch of ${row.n} ${row.hint}…` : `${row.hint}…`;
  const when = row.from || row.to ? `  ${dayText(row.from) || 'now'} → ${dayText(row.to) || 'open'}` : '';
  const state = row.stopped ? '  STOPPED' : '';
  return `${row.id}  ${what.padEnd(18)} ${reward.padEnd(28)} ${row.used}/${row.uses} taken${when}${
    row.game ? `  ${row.game}` : ''
  }${state}${row.note ? `  ${row.note}` : ''}`;
}

function show(rows) {
  if (!rows?.length) console.log('no codes');
  else rows.forEach((r) => console.log(describe(r)));
}

/** The terms the flags describe (the server checks them again). */
function termsOf() {
  const reward = {};
  for (const k of ['copper', 'jade', 'drops']) {
    const v = wholeOf(flag, k, 1);
    if (v !== undefined) reward[k] = v;
  }
  if (!Object.keys(reward).length) fail('give a reward: --copper, --jade and/or --drops');
  const terms = { reward };
  const from = dayOf(flag, 'from');
  const to = dayOf(flag, 'to');
  if (from !== undefined) terms.from = from;
  if (to !== undefined) terms.to = to;
  for (const name of ['game', 'note']) {
    const v = valueOf(flag, name);
    if (v !== undefined) terms[name] = v;
  }
  return terms;
}

async function change(body) {
  if (dry) {
    console.log('would send:');
    console.log(JSON.stringify(body, null, 2));
    return;
  }
  const reply = await admin(api, PATH, 'POST', body, EXTRA);
  if (reply.made) {
    console.log(`made ${reply.made.length} codes (batch ${reply.id}); the server keeps none of them, save this list now:`);
    reply.made.forEach((c) => console.log(c));
    console.log('');
  } else if (reply.id) console.log(`added ${reply.id}`);
  show(reply.codes);
}

async function main() {
  if (command === 'list') return show((await admin(api, PATH, 'GET', undefined, EXTRA)).codes);
  if (command === 'add') {
    const code = rest[0];
    if (!code) fail('add needs the code, as `add LANTERN26 --jade=60`');
    const uses = wholeOf(flag, 'uses', 1);
    return change({ add: { code, ...termsOf(), ...(uses !== undefined ? { uses } : {}) } });
  }
  if (command === 'batch') {
    if (!/^\d+$/.test(rest[0] ?? '')) fail('batch needs how many codes, as `batch 200 --copper=1500`');
    if (flag('uses') !== undefined) fail("a batch's codes are taken once each: leave --uses out");
    const prefix = valueOf(flag, 'prefix');
    return change({ batch: { n: Number(rest[0]), ...termsOf(), ...(prefix !== undefined ? { prefix } : {}) } });
  }
  if (command === 'stop') {
    const id = rest[0] ?? '';
    if (!/^[0-9a-f]{8}$/.test(id)) fail('stop needs a code id, as `list` shows it (8 hex digits)');
    return change({ stop: id });
  }
  fail(`unknown command ${command}: list, add <CODE>, batch <n> or stop <id>`);
}

await run(main);
