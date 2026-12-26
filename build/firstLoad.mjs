// What a first visit downloads before the lobby can draw: the scripts the built index.html names
// (the entry and every <link rel="modulepreload">) and the chunks they import statically, each
// gzipped as a server sends it. Chunks reached only by dynamic import (the run's code, the
// languages, the WebGPU renderer) are left out: they come later, or never.
//   node build/firstLoad.mjs [dist ...]     default: client/dist
// Prints each file and the total; `--json` prints { files: [{ file, bytes, gzip }], bytes, gzip }.
//   node build/firstLoad.mjs --gate        `npm run check`: fails when client/dist's first screen is over
//                                          GATE_KB gzipped. Lower it after a cut; raise it only with a reason.
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './isMain.mjs';
import { gzipSync } from 'node:zlib';

const CLIENT = fileURLToPath(new URL('../client/', import.meta.url));

/**
 * The web build's first screen, gzipped, at most (kB). 2026-12-10: 402.7, then 383.6 once the lobby's later
 * tabs and panels moved into a chunk of their own (client/src/ui/lobby/lobbyKit.ts, like the run's runKit.ts),
 * 386.4 with the options and foes translated into every language (en and zh's tables were in the entry).
 * P1: 367.9 with zh fetched like the other languages (only en stays in the entry, i18n/more.ts) and the
 * other theme's languages left out of the build (build/theme.mjs otherThemeWords); the gate keeps about
 * 4 kB of room for what the open sessions add (A1's body font, G1's cards).
 * G1 (engine 65): 369.2 to 374.3, its six cards and synergies; the whole simulation sits in the entry
 * (the replay watcher and the loadout import the engine), so new engine code weighs on the first screen.
 * Merged with A2, M-B and A3: 376.9; the gate keeps about 1 kB of room.
 * G2 (engine 66): 379.0, the map bosses' act moves, the Stone Fiend and the rock yaksha with their words, all
 * engine code.
 * P2: 346.2 with the simulation in a chunk of its own, fetched with the run's (runKit.ts): the lobby takes engine
 * values from their own modules (`@hk/engine/<module>`, never the barrel; engine/README.md), its engine version is a
 * build constant (client/src/engineVersion.ts) and a kept run's snapshot code loads only when there is one
 * (meta/runKeep.ts). The gate keeps about 4 kB of room.
 * 2026-12-26: 346.4 to 322.2, the panels a tap opens (settings, the economy's, the boards' and the challenges')
 * moved whole into lobbyKit.ts, with their state and the few helpers the lobby draws with split off into small
 * modules (economyBits.ts, storedSettings.ts, boardUi.ts, challengeUi.ts), and the other theme's English left out
 * of the build. The gate stays, room for the yard stages (docs/yard-design.md).
 */
export const GATE_KB = 350;

/** The scripts index.html loads up front: its module entries and modulepreload links, as paths in the dist. */
export function htmlScripts(html) {
  const out = [];
  for (const m of html.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"/g)) out.push(m[1]);
  for (const m of html.matchAll(/<link\b[^>]*\brel="modulepreload"[^>]*\bhref="([^"]+)"/g)) out.push(m[1]);
  for (const m of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"[^>]*\brel="modulepreload"/g)) out.push(m[1]);
  return [...new Set(out.map((p) => p.replace(/^(\.\/|\/(new\/)?)/, '')))];
}

/** The chunks a minified chunk imports statically (`import ... from "./x.js"`, `import "./x.js"`), relative to the dist. */
export function staticImports(code, file) {
  const out = [];
  for (const m of code.matchAll(/(?:^|[;}\s])(?:import|export)\s*(?:[\w*${}\s,]+?\s*from\s*)?["'](\.{1,2}\/[^"']+\.js)["']/g)) {
    out.push(posix.normalize(posix.join(posix.dirname(file), m[1])));
  }
  return out;
}

/** Every file the first screen waits on, from index.html through the static import graph. */
export function firstLoad(dist) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const seen = new Set();
  const queue = htmlScripts(html);
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file) || !existsSync(join(dist, file))) continue;
    seen.add(file);
    queue.push(...staticImports(readFileSync(join(dist, file), 'utf8'), file));
  }
  const files = [...seen].map((file) => {
    const buf = readFileSync(join(dist, file));
    return { file, bytes: buf.length, gzip: gzipSync(buf, { level: 9 }).length };
  });
  files.sort((a, b) => b.gzip - a.gzip);
  return { files, bytes: files.reduce((s, f) => s + f.bytes, 0), gzip: files.reduce((s, f) => s + f.gzip, 0) };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  if (args.includes('--gate')) {
    const r = firstLoad(join(CLIENT, 'dist'));
    const kb = r.gzip / 1024;
    if (kb > GATE_KB) {
      console.error(`firstLoad: the web's first screen is ${kb.toFixed(1)} kB gzip, over the gate of ${GATE_KB} kB`);
      for (const f of r.files.slice(0, 5)) console.error(`  ${f.file} ${(f.gzip / 1024).toFixed(1)} kB gzip`);
      console.error('Load what the first screen does not draw by dynamic import(), or raise GATE_KB in build/firstLoad.mjs with a reason.');
      process.exit(1);
    }
    console.log(`firstLoad: the web's first screen is ${kb.toFixed(1)} kB gzip (gate ${GATE_KB} kB)`);
    process.exit(0);
  }
  const dists = args.filter((a) => !a.startsWith('--'));
  for (const d of dists.length ? dists : [join(CLIENT, 'dist')]) {
    const dist = existsSync(join(d, 'index.html')) ? d : join(CLIENT, d);
    const r = firstLoad(dist);
    if (json) {
      console.log(JSON.stringify(r, null, 2));
      continue;
    }
    console.log(`${dist}: first screen ${(r.bytes / 1024).toFixed(1)} kB, ${(r.gzip / 1024).toFixed(1)} kB gzip, ${r.files.length} files`);
    for (const f of r.files)
      console.log(`  ${f.file.padEnd(44)} ${(f.bytes / 1024).toFixed(1).padStart(8)} kB ${(f.gzip / 1024).toFixed(1).padStart(7)} kB gzip`);
  }
}
