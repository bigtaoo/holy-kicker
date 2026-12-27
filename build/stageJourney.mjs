import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, constants, setPriority, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { buildDefine } from './buildId.mjs';
import { median } from './yardStats.mjs';

// Journeys through the hundred stages (client/src/meta/stageJourney.ts), one a seed, each on a worker thread:
// `npm run journey -- stages` (build/journey.mjs), docs/yard.md "The journey". Its options:
//   [style] [seeds=6] [from=1] [days=90] [runs=4] [stars=2] [noads] [nolobby] [log]
//   model=60,50,45,42,39[/50,...]: no bots, but these win rates (a chapter's five stages; more rows for later chapters,
//     the last one for the rest), `grit=3` more for each loss and `clean=55` percent of the clears without falling
//     under half the health: seconds instead of hours, to see what win rates or an economy come to.
//   gear: writes what the hero brings to each stage's first try into build/yardGear.json, where `npm run yard` has it from.

const GEAR = new URL('./yardGear.json', import.meta.url);
const WORDS = ['stages', 'ads', 'noads', 'nolobby', 'gear', 'log'];
const STAGES = 5;

/** The share of the cores that play; the machine stays usable meanwhile. */
const CORES = 0.6;

if (!isMainThread && workerData?.stageJourney) {
  const j = await import(workerData.stageJourney);
  const { plan, style, model } = workerData;
  const play = model ? j.modelPlays(model, plan.seed) : j.botPlays(style);
  parentPort.postMessage({ done: j.stageJourney(plan, play, (line) => parentPort.postMessage({ line })) });
}

/** Plays a journey for each of `seeds`; `log` hears each day of each. */
export async function playJourneys(plan, seeds, { style, model }, log = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), 'hk-stages-'));
  const file = join(dir, 'journey.mjs');
  try {
    await build({ entryPoints: ['client/src/meta/stageJourney.ts'], bundle: true, platform: 'node', format: 'esm', outfile: file,
      logLevel: 'error', alias: { '@hk/engine': fileURLToPath(new URL('../engine', import.meta.url)) }, define: buildDefine() });
    const all = [];
    const left = [...seeds.entries()];
    const one = async () => {
      for (let next = left.shift(); next; next = left.shift()) {
        const [i, seed] = next;
        all[i] = await new Promise((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), {
            workerData: { stageJourney: pathToFileURL(file).href, plan: { ...plan, seed }, style, model },
          });
          w.on('message', (m) => (m.done ? resolve(m.done) : log(seed, m.line)));
          w.on('error', reject);
          w.on('exit', (code) => reject(new Error(`seed ${seed}'s worker ended with code ${code}`)));
        });
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.floor(availableParallelism() * CORES)) }, one));
    return all;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** `npm run journey -- stages`: plays the journeys the command line asks for and prints the days they come to. */
export async function stagesJourney(args) {
  // the machine stays usable meanwhile
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
  const text = (key) => args.find((a) => a.startsWith(`${key}=`))?.slice(key.length + 1);
  const num = (key, fallback) => Number(text(key) ?? fallback);
  const plan = { runsPerSession: num('runs', 4), stars: num('stars', 2), days: num('days', 90), lobby: !args.includes('nolobby'),
    ads: !args.includes('noads') };
  const style = args.find((a) => !a.includes('=') && !WORDS.includes(a)) ?? 'casual';
  const seeds = Array.from({ length: num('seeds', 6) }, (_, i) => num('from', 1) + i);
  const rows = text('model')?.split('/').map((r) => r.split(',').map(Number));
  const model = rows &&
    { win: Array.from({ length: 20 }, (_, c) => rows[Math.min(c, rows.length - 1)]), grit: num('grit', 3), clean: num('clean', 55) };
  console.log(JSON.stringify({ ...plan, seeds, ...(model ? { model: text('model') } : { style }) }));
  const all = await playJourneys(plan, seeds, { style, model },
    args.includes('log') ? (seed, line) => console.log(`seed ${seed} ${line}`) : undefined);
  print(all);
  if (args.includes('gear')) writeGear(all);
}

function print(all) {
  const clear = (j, c, k) => j.clears.find((x) => x.chapter === c && x.stage === k);
  console.log('chapter | cleared on day | tries at its stages, on average | minutes played');
  for (let c = 1; c <= 20; c++) {
    const done = all.filter((j) => clear(j, c, STAGES));
    if (!done.length) break;
    const tries = Array.from({ length: STAGES },
      (_, k) => (done.reduce((sum, j) => sum + clear(j, c, k + 1).tries, 0) / done.length).toFixed(1).padStart(4));
    console.log(
      `ch${String(c).padStart(2)} | ${done.map((j) => String(clear(j, c, STAGES).day).padStart(3)).join(' ')} | ${tries.join(' ')} | ${
        Math.round(median(done.map((j) => clear(j, c, STAGES).minutes)))
      }`,
    );
  }
  const last = all.map((j) => j.days.at(-1));
  const ends = all.map((j) => clear(j, 20, STAGES)?.day ?? Infinity);
  console.log(
    `chapter 20: day ${median(ends)} (${ends.join(' ')}); ${Math.round(median(last.map((d) => d.minutes / d.day)))} minutes a day, ${
      median(last.map((d) => d.runs))
    } runs, ${median(last.map((d) => d.stars))} stars, trained ${median(last.map((d) => d.trained))}, gear full in ${
      all.filter((j) => j.days.at(-1).gearFull).length
    } of ${all.length}`,
  );
}

/** The middle hero of the journeys at each stage's first try, into build/yardGear.json. */
function writeGear(all) {
  const stages = {};
  for (let c = 1; c <= 20; c++)
    for (let k = 1; k <= STAGES; k++) {
      const own = all.flatMap((j) => j.clears.filter((x) => x.chapter === c && x.stage === k));
      if (own.length * 2 < all.length)
        throw new Error(`stage ${c}-${k} was cleared in ${own.length} of ${all.length} journeys: more days, or easier stages`);
      const stats = [...new Set(own.flatMap((x) => Object.keys(x.bonus)))].sort();
      const bonus = Object.fromEntries(stats.map((q) => [q, Math.round(median(own.map((x) => x.bonus[q] ?? 0)))]).filter(([, v]) => v > 0));
      const names = [...new Set(own.flatMap((x) => x.sutras))];
      stages[`${c}-${k}`] = { bonus, sutras: names.filter((u) => own.filter((x) => x.sutras.includes(u)).length * 2 > own.length) };
    }
  const { about } = JSON.parse(readFileSync(GEAR, 'utf8'));
  const lines = Object.entries(stages).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  writeFileSync(GEAR, `{\n  "about": ${JSON.stringify(about)},\n  "stages": {\n${lines}\n  }\n}\n`);
  console.log('build/yardGear.json written');
}
