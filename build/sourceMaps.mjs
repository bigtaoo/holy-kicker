// Hidden source maps for every release build, kept off the package and archived per build, so an
// error a player's device reports (`src` on an `anomaly` event, server/src/protocol.ts: the top
// frame's `index-abc123.js:1:2345`) can be mapped back to the source offline (build/symbolicate.mjs).
//
// Each build writes its maps with `sourcemap: 'hidden'` (no sourceMappingURL comment, so the shipped
// code is byte for byte what it was without maps) and this plugin moves every `.map` out of the
// output folder, gzipped, into
//   <checkout>/release/sourcemaps/<sha>[-dirty]-e<ENGINE_VERSION>/<target>/<chunk>.js.map.gz
// next to a build.json ({ build, engine, target, theme, at, files: where each map sat }).
// <checkout> is the main checkout (D:\standing, not a worktree that may be deleted), whose release/
// is git-ignored and already holds the portal zips; HK_SOURCEMAPS sets another folder. A dirty tree's build overwrites its own folder;
// only the newest KEEP builds stay. CI uploads the folder of what it deploys as the artifact
// `sourcemaps-<sha>` (.github/workflows), which symbolicate.mjs downloads when a build is not here.
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { buildId } from './buildId.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** How many builds' maps the archive keeps, newest first. */
export const KEEP = 40;

/** The engine version the build carries (engine/Engine.ts), so a map's folder names it. */
export function engineVersion() {
  const m = /export const ENGINE_VERSION = (\d+);/.exec(readFileSync(join(ROOT, 'engine/Engine.ts'), 'utf8'));
  if (!m) throw new Error('build/sourceMaps.mjs: no ENGINE_VERSION in engine/Engine.ts');
  return Number(m[1]);
}

/** The archive's root: HK_SOURCEMAPS, else release/sourcemaps in the main checkout (worktrees share it). */
export function archiveRoot() {
  if (process.env.HK_SOURCEMAPS) return resolve(process.env.HK_SOURCEMAPS);
  let common = '';
  try {
    common = execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString().trim();
  } catch {
    // not a git checkout (a source zip): next to the sources
  }
  return join(common ? dirname(common) : ROOT, 'release', 'sourcemaps');
}

/** A build id's folder name: `0.0.1+e552959` on engine 58 → `e552959-e58`; no commit → `nogit-e58`. */
export function buildFolder(build, engine) {
  const sha = build.includes('+') ? build.slice(build.indexOf('+') + 1) : 'nogit';
  return `${sha}-e${engine}`;
}

/** Drops all but the newest `keep` build folders (by their build.json's time), never `current`. */
export function prune(root, keep = KEEP, current = '') {
  if (!existsSync(root)) return [];
  const builds = readdirSync(root)
    .filter((d) => d !== current && existsSync(join(root, d)) && statSync(join(root, d)).isDirectory())
    .map((d) => ({ d, t: newest(join(root, d)) }))
    .sort((a, b) => b.t - a.t);
  const gone = builds.slice(Math.max(0, keep - 1)).map((b) => b.d);
  for (const d of gone) rmSync(join(root, d), { recursive: true, force: true });
  return gone;
}

const newest = (dir) => {
  let t = 0;
  for (const target of readdirSync(dir)) {
    const f = join(dir, target, 'build.json');
    if (existsSync(f)) t = Math.max(t, statSync(f).mtimeMs);
  }
  return t;
};

/**
 * The Vite plugin: `sourceMaps('web')`, `sourceMaps('playgama', 'corgi')`. Turns hidden maps on for
 * `vite build` and moves them out of the output once it is written; dev and tests are untouched.
 */
export function sourceMaps(target, theme = 'monk') {
  let outDir = '';
  return {
    name: 'hidden-source-maps',
    apply: 'build',
    config: () => ({ build: { sourcemap: 'hidden' } }),
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    writeBundle(_opts, bundle) {
      const build = buildId();
      const engine = engineVersion();
      const root = archiveRoot();
      const folder = buildFolder(build, engine);
      const name = theme === 'monk' ? target : `${target}-${theme}`;
      const dir = join(root, folder, name);
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      // where each map sat, from the repo root, which its `sources` are relative to
      const files = {};
      for (const file of Object.keys(bundle)) {
        if (!file.endsWith('.map')) continue;
        const path = join(outDir, file);
        if (!existsSync(path)) continue;
        const out = join(dir, `${file.split('/').pop()}.gz`);
        writeFileSync(out, gzipSync(readFileSync(path), { level: 9 }));
        unlinkSync(path);
        files[file.split('/').pop().slice(0, -'.map'.length)] = relative(ROOT, dirname(path)).split(sep).join('/');
      }
      writeFileSync(join(dir, 'build.json'),
        `${JSON.stringify({ build, engine, target, theme, at: new Date().toISOString(), files }, null, 2)}\n`);
      prune(root, KEEP, folder);
      console.log(`  ${Object.keys(files).length} source maps -> ${dir}`);
    },
  };
}
