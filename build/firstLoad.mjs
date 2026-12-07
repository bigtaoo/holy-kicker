// What a first visit downloads before the lobby can draw: the scripts the built index.html names
// (the entry and every <link rel="modulepreload">) and the chunks they import statically, each
// gzipped as a server sends it. Chunks reached only by dynamic import (the run's code, the
// languages, the WebGPU renderer) are left out: they come later, or never.
//   node build/firstLoad.mjs [dist ...]     default: client/dist
// Prints each file and the total; `--json` prints { files: [{ file, bytes, gzip }], bytes, gzip }.
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const CLIENT = fileURLToPath(new URL('../client/', import.meta.url));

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

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const dists = args.filter((a) => !a.startsWith('--'));
  for (const d of dists.length ? dists : [join(CLIENT, 'dist')]) {
    const dist = existsSync(join(d, 'index.html')) ? d : join(CLIENT, d);
    const r = firstLoad(dist);
    if (json) {
      console.log(JSON.stringify(r, null, 2));
      continue;
    }
    console.log(`${dist}: first screen ${(r.bytes / 1024).toFixed(1)} kB, ${(r.gzip / 1024).toFixed(1)} kB gzip, ${r.files.length} files`);
    for (const f of r.files) console.log(`  ${f.file.padEnd(44)} ${(f.bytes / 1024).toFixed(1).padStart(8)} kB ${(f.gzip / 1024).toFixed(1).padStart(7)} kB gzip`);
  }
}
