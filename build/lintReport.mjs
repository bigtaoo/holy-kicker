// Report-only lint step of `npm run check` (S4 phase 1, docs/lint.md): runs ESLint (eslint.config.mjs) and
// dprint's check (dprint.json) over engine/, client/src, server/src and build/, and prints per directory
// how many findings each rule has and how many lines the formatter would change. Warnings never fail it;
// it fails on a finding of a rule already in ERRORS (eslint.config.mjs), so a cleaned-up rule stays clean,
// and on a broken config, a file the parser cannot read or a crashed formatter, since the counts would lie.
//   node build/lintReport.mjs [--json <file>]   (--json also writes the counts, for the fix plan)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIRS = ['engine', 'client/src', 'server/src', 'build'];

/** The batch a file belongs to: a client/src subdirectory, or one of the other roots. */
export function areaOf(file) {
  const parts = file.split(/[\\/]/);
  if (parts[0] === 'client') return parts.length > 3 ? parts.slice(0, 3).join('/') : 'client/src';
  if (parts[0] === 'server') return 'server/src';
  return parts[0];
}

/** Short rule names for the table: the plugin prefixes cost width and say little. */
const short = (rule) => rule.replace('@typescript-eslint/', 'ts/').replace('@stylistic/', '');

async function lint() {
  const started = Date.now();
  const eslint = new ESLint({ cwd: ROOT });
  const results = await eslint.lintFiles(DIRS);
  const areas = {};
  const broken = [];
  const errors = [];
  for (const r of results) {
    const file = relative(ROOT, r.filePath).split(sep).join('/');
    const a = (areas[areaOf(file)] ??= { files: 0, rules: {} });
    a.files++;
    for (const m of r.messages) {
      const where = `${file}:${m.line}: ${m.message}`;
      if (m.fatal) {
        broken.push(where);
        continue;
      }
      // ESLint's own messages carry no rule: an `eslint-disable` comment that no longer silences anything
      const rule = m.ruleId ?? 'unused-disable-directive';
      a.rules[rule] = (a.rules[rule] ?? 0) + 1;
      if (m.severity === 2) errors.push(`${where} (${rule})`);
    }
  }
  return { areas, broken, errors, files: results.length, ms: Date.now() - started };
}

/** dprint in its own process, so it runs while ESLint keeps this one busy. */
function dprintCheck() {
  const bin = createRequire(import.meta.url).resolve('dprint/bin.cjs');
  const child = spawn(process.execPath, [bin, 'check', '--json'], { cwd: ROOT });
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
  if (out.status !== 0 && out.status !== 20) return { error: `dprint exited ${out.status}: ${out.stderr}` };
  const areas = {};
  for (const line of out.stdout.split('\n')) {
    if (!line.startsWith('{')) continue;
    const { file, diff } = JSON.parse(line);
    const a = (areas[areaOf(relative(ROOT, file).split(sep).join('/'))] ??= { files: 0, lines: 0 });
    a.files++;
    // after the two header lines (`--- original`, `+++ formatted`) every `-` line is one the format replaces
    for (const d of diff.split('\n').slice(2)) if (d.startsWith('-')) a.lines++;
  }
  return { areas, ms: Date.now() - started };
}

const pad = (v, n) => String(v).padStart(n);

function print(l, f) {
  const names = [...new Set([...Object.keys(l.areas), ...Object.keys(f.areas)])].sort();
  const totals = {};
  console.log(
    `\nlint report (warnings do not fail): ${l.files} files, ESLint ${(l.ms / 1000).toFixed(0)} s, dprint ${
      (f.ms / 1000).toFixed(0)
    } s`,
  );
  console.log(`${'directory'.padEnd(20)} ${pad('files', 5)} ${pad('lint', 6)} ${pad('unfmt', 5)} ${pad('lines', 6)}  top rules`);
  for (const n of names) {
    const a = l.areas[n] ?? { files: 0, rules: {} };
    const fa = f.areas[n] ?? { files: 0, lines: 0 };
    const rules = Object.entries(a.rules).sort((x, y) => y[1] - x[1]);
    for (const [r, c] of rules) totals[r] = (totals[r] ?? 0) + c;
    const sum = rules.reduce((s, [, c]) => s + c, 0);
    const top = rules.slice(0, 4).map(([r, c]) => `${short(r)} ${c}`).join(', ');
    console.log(`${n.padEnd(20)} ${pad(a.files, 5)} ${pad(sum, 6)} ${pad(fa.files, 5)} ${pad(fa.lines, 6)}  ${top}`);
  }
  const all = Object.entries(totals).sort((x, y) => y[1] - x[1]);
  const unfmt = Object.values(f.areas).reduce((s, a) => s + a.files, 0);
  const lines = Object.values(f.areas).reduce((s, a) => s + a.lines, 0);
  console.log(`${'total'.padEnd(20)} ${pad(l.files, 5)} ${pad(all.reduce((s, [, c]) => s + c, 0), 6)} ${pad(unfmt, 5)} ${pad(lines, 6)}`);
  console.log('by rule: ' + (all.map(([r, c]) => `${short(r)} ${c}`).join(', ') || 'none'));
  console.log('(lint: ESLint findings; unfmt: files dprint would reformat; lines: lines it would change)\n');
}

const formatting = format();
const [l, f] = [await lint(), await formatting];
if (f.error) {
  console.error(`lint report: ${f.error}`);
  process.exit(1);
}
print(l, f);
const jsonAt = process.argv.indexOf('--json');
if (jsonAt > 0) {
  const to = process.argv[jsonAt + 1];
  if (!to || to.startsWith('-')) {
    console.error('usage: node build/lintReport.mjs [--json <file>]');
    process.exit(1);
  }
  writeFileSync(to, JSON.stringify({ lint: l.areas, format: f.areas }, null, 2) + '\n');
}
const list = (lines) => `\n  ${lines.slice(0, 20).join('\n  ')}${lines.length > 20 ? `\n  … and ${lines.length - 20} more` : ''}`;
if (l.broken.length) console.error(`lint report: ESLint could not read ${l.broken.length} file(s):${list(l.broken)}`);
if (l.errors.length) console.error(`lint report: ${l.errors.length} finding(s) of rules already in ERRORS:${list(l.errors)}`);
if (l.broken.length || l.errors.length) process.exit(1);
