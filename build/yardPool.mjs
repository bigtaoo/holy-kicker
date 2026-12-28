import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

// Plays the bot runs of `npm run yard` (engine/bot/yardProbe.ts): bundles the probe with the engine, hands
// the jobs to worker threads and keeps every finished run in a cache under the system's temp folder, so
// a run asked for again with the same engine costs nothing.

const CACHE = join(tmpdir(), 'hk-yard-cache');
const CACHE_DAYS = 7;
/** The share of the cores that play; the machine stays usable meanwhile. */
const CORES = 0.6;
/** What a number of the STAGE table, and of the ENDLESS one, starts with on the command line. */
const STAGE_KEY = 'stage.';
const ENDLESS_KEY = 'endless.';

if (!isMainThread && workerData?.yardProbe) {
  const { playYard } = await import(workerData.yardProbe);
  parentPort.on('message', ({ i, job: j }) => parentPort.postMessage({ i, r: playYard(j.field, j.style, j.seed, j.wide, j.setup) }));
}

/** The YARD table's source with the command line's numbers in it. */
function tuned(source, edits, wide) {
  let out = source;
  const swap = (re, to, key) => {
    if (!re.test(out)) throw new Error(`no number ${key} in the YARD table`);
    out = out.replace(re, to);
  };
  for (const [key, value] of Object.entries(edits).filter(([k]) => !k.startsWith(STAGE_KEY) && !k.startsWith(ENDLESS_KEY))) {
    if (key === 'size') {
      const [w, h = w] = value.split('x').map(Number);
      const name = wide ? 'halfWide' : 'half';
      swap(new RegExp(`\\b${name}: \\{[^}]*\\}`), `${name}: { w: toFp(${w / 2}), h: toFp(${h / 2}) }`, key);
    } else swap(new RegExp(`\\b${key}: ((?:toFp|ticks)\\()?[\\d.]+`), `${key}: $1${Number(value)}`, key);
  }
  return out;
}

/**
 * The source of the STAGE table (or, with its own `start`, the ENDLESS one) with the command line's numbers in it:
 * `stage.reach=30` for every stage, `stage.hurt=100,110,...` one each, `stage.hall.gems=20` in a group.
 */
function tunedStage(source, edits, start = STAGE_KEY) {
  let out = source;
  const table = start.slice(0, -1).toUpperCase();
  const rows = start === STAGE_KEY ? ROW : [];
  for (const [key, value] of Object.entries(edits).filter(([k]) => k.startsWith(start) && !rows.includes(k.slice(start.length)))) {
    // `stage.hall.gems` is the first `gems` from the group `hall` on
    const path = key.slice(start.length).split('.');
    const name = path.pop();
    const from = path.length ? out.search(new RegExp(`\\b${path[0]}: \\{`)) : 0;
    if (from < 0) throw new Error(`no group ${path[0]} in the ${table} table`);
    const head = out.slice(0, from);
    let tail = out.slice(from);
    const list = new RegExp(`\\b${name}: \\[([\\d, ]+)\\]`);
    const one = new RegExp(`\\b${name}: ((?:ticks\\()?)[\\d.]+`);
    const given = value.split(',').map(Number);
    if (list.test(tail)) {
      tail = tail.replace(list, (_, now) => {
        const all = now.split(',');
        return `${name}: [${all.map((_n, i) => given[i] ?? given[given.length - 1]).join(', ')}]`;
      });
    } else if (one.test(tail)) tail = tail.replace(one, `${name}: $1${given[0]}`);
    else throw new Error(`no number ${name} in the ${table} table`);
    out = head + tail;
  }
  return out;
}

/** The numbers of a stage's own row (engine/stageRows.ts): a job brings them itself, so that one bundle plays many. */
const ROW = ['hurt', 'hpShare', 'hallHp'];

/** What the command line says of the rows: `stage.hurt=100,110,...` one a stage, or one for all; null without. */
function rowsOf(edits) {
  const own = ROW.filter((k) => STAGE_KEY + k in edits);
  if (!own.length) return null;
  const lists = own.map((k) => [k, edits[STAGE_KEY + k].split(',').map(Number)]);
  return (stage) => Object.fromEntries(lists.map(([k, all]) => [k, all[stage - 1] ?? all.at(-1)]));
}

/** stage.ts able to play a job's own row (yardProbe.ts ProbeSetup.row); without one a run is the engine's own. */
function rowed(source) {
  return ROW.reduce((out, k) => {
    const call = `ofRow(c, STAGE_ROWS.${k})`;
    if (out.split(call).length !== 2) throw new Error(`stage.ts no longer reads ${k} in one place: see rowed() in build/yardPool.mjs`);
    return out.replace(call, `((c as { probeRow?: { ${k}?: number } }).probeRow?.${k} ?? ${call})`);
  }, source);
}

/**
 * waveStep.ts able to play the probe's `dense` field: the horde, and the kills a wave waits for, times
 * RunConfig.probeHorde percent. Only this bundle knows that number; without it a run is the engine's own.
 */
function dense(source) {
  const call = 'curseHorde(s, ';
  if (source.split(call).length !== 3)
    throw new Error('waveStep.ts no longer sizes the horde in two places: see dense() in build/yardPool.mjs');
  return `${source.replaceAll(call, 'probeHorde(s, ')}
function probeHorde(s: SimState, n: number): number {
  return Math.trunc((curseHorde(s, n) * ((s.config as { probeHorde?: number }).probeHorde ?? 100)) / 100);
}
`;
}

/** Bundles the probe, with `edits` in the YARD and STAGE tables; `close` removes it. */
export async function openProbe(edits, wide) {
  const dir = mkdtempSync(join(tmpdir(), 'hk-yard-'));
  const file = join(dir, 'probe.mjs');
  const close = () => rmSync(dir, { recursive: true, force: true });
  const swap = (b, filter, change) => b.onLoad({ filter }, ({ path }) => ({ contents: change(readFileSync(path, 'utf8')), loader: 'ts' }));
  try {
    await build({
      entryPoints: ['engine/bot/yardProbe.ts'],
      outfile: file,
      bundle: true,
      platform: 'node',
      format: 'esm',
      logLevel: 'error',
      plugins: [{
        name: 'yard-probe',
        setup: (b) => {
          swap(b, /engine[\\/]yard\.ts$/, (source) => tuned(source, edits, wide));
          swap(b, /engine[\\/]stage\.ts$/, (source) => rowed(tunedStage(source, edits)));
          swap(b, /engine[\\/]endless\.ts$/, (source) => tunedStage(source, edits, ENDLESS_KEY));
          swap(b, /engine[\\/]systems[\\/]waveStep\.ts$/, dense);
        },
      }],
    });
    const hash = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
    return { url: pathToFileURL(file).href, hash, rows: rowsOf(edits), close };
  } catch (e) {
    close();
    throw e;
  }
}

/** The finished runs of this engine, by their job. */
function openCache(hash) {
  mkdirSync(CACHE, { recursive: true });
  const file = join(CACHE, `${hash}.jsonl`);
  for (const name of readdirSync(CACHE).filter((f) => /^[0-9a-f]{16}\.jsonl$/.test(f))) {
    if (Date.now() - statSync(join(CACHE, name)).mtimeMs > CACHE_DAYS * 86400e3) rmSync(join(CACHE, name), { force: true });
  }
  const runs = new Map();
  for (const line of existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []) {
    // a line cut short by a stopped run is played again
    try {
      const { key, r } = JSON.parse(line);
      runs.set(key, r);
    } catch { /* not a whole line */ }
  }
  return { runs, add: (key, r) => appendFileSync(file, `${JSON.stringify({ key, r })}\n`) };
}

/** Plays `jobs` ({ field, style, seed, wide, setup }), each once: every job with its run `r`, and how many were played now. */
export async function playJobs(jobs, probe) {
  const cache = openCache(probe.hash);
  const own = (job) => (probe.rows && job.field === 'stage' ? { ...job, setup: { ...job.setup, row: probe.rows(job.setup.stage) } } : job);
  const keyOf = (job) => JSON.stringify([job.field, job.style, job.seed, job.wide, job.setup ?? null]);
  const keyed = jobs.map(own).map((job) => ({ ...job, key: keyOf(job) }));
  const missing = [...new Map(keyed.filter((j) => !cache.runs.has(j.key)).map((j) => [j.key, j])).values()];
  await onWorkers(missing, probe.url, (job, r) => {
    cache.runs.set(job.key, r);
    cache.add(job.key, r);
  });
  return { done: keyed.map((j) => ({ ...j, r: cache.runs.get(j.key) })), played: missing.length };
}

/** Plays the jobs on worker threads, each taking the next one as it is done. */
function onWorkers(jobs, url, done) {
  if (!jobs.length) return Promise.resolve();
  const count = Math.min(jobs.length, Math.max(1, Math.floor(availableParallelism() * CORES)));
  let next = 0;
  let left = jobs.length;
  return new Promise((resolve, reject) => {
    let stopping = false;
    const workers = Array.from({ length: count }, () => new Worker(new URL(import.meta.url), { workerData: { yardProbe: url } }));
    const stop = () => {
      stopping = true;
      return Promise.all(workers.map((w) => w.terminate()));
    };
    for (const w of workers) {
      const feed = () => {
        if (next < jobs.length) w.postMessage({ i: next, job: jobs[next++] });
      };
      w.on('error', (e) => void stop().then(() => reject(e)));
      // one that ends by itself takes its run with it: without this the others finish and the tool waits for ever
      w.on('exit', (code) => {
        if (!stopping) void stop().then(() => reject(new Error(`a worker ended with code ${code}, ${left} runs were still to come`)));
      });
      w.on('message', ({ i, r }) => {
        done(jobs[i], r);
        if (--left === 0) void stop().then(resolve);
        else feed();
      });
      feed();
    }
  });
}
