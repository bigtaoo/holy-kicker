import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { availableParallelism, constants, setPriority, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

// The yard prototype's measurement (engine/yard.ts, engine/bot/yardProbe.ts): bots play the first run's
// twenty waves on the open field and in the yards, on the same seeds, and the pass lines are judged.
// Twelve seeds take about a minute; a decision takes 24 (npm run yard -- 24).
// Usage: npm run yard [-- SEEDS] [portrait|landscape] [open|five|single ...] [style ...] [key=value ...]
// `killPercent=500 sidePercent=80 sideTicks=8 gateDepth=200` play with other numbers of the YARD table (in
// its own units: seconds, world units), as does `size=1700` or `size=2800x1600` (the yard's sides), so a
// number can be tried without editing the engine.
const FIELDS = ['open', 'five', 'single'];
const STYLES = ['casual', 'skilled', 'still', 'corner', 'gate'];

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const at = (xs, q) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))] : NaN);
const clock = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '-');
const n = (x, w, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : '-').padStart(w);

if (isMainThread) await main();
else {
  const { playYard } = await import(workerData.url);
  parentPort.on('message', (j) => parentPort.postMessage({ ...j, r: playYard(j.field, j.style, j.seed, j.wide) }));
}

/** The YARD table's source with the command line's numbers in it. */
function tuned(source, edits, wide) {
  let out = source;
  const swap = (re, to, key) => {
    if (!re.test(out)) throw new Error(`no number ${key} in the YARD table`);
    out = out.replace(re, to);
  };
  for (const [key, value] of Object.entries(edits)) {
    if (key === 'size') {
      const [w, h = w] = value.split('x').map(Number);
      const name = wide ? 'halfWide' : 'half';
      swap(new RegExp(`\\b${name}: \\{[^}]*\\}`), `${name}: { w: toFp(${w / 2}), h: toFp(${h / 2}) }`, key);
    } else swap(new RegExp(`\\b${key}: ((?:toFp|ticks)\\()?[\\d.]+`), `${key}: $1${Number(value)}`, key);
  }
  return out;
}

async function main() {
  // the machine stays usable meanwhile: low priority, and some cores left alone
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
  const args = process.argv.slice(2);
  const seeds = Number(args.find((a) => /^\d+$/.test(a)) ?? 12);
  const edits = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => a.split('=')));
  const pick = (all) => (all.some((x) => args.includes(x)) ? all.filter((x) => args.includes(x)) : all);
  const unknown = args.filter((a) => !/^\d+$/.test(a) && !a.includes('=') && ![...FIELDS, ...STYLES, 'portrait', 'landscape'].includes(a));
  if (unknown.length) throw new Error(`unknown argument ${unknown.join(' ')}`);
  const screens = pick(['portrait', 'landscape']);
  if ('size' in edits && screens.length > 1) throw new Error('size= needs one screen: portrait or landscape');
  const [fields, styles] = [pick(FIELDS), pick(STYLES)];
  const started = Date.now();
  const dir = mkdtempSync(join(tmpdir(), 'hk-yard-'));
  try {
    await build({
      entryPoints: ['engine/bot/yardProbe.ts'],
      outfile: join(dir, 'probe.mjs'),
      bundle: true,
      platform: 'node',
      format: 'esm',
      logLevel: 'error',
      plugins: [{
        name: 'yard-table',
        setup: (b) =>
          b.onLoad({ filter: /engine[\\/]yard\.ts$/ }, ({ path }) => ({
            contents: tuned(readFileSync(path, 'utf8'), edits, screens[0] === 'landscape'),
            loader: 'ts',
          })),
      }],
    });
    const url = pathToFileURL(join(dir, 'probe.mjs')).href;
    const { wallShare } = await import(url);
    const jobs = [];
    for (let seed = 1; seed <= seeds; seed++) {
      for (const screen of screens)
        for (const field of fields)
          for (const style of stylesOn(field, styles)) jobs.push({ screen, wide: screen === 'landscape', field, style, seed });
    }
    const done = await runAll(jobs, url);
    if (Object.keys(edits).length) console.log(`with ${Object.entries(edits).map(([k, v]) => `${k}=${v}`).join(' ')}`);
    for (const screen of screens) {
      const rows = {};
      for (const field of fields)
        for (const style of stylesOn(field, styles)) {
          rows[`${field} ${style}`] = summary(
            done.filter((d) => d.screen === screen && d.field === field && d.style === style).map((d) => d.r),
          );
        }
      const share = wallShare(screen === 'landscape');
      print(screen, rows, seeds, share);
      judge(rows, fields, share);
    }
    console.log(`\n(${jobs.length} runs, ${((Date.now() - started) / 1000).toFixed(0)} s)`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The camping styles need a yard: on the open field both stand where `still` does. */
function stylesOn(field, styles) {
  return field === 'open' ? styles.filter((s) => s !== 'corner' && s !== 'gate') : styles;
}

/** Plays the jobs on worker threads, each taking the next one as it is done. */
function runAll(jobs, url) {
  const count = Math.min(jobs.length, Math.max(1, Math.floor(availableParallelism() * 0.6)));
  const out = [];
  let next = 0;
  return new Promise((resolve, reject) => {
    const workers = Array.from({ length: count }, () => new Worker(new URL(import.meta.url), { workerData: { url } }));
    const stop = () => Promise.all(workers.map((w) => w.terminate()));
    for (const w of workers) {
      const feed = () => next < jobs.length && w.postMessage(jobs[next++]);
      w.on('error', (e) => void stop().then(() => reject(e)));
      w.on('message', (d) => {
        out.push(d);
        if (out.length === jobs.length) void stop().then(() => resolve(out));
        else feed();
      });
      feed();
    }
  });
}

function summary(rs) {
  const mean = (k) => sum(rs.map((r) => r[k])) / rs.length;
  const minutes = sum(rs.map((r) => r.seconds)) / 60;
  const won = rs.filter((r) => r.won);
  const yards = [0, 1, 2, 3, 4].map((n) =>
    at(rs.filter((r) => r.yards.length > n + 1 || (r.won && r.yards.length > n)).map((r) => r.yards[n]), 0.5)
  );
  return { runs: rs.length, won: won.length, timeouts: rs.filter((r) => r.timeout).length, kills: sum(rs.map((r) => r.kills)) / minutes,
    hurt: sum(rs.map((r) => r.hurt)) / minutes, screen: mean('screen'), near: mean('near'), moving: mean('moving'), level: mean('level'),
    wave: at(rs.map((r) => r.wave), 0.5), median: at(won.map((r) => r.seconds), 0.5), p90: at(won.map((r) => r.seconds), 0.9),
    wallTime: mean('wallTime'), wallHurt: (sum(rs.map((r) => r.wallHurt)) * 100) / Math.max(1, sum(rs.map((r) => r.hurt))),
    late: mean('late'), yards };
}

function print(screen, rows, seeds, share) {
  console.log(`\n== ${screen}, ${seeds} seeds (the wall zone is ${share} % of the yard; times are of the runs won) ==`);
  console.log('field  style    kills/m screen  near move% hurt/m   won wave level median   p90 wall% hurt@wall% late%  seconds per yard');
  for (const [name, r] of Object.entries(rows)) {
    const [field, style] = name.split(' ');
    console.log(
      `${field.padEnd(6)} ${style.padEnd(8)}${n(r.kills, 7)} ${n(r.screen, 6, 1)} ${n(r.near, 5, 1)} ${n(r.moving, 5)} ${n(r.hurt, 6)} ${
        `${r.won}/${r.runs}`.padStart(5)
      } ${n(r.wave, 4)} ${n(r.level, 5, 1)} ${clock(r.median).padStart(6)} ${clock(r.p90).padStart(5)} ${n(r.wallTime, 5)} ${
        n(r.wallHurt, 10)
      } ${n(r.late, 5)}  ${field === 'five' ? r.yards.map((y) => n(y, 1)).join(' ') : ''}${r.timeouts ? `  (${r.timeouts} timeouts)` : ''}`,
    );
  }
}

/** The five pass lines of the prototype's plan, for each yard mode measured with the open field beside it. */
function judge(rows, fields, share) {
  const line = (ok, text) => console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${text}`);
  const MOVERS = ['casual', 'skilled'];
  for (const field of fields.filter((f) => f !== 'open')) {
    const movers = MOVERS.map((s) => [s, rows[`${field} ${s}`], rows[`open ${s}`]]).filter(([, y]) => y);
    if (!movers.length) continue;
    console.log(`-- ${field}`);
    for (const [s, y, o] of movers.filter(([, , open]) => open)) {
      const pct = ['kills', 'screen', 'near'].map((k) => Math.round((y[k] * 100) / o[k]));
      line(pct.every((p) => p >= 100), `1 mowing, ${s}: kills ${pct[0]} %, on screen ${pct[1]} %, near ${pct[2]} % of the open field's`);
    }
    // the weaker mover is the bar: a style that stands still must not beat either way of playing
    const kills = Math.min(...movers.map(([, y]) => y.kills));
    const hurt = Math.max(...movers.map(([, y]) => y.hurt));
    for (const s of ['still', 'corner', 'gate'].filter((c) => rows[`${field} ${c}`])) {
      const c = rows[`${field} ${s}`];
      const [k, h] = [Math.round((c.kills * 100) / kills), c.hurt / hurt];
      line(k <= 110 || h >= 2, `2 standing, ${s}: kills ${k} %, hurt x${h.toFixed(1)} of the movers'`);
    }
    for (const [s, y] of movers) {
      line(y.median >= 300 && y.median <= 360 && y.p90 <= 450, `3 length, ${s}: median ${clock(y.median)}, p90 ${clock(y.p90)}`);
    }
    const [, casual, open] = movers.find(([s]) => s === 'casual') ?? [];
    if (casual && open) {
      const [a, b] = [casual, open].map((r) => Math.round((r.won * 100) / r.runs));
      line(Math.abs(a - b) <= 10, `4 difficulty: casual wins ${a} % (open ${b} %)`);
    }
    for (const [s, y] of movers) {
      line(y.wallHurt <= share * 1.5,
        `5 walls, ${s}: ${Math.round(y.wallHurt)} % of the hurt in ${share} % of the yard (${Math.round(y.wallTime)} % of the time)`);
    }
  }
}
