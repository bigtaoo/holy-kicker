// The dead-code step of `npm run check` (docs/lint.md "Dead code"): knip (knip.jsonc) over the root's build and
// tools scripts, client/ and server/: a file nothing reaches, an export or exported type nothing imports, a
// dependency nothing uses or an import of one that package.json does not list. Fails on any finding; prints one
// line when clean. The engine is left out (its own session keeps it; engine/README.md).
//   node build/checkDeadCode.mjs
// To fix: delete what is dead, or drop the `export` of what only its own file uses. Something used where knip
// cannot see it (a page's import, a script's string) goes into knip.jsonc's ignores with a comment why.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

let bin;
try {
  // its exports map hides the bin: from the package's main (dist/index.js) up to bin/knip.js
  bin = join(dirname(createRequire(import.meta.url).resolve('knip')), '..', 'bin', 'knip.js');
} catch {
  // a checkout whose node_modules predate knip: CI installs it, so it never skips there
  if (process.env.CI) throw new Error('knip is not installed: npm ci');
  console.log('deadcode: skipped, knip is not installed here (npm install)');
  process.exit(0);
}

const started = Date.now();
const r = spawnSync(process.execPath, [bin, '--no-progress', '--reporter', 'compact'], { cwd: ROOT, encoding: 'utf8' });
const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
if (r.status !== 0) {
  console.error(out || `knip exited with ${String(r.status)}`);
  console.error('deadcode: knip found the above (docs/lint.md "Dead code")');
  process.exit(1);
}
console.log(`deadcode ok: no unused file, export or dependency (knip ${Math.round((Date.now() - started) / 1000)} s)`);
