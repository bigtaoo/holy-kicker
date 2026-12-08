// Maps a player's error back to the source, offline, through the hidden source maps every release
// build archives (build/sourceMaps.mjs). An `anomaly` event's `src` is the top frame of the error,
// the chunk's file name with line and column (`index-B6PZQGUz.js:1:234567`); a chunk's name carries
// the hash of its contents, so the name alone finds its map among all archived builds. WeChat's one
// file is always `game.js`, so it needs `--build`.
//   node build/symbolicate.mjs index-B6PZQGUz.js:1:234567 [more frames ...]
//   node build/symbolicate.mjs --build=0.0.1+e552959 game.js:1:2345
//   node build/symbolicate.mjs < stack.txt          every `file.js:line:col` in a pasted stack
//   node build/symbolicate.mjs --live[=DAYS] [--host=web]   the top errors on /v1/stats (HK_ADMIN_KEY)
// A build missing from release/sourcemaps is fetched from CI, the artifact `sourcemaps-<sha>` its
// deploy uploaded (`gh run download`), when `--build` names it or --live sees it on the board.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { isMain } from './isMain.mjs';
import { archiveRoot } from './sourceMaps.mjs';

const API = 'https://hk.gamestao.com';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_VALUE = Object.fromEntries([...B64].map((c, i) => [c, i]));

/** A source map's `mappings`, decoded: per generated line, its segments [col, source, line, col, name?], all 0-based and absolute. */
export function decodeMappings(mappings) {
  const lines = [];
  let source = 0;
  let line = 0;
  let col = 0;
  let name = 0;
  for (const text of mappings.split(';')) {
    const segs = [];
    let gen = 0;
    for (const seg of text.split(',')) {
      if (!seg) continue;
      const v = decodeVlq(seg);
      gen += v[0];
      if (v.length === 1) {
        segs.push([gen]);
        continue;
      }
      source += v[1];
      line += v[2];
      col += v[3];
      if (v.length > 4) {
        name += v[4];
        segs.push([gen, source, line, col, name]);
      } else segs.push([gen, source, line, col]);
    }
    lines.push(segs);
  }
  return lines;
}

/** One segment's base64 VLQ numbers. */
export function decodeVlq(seg) {
  const out = [];
  let value = 0;
  let shift = 0;
  for (const c of seg) {
    const digit = B64_VALUE[c];
    if (digit === undefined) throw new Error(`bad VLQ character ${c} in ${seg}`);
    value += (digit & 31) << shift;
    if (digit & 32) {
      shift += 5;
      continue;
    }
    out.push(value & 1 ? -(value >>> 1) : value >>> 1);
    value = 0;
    shift = 0;
  }
  return out;
}

/**
 * Where generated `line`:`column` (1-based, as browsers report them) came from: the segment at or
 * just before the column. Null when the line has no mapping there.
 */
export function originalPosition(map, decoded, line, column) {
  const segs = decoded[line - 1];
  if (!segs) return null;
  let hit = null;
  for (const s of segs) {
    if (s[0] > column - 1) break;
    if (s.length > 1) hit = s;
  }
  if (!hit) return null;
  const text = map.sourcesContent?.[hit[1]];
  return {
    source: map.sources[hit[1]],
    line: hit[2] + 1,
    column: hit[3] + 1,
    name: hit.length > 4 ? map.names[hit[4]] : undefined,
    code: text?.split('\n')[hit[2]],
  };
}

/** The frames a text names: every `file.js:line:col`. */
export function framesOf(text) {
  return [...text.matchAll(/([\w.-]+\.js):(\d+):(\d+)/g)].map((m) => ({ file: m[1], line: Number(m[2]), column: Number(m[3]) }));
}

/** Every archived map: chunk file name → [{ path, build, target, dir }]. */
function indexArchive(root) {
  const index = new Map();
  if (!existsSync(root)) return index;
  for (const folder of readdirSync(root)) {
    const base = join(root, folder);
    if (!existsSync(base) || !readdirSync(base).length) continue;
    for (const target of readdirSync(base)) {
      const meta = join(base, target, 'build.json');
      if (!existsSync(meta)) continue;
      const info = JSON.parse(readFileSync(meta, 'utf8'));
      for (const f of readdirSync(join(base, target))) {
        if (!f.endsWith('.map.gz')) continue;
        const file = f.slice(0, -'.map.gz'.length);
        const list = index.get(file) ?? [];
        list.push({ path: join(base, target, f), build: info.build, target: info.target, theme: info.theme,
          dir: info.files?.[file] ?? '' });
        index.set(file, list);
      }
    }
  }
  return index;
}

/**
 * A build's maps from CI into the archive: the `sourcemaps-*` artifacts of every run that built that
 * commit (ci.yml's smoke: web, CrazyGames, Playgama, iOS; ios-app.yml and ota-ios.yml: the shipped
 * iOS bundles). Needs `gh`, signed in.
 */
function download(build, root) {
  const short = /\+([0-9a-f]{7,40})$/.exec(build)?.[1];
  if (!short) return false;
  let got = false;
  try {
    const sha = execSync(`git rev-parse ${short}^{commit}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    const runs = JSON.parse(
      execSync(`gh run list --commit ${sha} --json databaseId --limit 20`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString(),
    );
    for (const { databaseId } of runs) {
      const tmp = mkdtempSync(join(tmpdir(), 'hk-maps-'));
      try {
        execSync(`gh run download ${databaseId} --pattern "sourcemaps-*" --dir "${tmp}"`, { stdio: ['ignore', 'pipe', 'pipe'] });
        // each artifact comes in a folder of its name, holding the build folders themselves
        for (const art of readdirSync(tmp)) cpSync(join(tmp, art), root, { recursive: true });
        console.error(`fetched the maps of ${build} from CI run ${databaseId}`);
        got = true;
      } catch {
        // that run uploaded none (a pull request's, or one still running)
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    }
  } catch {
    // no such commit here, or no gh
  }
  if (!got) console.error(`no maps for ${build}: not in ${root} and no CI artifact sourcemaps-* for it`);
  return got;
}

const decodedCache = new Map();
function loadMap(path) {
  if (!decodedCache.has(path)) {
    const map = JSON.parse(gunzipSync(readFileSync(path)).toString('utf8'));
    decodedCache.set(path, { map, decoded: decodeMappings(map.mappings) });
  }
  return decodedCache.get(path);
}

/** A frame mapped back, or why not, as one line of text. */
export function symbolicate(frame, index, build) {
  let found = index.get(frame.file) ?? [];
  if (build) found = found.filter((f) => f.build === build || f.build === `${build}-dirty`);
  if (!found.length)
    return { frame, error: build
      ? `no map for ${frame.file} of ${build}`
      : `no map for ${frame.file}${frame.file === 'game.js' ? ' (WeChat: pass --build)' : ''}` };
  const [hit] = found;
  const { map, decoded } = loadMap(hit.path);
  const pos = originalPosition(map, decoded, frame.line, frame.column);
  if (!pos) return { frame, error: `${frame.file} has no mapping at ${frame.line}:${frame.column}` };
  // the map's sources are relative to where it sat in the build (client/dist/assets and the like)
  const source = hit.dir ? posix.normalize(posix.join(hit.dir, pos.source)) : pos.source;
  return { frame, build: hit.build, target: hit.target, ...pos, source };
}

const show = (r) => {
  const at = `${r.frame.file}:${r.frame.line}:${r.frame.column}`;
  if (r.error) return `${at}\n  ${r.error}`;
  return `${at}  (${r.build}, ${r.target})\n  ${r.source}:${r.line}:${r.column}${r.name ? `  in ${r.name}` : ''}${
    r.code !== undefined ? `\n  | ${r.code.trim().slice(0, 160)}` : ''
  }`;
};

async function live(days, host) {
  const key = process.env.HK_ADMIN_KEY;
  if (!key) throw new Error('--live needs HK_ADMIN_KEY');
  const stats =
    await (await fetch(`${API}/v1/stats?days=${days}${host ? `&host=${host}` : ''}`, { headers: { authorization: `Bearer ${key}` } }))
      .json();
  return stats.anomalies;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const valueOf = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const build = valueOf('build');
  const root = archiveRoot();
  let index = indexArchive(root);
  if (build && ![...index.values()].flat().some((f) => f.build === build) && download(build, root)) index = indexArchive(root);
  const liveArg = args.find((a) => a.startsWith('--live'));
  if (liveArg) {
    const anomalies = await live(Number(liveArg.split('=')[1]) || 7, valueOf('host'));
    const errors = anomalies.errors ?? [];
    // fetch the maps of the builds on the board that this machine never built
    const builds = [
      ...new Set(
        (anomalies.builds ?? []).filter((b) => b.kind === 'error').map((b) => b.build).filter((b) =>
          typeof b === 'string' && b.includes('+')
        ),
      ),
    ];
    let fetched = false;
    for (const b of builds) if (![...index.values()].flat().some((f) => f.build === b)) fetched = download(b, root) || fetched;
    if (fetched) index = indexArchive(root);
    for (const e of errors) {
      const frames = framesOf(e.src ?? '');
      console.log(`${String(e.n).padStart(5)}x  ${e.msg}`);
      if (!frames.length) console.log(`  (no source${e.src ? `: ${e.src}` : ''})`);
      for (const f of frames) console.log(show(symbolicate(f, index, build)).replace(/^/gm, '  '));
    }
  } else {
    const positional = args.filter((a) => !a.startsWith('--'));
    const text = positional.length ? positional.join('\n') : readFileSync(0, 'utf8');
    const frames = framesOf(text);
    if (!frames.length) {
      console.error('no file.js:line:col frames given (node build/symbolicate.mjs index-abc.js:1:2345)');
      process.exitCode = 1;
    }
    for (const f of frames) console.log(show(symbolicate(f, index, build)));
  }
}
