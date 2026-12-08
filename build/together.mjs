// Runs npm scripts at the same time, for `npm run check`: the first streams its output as usual, the others
// print theirs once they end, so the log reads in order. Fails when any of them fails.
//   node build/together.mjs <script> <script>...
import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(script, live) {
  const child = spawn(npm, ['run', ...(live ? [] : ['--silent']), script], { stdio: live ? 'inherit' : ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32' });
  const out = [];
  if (!live) {
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => out.push(d));
  }
  return new Promise((resolve) => {
    child.on('error', (e) => resolve({ script, code: 1, out: [Buffer.from(String(e))] }));
    child.on('close', (code) => resolve({ script, code: code ?? 1, out }));
  });
}

const [first, ...rest] = process.argv.slice(2);
const others = rest.map((s) => run(s, false));
const results = [await run(first, true)];
for (const r of others) {
  const done = await r;
  process.stdout.write(Buffer.concat(done.out));
  results.push(done);
}
const failed = results.filter((r) => r.code !== 0);
for (const r of failed) console.error(`${r.script} failed (exit ${r.code})`);
process.exit(failed.length ? 1 : 0);
