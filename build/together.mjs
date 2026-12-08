// Runs npm scripts at the same time, for `npm run check`: the first streams its output as usual, the others
// print theirs once they end, so the log reads in order. Fails when any of them fails; when the first one
// fails, the others are stopped at once instead of being waited for.
//   node build/together.mjs <script> <script>...
import { spawn, spawnSync } from 'node:child_process';

const win = process.platform === 'win32';
const npm = win ? 'npm.cmd' : 'npm';

function run(script, live) {
  // detached on POSIX: the child leads a process group, so stop() reaches npm's own children too
  const args = ['run', ...(live ? [] : ['--silent']), script];
  const options = { stdio: live ? 'inherit' : ['ignore', 'pipe', 'pipe'], detached: !win && !live };
  // npm.cmd needs a shell on Windows, which takes one command line (script names hold no spaces or quotes)
  const child = win ? spawn([npm, ...args].join(' '), { ...options, shell: true }) : spawn(npm, args, options);
  const out = [];
  if (!live) {
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => out.push(d));
  }
  const done = new Promise((resolve) => {
    child.on('error', (e) => resolve({ script, code: 1, out: [Buffer.from(String(e))] }));
    child.on('close', (code) => resolve({ script, code: code ?? 1, out }));
  });
  return { child, done };
}

/** Ends a script and everything it started. */
function stop({ child }) {
  if (child.exitCode !== null || child.pid === undefined) return;
  try {
    if (win) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(-child.pid, 'SIGTERM');
  } catch {
    // already gone
  }
}

const [first, ...rest] = process.argv.slice(2);
if (!first) {
  console.error('usage: node build/together.mjs <script> <script>...');
  process.exit(1);
}
const others = rest.map((s) => run(s, false));
const lead = await run(first, true).done;
if (lead.code !== 0) {
  others.forEach(stop);
  console.error(`${first} failed (exit ${lead.code}); stopped ${rest.join(', ') || 'nothing else'}`);
  process.exit(1);
}
const results = [lead];
for (const o of others) {
  const done = await o.done;
  process.stdout.write(Buffer.concat(done.out));
  results.push(done);
}
const failed = results.filter((r) => r.code !== 0);
for (const r of failed) console.error(`${r.script} failed (exit ${r.code})`);
process.exit(failed.length ? 1 : 0);
