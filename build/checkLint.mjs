// The lint step of `npm run check` (docs/lint.md): ESLint (eslint.config.mjs, every rule an error) and dprint's
// check (dprint.json) over engine/, client/src, server/src and build/, side by side. Fails on any ESLint finding,
// any file dprint would reformat, a file the parser cannot read, a crashed formatter or far fewer files than
// expected; prints one line when clean.
//   node build/checkLint.mjs
// To fix: `npx eslint --fix <files>` for what ESLint can fix, the rest by hand; `npx dprint fmt <files>` for the formatting.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { createRequire } from 'node:module';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIRS = ['engine', 'client/src', 'server/src', 'build'];
const SHOWN = 30;
/** Fewer linted files than this means a root or an ignore went wrong, not that the code shrank (1,178 on 2026-12-09). */
const MIN_FILES = 1000;

const rel = (file) => relative(ROOT, file).split(sep).join('/');

/**
 * ESLint's worker threads, each building its own TypeScript program: half the cores, at most 4 (on 22 cores,
 * 4 threads took 54 s against 239 s on one; more were no faster). GitHub's 4-core runners get 2.
 */
function workers(cores = availableParallelism()) {
  return Math.max(1, Math.min(4, Math.floor(cores / 2)));
}

async function lint() {
  const started = Date.now();
  const n = workers();
  const eslint = new ESLint({ cwd: ROOT, ...(n > 1 ? { concurrency: n } : {}) });
  const results = await eslint.lintFiles(DIRS);
  const findings = [];
  for (const r of results) {
    for (const m of r.messages) {
      // ESLint's own messages carry no rule: an `eslint-disable` comment that no longer silences anything
      const rule = m.fatal ? 'parse error' : (m.ruleId ?? 'unused-disable-directive');
      findings.push(`${rel(r.filePath)}:${m.line}: ${m.message} (${rule})`);
    }
  }
  return { findings, files: results.length, workers: n, ms: Date.now() - started };
}

/** dprint in its own process, so it runs while ESLint keeps this one busy. */
function dprintCheck() {
  const bin = createRequire(import.meta.url).resolve('dprint/bin.cjs');
  const child = spawn(process.execPath, [bin, 'check', '--list-different'], { cwd: ROOT });
  const out = [];
  const err = [];
  child.stdout.on('data', (d) => out.push(d));
  child.stderr.on('data', (d) => err.push(d));
  return new Promise((resolve) => {
    child.on('error', (e) => resolve({ status: -1, stdout: '', stderr: String(e) }));
    child.on('close', (status) => resolve({ status, stdout: Buffer.concat(out).toString(), stderr: Buffer.concat(err).toString() }));
  });
}

async function format() {
  const started = Date.now();
  const out = await dprintCheck();
  // 0: all formatted; 20: some files are not (dprint's exit codes); anything else is a failure
  if (out.status !== 0 && out.status !== 20) return { error: `dprint exited ${out.status}: ${out.stderr}`, files: [], ms: 0 };
  const files = out.stdout.split(/\r?\n/).filter(Boolean).map(rel);
  return { files, ms: Date.now() - started };
}

const list = (lines) => `\n  ${lines.slice(0, SHOWN).join('\n  ')}${lines.length > SHOWN ? `\n  … and ${lines.length - SHOWN} more` : ''}`;

const formatting = format();
const [l, f] = [await lint(), await formatting];
const took = `ESLint ${(l.ms / 1000).toFixed(0)} s on ${l.workers} thread(s), dprint ${(f.ms / 1000).toFixed(0)} s`;
if (f.error) console.error(`check:lint: ${f.error}`);
if (l.findings.length) console.error(`check:lint: ${l.findings.length} ESLint finding(s):${list(l.findings)}`);
if (f.files.length) console.error(`check:lint: ${f.files.length} file(s) not formatted (npx dprint fmt <files>):${list(f.files)}`);
const few = l.files < MIN_FILES;
if (few) console.error(`check:lint: ESLint linted only ${l.files} files (expected at least ${MIN_FILES}): check the roots and ignores`);
if (few || f.error || l.findings.length || f.files.length) {
  console.error(`(${l.files} files; ${took})`);
  process.exit(1);
}
console.log(`lint ok: ${l.files} files, no ESLint finding, all formatted (${took})`);
