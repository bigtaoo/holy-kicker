// The engine's determinism on JavaScriptCore (Safari, the iOS app's WKWebView): the same scripted
// runs as engine/Engine.test.ts's golden hashes (every chapter, hard mode, the other monks, the
// challenge mutators) are played in Node, their commands recorded, then replayed in Playwright's
// WebKit; the state hash every 30 ticks must be the same, bit for bit, on both. Node runs V8, as
// Chrome and the server's replay check do, so a difference here is a rule that would split a
// Safari player's run from its replay (a float, a sort, an engine-dependent built-in).
//
// One bundle of the engine (esbuild, in memory) runs on both sides. The commands come from Node:
// the scripted stick turns with Math.cos/sin, which the engine itself never calls (engine/README.md)
// and which may round differently on another JS engine, so only the engine is put to the test.
//
//   node build/goldenWebkit.mjs                 WebKit (`npx playwright-core install webkit` first)
//   GOLDEN_BROWSER=chromium node build/goldenWebkit.mjs   the same against Playwright's Chromium
//
// Not in `npm run check` (it needs a browser download): CI's `webkit` job runs it.
import { build } from 'esbuild';
import { chromium, webkit } from 'playwright-core';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// The runs of Engine.test.ts's golden test, at its lengths; kept in step by hand (a run added
// there belongs here too, a changed one only changes what both sides play).
const RUNS = `
import { DEFAULT_RUN } from './engine/config';
import { Engine, ENGINE_VERSION } from './engine/Engine';
import { hashState } from './engine/hash';
import { ReplayInputSource, quantizeMove } from './engine/input';
import { stageConfig } from './engine/stage';

const BUSY = { ...DEFAULT_RUN, seed: 1234, mobs: 120, threats: true, spells: ['nova', 'meteor', 'field', 'chain'], spellRate: 2, drops: 50 };
const CHAPTER = { ...DEFAULT_RUN, seed: 77, waves: 50, threats: true };
const MARSH = { ...DEFAULT_RUN, seed: 78, waves: 50, chapter: 2 };
const SNOW = { ...MARSH, chapter: 3 };
const PEAK = { ...MARSH, chapter: 5 };
const RUNS = [
  ['busy', BUSY, 900], ['chapter', CHAPTER, 1800], ['marsh', MARSH, 4800], ['snow', SNOW, 4800],
  ['ghost', { ...MARSH, chapter: 4 }, 4800], ['peak', PEAK, 4800], ['act2', { ...MARSH, chapter: 7 }, 4800],
  ['act3', { ...MARSH, chapter: 12 }, 4800], ['hard', { ...PEAK, hard: true }, 4800],
  ['fat', { ...SNOW, monk: 'fat' }, 4800], ['novice', { ...SNOW, monk: 'novice' }, 4800],
  ...['elites', 'swift', 'glass'].map((mutator) => [mutator, { ...MARSH, mutator }, 4800]),
  ['stage', { ...MARSH, ...stageConfig(8, 3), revives: 9 }, 4800],
  ...[6, 7, 9].map((c) => ['set' + c, { ...MARSH, ...stageConfig(c, 3), revives: 9, bonus: { maxHp: 1_000_000 } }, 4800]),
  // a stick that runs longer at a time, for the late mobs
  ['late-yards', { ...MARSH, ...stageConfig(16, 3), revives: 9, bonus: { maxHp: 1_000_000 } }, 4800, 90],
];

function stick(tick, owner, pace = 45) {
  const phase = Math.floor(tick / pace) % 4;
  const a = tick * 0.05;
  const [x, y] = phase === 0 ? [Math.cos(a), Math.sin(a)] : phase === 1 ? [0, 0] : phase === 2 ? [1, 0.2] : [-0.5, -0.8];
  return { owner, tick, ...quantizeMove(x, y), pick: tick % 3 };
}

/** Plays a run live (Node's side): its commands and a hash every 30 ticks. */
export function live(i) {
  const [, config, ticks, pace] = RUNS[i];
  const engine = new Engine(config);
  const hashes = [];
  for (let t = 1; t <= ticks; t++) {
    for (let o = 0; o < config.players; o++) engine.submit(stick(t, o, pace));
    engine.advance();
    if (t % 30 === 0) hashes.push(hashState(engine.state));
  }
  return { commands: engine.input.history, hashes };
}

/** Replays a run's recorded commands: a hash every 30 ticks. */
export function replay(i, commands) {
  const [, config, ticks] = RUNS[i];
  const engine = new Engine(config, new ReplayInputSource(commands));
  const hashes = [];
  for (let t = 1; t <= ticks; t++) {
    engine.advance();
    if (t % 30 === 0) hashes.push(hashState(engine.state));
  }
  return hashes;
}

export const names = RUNS.map((r) => r[0]);
export const version = ENGINE_VERSION;
`;

async function bundle() {
  const out = await build({
    stdin: { contents: RUNS, resolveDir: ROOT, sourcefile: 'goldenRuns.ts', loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'HK',
    target: 'es2020',
    platform: 'browser',
    logLevel: 'silent',
  });
  return out.outputFiles[0].text;
}

/** The first tick two hash lists part at, or -1. */
const parting = (a, b) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return (i + 1) * 30;
  return -1;
};

async function main() {
  const t0 = Date.now();
  const code = await bundle();
  const node = runInNewContext(`${code};HK`, {});
  const name = process.env.GOLDEN_BROWSER === 'chromium' ? 'chromium' : 'webkit';
  const browser = await (name === 'chromium' ? chromium : webkit).launch({ headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setContent('<!doctype html><title>golden</title>');
  await page.addScriptTag({ content: code });
  const agent = await page.evaluate(() => navigator.userAgent);
  let failed = 0;
  for (let i = 0; i < node.names.length; i++) {
    const s = Date.now();
    const { commands, hashes } = node.live(i);
    const theirs = await page.evaluate(([i, commands]) => globalThis.HK.replay(i, commands), [i, commands]);
    const at = parting(hashes, theirs);
    if (at >= 0) failed++;
    const last = hashes.at(-1);
    console.log(
      `${at < 0 ? 'ok  ' : 'FAIL'} ${node.names[i].padEnd(8)} ${String(hashes.length * 30).padStart(5)} ticks  ${last}  ${
        ((Date.now() - s) / 1000).toFixed(1)
      } s${at < 0 ? '' : `  parts at tick ${at}: ${theirs[at / 30 - 1]} != ${hashes[at / 30 - 1]}`}`,
    );
  }
  await browser.close();
  for (const e of errors) console.log(`page error: ${e}`);
  console.log(
    `golden (${name}, ${agent.match(/(Version|Chrome)\/[\d.]+/)?.[0] ?? agent}): ${
      node.names.length - failed
    }/${node.names.length} runs replay to Node's hashes, engine ${node.version}, ${((Date.now() - t0) / 1000).toFixed(1)} s`,
  );
  process.exit(failed || errors.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
