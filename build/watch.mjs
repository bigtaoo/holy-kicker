// The server's alarm (docs/rollback.md "Alerts"): /health, then GET /v1/admin/watch, which judges the
// last hour's 5xx share and the device errors today brings in far more often than the week before
// (server/src/watch.ts). Run by hand it prints the whole report:
//
//   node build/watch.mjs [--api=http://localhost:8080]
//
// .github/workflows/watch.yml runs it hourly and after every deploy with --issue: an alert opens an
// issue labelled `alert` in the repository (GitHub mails it to the owner), a new kind of alert on an
// open one adds a comment, and a clean run closes it. The repository is public, so the issue and
// the job's log name only the kinds of alert and their counts, never a message: the messages are
// read here, by hand, or on /dash. The admin key comes from the environment (HK_ADMIN_KEY), never printed.

import { cli, run } from './adminCli.mjs';
import { isMain } from './isMain.mjs';

const TIMEOUT_MS = 20_000;
const LABEL = 'alert';
const MARK = /<!-- alert-kinds: ([^>]*) -->/;

/** An alert's kind, the only part the public issue shows: 5xx, health, watch, stats or error. */
export const kindOf = (key) => key.split(':')[0];

/** The public lines for these alerts: one per kind, with how many. */
export function publicLines(alerts) {
  const kinds = new Map();
  for (const a of alerts) kinds.set(kindOf(a.key), (kinds.get(kindOf(a.key)) ?? 0) + 1);
  const what = {
    health: 'GET /health did not answer 200',
    watch: 'GET /v1/admin/watch could not be read',
    '5xx': "the last hour's 5xx share is over 5%",
    error: 'new device errors today',
    stats: 'the server could not read device errors from its database',
  };
  return [...kinds].map(([k, n]) => `- **${k}**: ${what[k] ?? k}${k === 'error' ? ` (${n})` : ''}`);
}

async function get(url, headers = {}) {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch (e) {
    return { status: 0, body: null, error: e.message };
  }
}

/** Every alert: the server's own report's, and the two this script raises when it cannot get one. */
async function alertsOf(api) {
  const alerts = [];
  const health = await get(`${api}/health`);
  if (health.status !== 200) alerts.push({ key: 'health', text: `GET /health: ${health.status || health.error}` });
  const key = process.env.HK_ADMIN_KEY;
  if (!key) return { alerts: [...alerts, { key: 'watch', text: 'HK_ADMIN_KEY is not set' }], report: null };
  const watch = await get(`${api}/v1/admin/watch`, { authorization: `Bearer ${key}` });
  if (watch.status !== 200 || !watch.body) {
    return { alerts: [...alerts, { key: 'watch', text: `GET /v1/admin/watch: ${watch.status || watch.error}` }], report: null };
  }
  return { alerts: [...alerts, ...watch.body.alerts], report: watch.body };
}

function printReport(report, alerts) {
  if (report) {
    const n = report.minutes.reduce((s, m) => s + m.n, 0);
    const bad = report.minutes.reduce((s, m) => s + m.fiveXx, 0);
    console.log(`up since ${new Date(report.since).toISOString()}; last hour ${n} answers, ${bad} 5xx`);
    for (const m of report.messages.slice(0, 10)) console.log(`  threw ${m.n}× (last ${new Date(m.last).toISOString()}): ${m.msg}`);
  }
  console.log(alerts.length ? 'alerts:' : 'no alerts');
  for (const a of alerts) console.log(`  ${a.key}: ${a.text}`);
}

/** One GitHub REST call with the job's token. */
async function github(path, method = 'GET', body) {
  const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    method,
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok && !(method === 'POST' && path === '/labels' && res.status === 422)) {
    throw new Error(`GitHub ${method} ${path}: ${res.status}`);
  }
  return res.status === 204 ? null : res.json();
}

/** Opens, updates or closes the alert issue; returns what it did. */
async function raise(alerts) {
  const open = (await github(`/issues?labels=${LABEL}&state=open&per_page=1`))[0];
  const kinds = [...new Set(alerts.map((a) => kindOf(a.key)))].sort();
  const body = (lines) =>
    `${lines.join('\n')}\n\nDetails: \`node build/watch.mjs\` with HK_ADMIN_KEY, or https://hk.gamestao.com/dash (docs/rollback.md).`
    + `\n\n<!-- alert-kinds: ${kinds.join(' ')} -->`;
  if (!alerts.length) {
    if (!open) return 'all clear';
    await github(`/issues/${open.number}/comments`, 'POST', { body: 'All clear: no alert on the latest run.' });
    await github(`/issues/${open.number}`, 'PATCH', { state: 'closed' });
    return `all clear, closed #${open.number}`;
  }
  if (!open) {
    await github('/labels', 'POST', { name: LABEL, color: 'b60205', description: 'The server alarm (build/watch.mjs)' });
    const made = await github('/issues', 'POST', { title: `Server alert: ${kinds.join(', ')}`, labels: [LABEL],
      body: body(publicLines(alerts)) });
    return `opened #${made.number}`;
  }
  const had = new Set((MARK.exec(open.body ?? '')?.[1] ?? '').split(' ').filter(Boolean));
  const fresh = kinds.filter((k) => !had.has(k));
  if (!fresh.length) return `still open: #${open.number}`;
  await github(`/issues/${open.number}`, 'PATCH', { body: body(publicLines(alerts)) });
  await github(`/issues/${open.number}/comments`, 'POST', {
    body: `New: ${fresh.join(', ')}\n\n${publicLines(alerts.filter((a) => fresh.includes(kindOf(a.key)))).join('\n')}`,
  });
  return `commented on #${open.number}`;
}

if (isMain(import.meta.url)) {
  await run(async () => {
    const { flag, api } = cli();
    const { alerts, report } = await alertsOf(api);
    if (flag('issue') !== true) {
      printReport(report, alerts);
      return;
    }
    // the public log: kinds and counts only
    console.log(publicLines(alerts).join('\n') || 'no alerts');
    console.log(await raise(alerts));
  });
}
