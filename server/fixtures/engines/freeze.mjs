// Freezes the old engines the server bundle carries (server/build.mjs OLD_ENGINE_COUNT) into
// test fixtures, so oldEngines.test.ts re-simulates real recorded runs on real old engines:
//   e<v>.mjs        engine <v> as git has it (build/engines.mjs), bundled into one module
//   e<v>.runs.json  runs the balance bot played on that engine, each as a client sends it
// A frozen version is never written again (its runs must keep their hashes); --force does.
// Usage: node server/fixtures/engines/freeze.mjs [--force]   (after an ENGINE_VERSION bump)
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { currentVersion, engineDir, versionCommits } from '../../../build/engines.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const force = process.argv.includes('--force');

/** The versions the bundle carries: the OLD_ENGINE_COUNT before the current one. */
export function oldVersions() {
  const count = Number(/const OLD_ENGINE_COUNT = (\d+)/.exec(readFileSync(join(HERE, '../../build.mjs'), 'utf8'))[1]);
  const now = currentVersion();
  return Array.from({ length: count }, (_, i) => now - 1 - i).filter((v) => v > 0);
}

/**
 * The runs recorded on each engine: chapter runs with a revive and some gear (2 to 4 changed in 55 to 57),
 * an arena run, and one with a technique, a relic form and inscriptions (58).
 */
const chapter = (chapter, seed) => ({ seed, waves: 50, revives: 1, firstRun: false, mutator: null, chapter, bonus: { attack: 20, maxHp: 30, area: 10 } });
const RUNS = [
  { name: 'chapter1', ticks: 2400, config: chapter(1, 99) },
  { name: 'chapter2', ticks: 3600, config: chapter(2, 37) },
  { name: 'chapter3', ticks: 3600, config: chapter(3, 41) },
  { name: 'chapter4', ticks: 3600, config: chapter(4, 43) },
  { name: 'mastery', ticks: 2400, config: { ...chapter(1, 61), technique: 'talisman', form: 1, inscriptions: ['cymbal', 'incense', 'bolt'] } },
  { name: 'arena', ticks: 1800, config: { seed: 77, waves: 999, revives: 0, firstRun: false, mutator: null, chapter: 1, arena: true } },
];

async function freeze(v, work) {
  const dir = engineDir(v);
  if (!dir) throw new Error(`engine ${v} is not in git: fetch the whole history`);
  const commit = execFileSync('git', ['rev-parse', versionCommits().get(v) ?? 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const engine = (path) => ({ name: 'engine', setup: (b) => b.onResolve({ filter: /^@hk\/engine(\/.*)?$/ }, (a) => ({ path: join(dir, a.path === '@hk/engine' ? 'index.ts' : `${a.path.slice('@hk/engine/'.length)}.ts`) })) });
  const common = { bundle: true, platform: 'neutral', format: 'esm', target: 'es2022', logLevel: 'error', plugins: [engine()] };
  await build({
    ...common, entryPoints: [join(dir, 'index.ts')], outfile: join(HERE, `e${v}.mjs`), minify: true, legalComments: 'none',
    banner: { js: `// ENGINE_VERSION ${v}, frozen from git ${commit} by freeze.mjs. Generated: do not edit.` },
  });
  // the recorder: the frozen engine and the bot of the same commit
  const rec = join(work, `rec${v}.mjs`);
  await build({
    ...common, outfile: rec,
    stdin: { contents: "export { DEFAULT_RUN, ENGINE_VERSION, Engine, takeReplay } from '@hk/engine';\nexport { Bot } from '@hk/engine/bot/bot';", resolveDir: dir, loader: 'ts' },
  });
  const m = await import(pathToFileURL(rec).href);
  if (m.ENGINE_VERSION !== v) throw new Error(`engine ${v} says ${m.ENGINE_VERSION}`);
  const runs = RUNS.map(({ name, ticks, config: over }) => {
    const config = { ...m.DEFAULT_RUN, ...over };
    const e = new m.Engine(config);
    const s = e.state;
    const bot = new m.Bot(0, 'casual', config.seed);
    while (s.outcome === 'playing' && s.tick < ticks) {
      e.submit(bot.command(s));
      e.advance();
    }
    const replay = JSON.parse(JSON.stringify(m.takeReplay(e, e.input.history)));
    const p = s.players[0];
    const run = {
      install: 'frozen000001', host: 'web', build: `0.0.1+e${v}`, chapter: config.chapter, hard: config.hard, won: s.outcome === 'won', wave: Math.max(1, s.wave),
      tenths: Math.round((s.tick * 10) / 30), level: p.level, kills: 0, monk: p.monk, relic: p.relicId, ...(config.arena ? { arena: true } : {}),
    };
    return { name, run, replay };
  });
  writeFileSync(join(HERE, `e${v}.runs.json`), `${JSON.stringify(runs, null, 1)}\n`);
  console.log(`engine ${v} (${commit.slice(0, 7)}): frozen, ${runs.map((r) => `${r.name} wave ${r.run.wave} tick ${r.replay.tick}`).join(', ')}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const work = mkdtempSync(join(tmpdir(), 'hk-freeze-'));
  try {
    for (const v of oldVersions()) {
      if (!force && existsSync(join(HERE, `e${v}.mjs`)) && existsSync(join(HERE, `e${v}.runs.json`))) console.log(`engine ${v}: frozen already`);
      else await freeze(v, work);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
