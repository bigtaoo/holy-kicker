// The limited-time events on hk.gamestao.com (docs/live-ops.md "Events", server/src/live.ts): every
// build ships a schedule (client/src/meta/balance.json events), and what is set here wins by id, so
// an event can be moved, ended early or added without a release. Lobbies read it within 15 s.
//   node build/live.mjs                                          list the server's events
//   node build/live.mjs add lanterns --id=lantern2026 --from=2027-02-01 --to=2027-02-15
//   node build/live.mjs add bounty --id=bounty1 --from=2027-01-10 --to=2027-01-12 --note="weekend"
//   node build/live.mjs end lantern2026                          today is its last day (one not started goes)
//   node build/live.mjs remove lantern2026                       the server forgets it: builds fall back to their shipped one
// Templates: lanterns, bounty. An id is lower-case letters and digits; an event lasts at most 62 days.
// --game=monk|corgi limits it to a game. --dry prints what would be sent, --api=http://localhost:8080
// talks to a local server. HK_ADMIN_KEY in the environment (never printed).

import { admin, cli, dayOf, dayText, fail, run, valueOf } from './adminCli.mjs';

const { flag, words, api, dry } = cli();
const [command = 'list', ...rest] = words;
const PATH = '/v1/admin/live';
const EXTRA = { 404: 'no such event', 409: 'the list is full: remove an event first' };
const ID = /^[a-z][a-z0-9]{2,23}$/;

function show(events) {
  if (!events?.length) console.log('no events on the server: builds keep their shipped schedule');
  else
    for (const e of events)
      console.log(
        `${e.id.padEnd(16)} ${e.template.padEnd(9)} ${dayText(e.from)} → ${dayText(e.to)}${e.game ? `  ${e.game}` : ''}${
          e.note ? `  ${e.note}` : ''
        }`,
      );
}

async function change(body) {
  if (dry) {
    console.log('would send:');
    console.log(JSON.stringify(body, null, 2));
    return;
  }
  show((await admin(api, PATH, 'POST', body, EXTRA)).events);
}

async function main() {
  if (command === 'list') return show((await admin(api, PATH, 'GET', undefined, EXTRA)).events);
  if (command === 'add') {
    const template = rest[0];
    if (!template) fail('add needs a template: lanterns or bounty');
    const id = valueOf(flag, 'id') ?? template;
    if (!ID.test(id)) fail('--id is 3 to 24 lower-case letters and digits, starting with a letter');
    const from = dayOf(flag, 'from');
    const to = dayOf(flag, 'to');
    if (from === undefined || to === undefined) fail('add needs --from and --to');
    const e = { id, template, from, to };
    for (const name of ['game', 'note']) {
      const v = valueOf(flag, name);
      if (v !== undefined) e[name] = v;
    }
    return change({ add: e });
  }
  if (command === 'end' || command === 'remove') {
    const id = rest[0] ?? '';
    if (!ID.test(id)) fail(`${command} needs an event id, as \`list\` shows it`);
    return change({ [command]: id });
  }
  fail(`unknown command ${command}: list, add <template>, end <id> or remove <id>`);
}

await run(main);
