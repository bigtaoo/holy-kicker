import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { constants, setPriority, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openProbe, playJobs } from './yardPool.mjs';

// Whether the coming stage weeklies can be won (docs/live-ops.md "As stages"): bots play each week's own record, the one
// the server lists, with its loadout and its one seed, upright and wide.
//
// node build/stageWeeks.mjs [weeks=20] [from=2026-12-28] [find] [tries=96]
//   A week is fine when the skilled or the human bot wins it on both screens. `find` looks for a seed for each week that
//   is not, among the measurement's own (50000 and on), and prints its line for STAGE_SEEDS in server/src/challengeWire.ts:
//   the first seed both bots win on both screens, else after `tries` seeds the one with the most wins that is fine.
//
// Run it again after a change to the loadouts or to anything the stages play by. Finished runs come from a cache.
const WEEK_MS = 7 * 86_400_000;
const STYLES = ['skilled', 'human'];
const SCREENS = [false, true];
const FIRST_SEED = 50_000;
/** The seeds tried at a time for a loadout. */
const BATCH = 8;

await main();

async function main() {
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
  const args = process.argv.slice(2);
  const o = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => a.split('=')));
  const unknown = [...args.filter((a) => !a.includes('=') && a !== 'find'),
    ...Object.keys(o).filter((k) => !['weeks', 'from', 'tries'].includes(k))];
  if (unknown.length) throw new Error(`unknown argument ${unknown.join(' ')}`);
  const from = Date.parse(o.from ?? '2026-12-28');
  const [count, tries] = [Number(o.weeks ?? 20), Number(o.tries ?? 96)];
  if (Number.isNaN(from) || !(count > 0) || !(tries > 0)) throw new Error('weeks= and tries= take a number, from= a day as 2026-12-28');

  const { weeklyOf, STAGE_SEEDS } = await records();
  const weeks = Array.from({ length: count }, (_, k) => weeklyOf(from + k * WEEK_MS, undefined, true));
  const probe = await openProbe({}, false);
  try {
    const played = await play(weeks.map((c) => ({ c, seed: c.seed })), probe);
    for (const { c, seed, wins } of played) {
      console.log(
        `${c.id} ${inWords(c).padEnd(40)} seed ${String(seed).padEnd(10)} ${c.id in STAGE_SEEDS ? 'listed' : 'own   '} ${told(wins)}  `
          + (fine(wins) ? 'fine' : 'NEEDS A SEED'),
      );
    }
    const bad = played.filter((w) => !fine(w.wins)).map((w) => w.c);
    console.log(`${weeks.length - bad.length} of ${weeks.length} weeks are fine`);
    if (args.includes('find')) await find(bad, new Set([...Object.values(STAGE_SEEDS), ...weeks.map((c) => c.seed)]), tries, probe);
  } finally {
    probe.close();
  }
}

/** The server's own records (server/src/challenge.ts), and the list of seeds. */
async function records() {
  const dir = mkdtempSync(join(tmpdir(), 'hk-weeks-'));
  const file = join(dir, 'records.mjs');
  const server = fileURLToPath(new URL('../server/src', import.meta.url));
  try {
    await build({
      stdin: { contents: "export { weeklyOf } from './challenge'; export { STAGE_SEEDS } from './challengeWire';", resolveDir: server },
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: file,
      logLevel: 'error',
      alias: { '@hk/engine': fileURLToPath(new URL('../engine', import.meta.url)) },
    });
    return await import(pathToFileURL(file).href);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Plays each { c, seed } by both bots on both screens; `wins` in the order of STYLES, then SCREENS. */
async function play(list, probe) {
  const jobs = list.flatMap(({ c, seed }) =>
    STYLES.flatMap((style) =>
      SCREENS.map((wide) => ({ field: 'stage', style, seed, wide,
        setup: { ...c.loadout, stage: c.stage, ...(c.mutator ? { mutator: c.mutator } : {}) } })
      )
    )
  );
  const { done } = await playJobs(jobs, probe);
  const each = STYLES.length * SCREENS.length;
  return list.map((w, i) => ({ ...w, wins: done.slice(i * each, (i + 1) * each).map((d) => d.r.won) }));
}

/** Prints a seed for each of the `weeks`, none of them in `used` and no two the same. */
async function find(weeks, used, tries, probe) {
  const groups = Map.groupBy(weeks, inWords);
  for (const [words, group] of groups) {
    const good = [];
    let tried = 0;
    while (tried < tries && good.filter((g) => g.wins.every(Boolean) && !used.has(g.seed)).length < group.length) {
      const batch = Array.from({ length: Math.min(BATCH, tries - tried) }, (_, k) => ({ c: group[0], seed: FIRST_SEED + tried + k }));
      good.push(...(await play(batch, probe)).filter((w) => fine(w.wins)));
      tried += batch.length;
    }
    const total = (wins) => wins.filter(Boolean).length;
    const best = good.filter((g) => !used.has(g.seed)).sort((a, b) => total(b.wins) - total(a.wins) || a.seed - b.seed);
    console.log(`${words}: ${tried} seeds tried, fine ${good.map((g) => g.seed).join(' ') || 'none'}`);
    for (const [k, c] of group.entries()) {
      if (best[k]) used.add(best[k].seed);
      console.log(best[k] ? `  '${c.id}': ${best[k].seed}, // ${told(best[k].wins)}` : `  ${c.id}: no seed, try more or another loadout`);
    }
  }
}

/** One bot wins on both screens. */
function fine(wins) {
  return STYLES.some((_, i) => SCREENS.every((_w, k) => wins[i * SCREENS.length + k]));
}

function told(wins) {
  return STYLES.map((style, i) => `${style} ${SCREENS.map((_, k) => (wins[i * SCREENS.length + k] ? 'won' : 'lost')).join('/')}`).join(
    ', ',
  );
}

function inWords({ loadout: l }) {
  return `ch${l.chapter} ${l.relic} ${l.monk} ${l.sutras.join('+')}`;
}
