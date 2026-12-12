import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { relative, sep } from 'node:path';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { engineAlias } from '../build/hkAlias.mjs';
import { buildDefine } from '../build/buildId.mjs';
import { sourceMaps } from '../build/sourceMaps.mjs';

// WeChat mini-game bundle: one self-contained IIFE at wechat/js/game.js, which
// wechat/game.js requires. Open client/wechat in WeChat DevTools after building.
// Adapted from daydayup's client/vite.wechat.config.js.

// Pixi picks its renderer through a dynamic import. inlineDynamicImports would pull the
// whole WebGPU renderer into the single file even though WeChat only has WebGL, so the
// module is replaced with a stub that throws if it is ever constructed.
const stripWebGPU = {
  name: 'strip-webgpu',
  enforce: 'pre',
  resolveId(source) {
    if (source.endsWith('gpu/WebGPURenderer.mjs')) return '\0webgpu-stub';
    return null;
  },
  load(id) {
    if (id === '\0webgpu-stub') {
      return 'export class WebGPURenderer { constructor() { throw new Error("WebGPU renderer was stripped from the WeChat build (WebGL only)"); } }';
    }
    return null;
  },
};

// WeChat's players read Chinese and the main package is capped at 4 MB, so the languages past
// en and zh (src/i18n/more.ts, and the theme's words in them: i18n/monk/more.ts,
// i18n/corgi/more.ts) are left out: each of those modules becomes one that holds zh alone, bundled
// (the web hosts fetch zh like any other language; a mini-game's main package has no chunks).
const I18N = fileURLToPath(new URL('./src/i18n/', import.meta.url)).split(sep).join('/');
const ZH_ONLY = {
  more: `import { zh } from '${I18N}zh.ts'; export const MORE = { zh: () => Promise.resolve(zh) }; export const MORE_NAMES = { zh: zh.lang.name };`,
  'monk/more': `import { monkZh } from '${I18N}monk/zh.ts'; export const MORE = { zh: () => Promise.resolve(monkZh) };`,
  'corgi/more': `import { corgiZh } from '${I18N}corgi/zh.ts'; export const MORE = { zh: () => Promise.resolve(corgiZh) };`,
};
const onlyEnZh = {
  name: 'only-en-zh',
  enforce: 'pre',
  resolveId(source, importer) {
    if (/^\.\/((monk|corgi)\/)?more$/.test(source) && importer && /[\\/]i18n[\\/]index\.ts$/.test(importer)) return `\0i18n-zh-only:${source.slice(2)}`;
    return null;
  },
  load(id) {
    return id.startsWith('\0i18n-zh-only:') ? ZH_ONLY[id.slice('\0i18n-zh-only:'.length)] : null;
  },
};

// A mini-game reads art from its own package by path, so public/art is mirrored next to
// the bundle rather than bundled. Mirror, not merge: a deleted texture leaves the package.
// The main package is capped at 4 MB, so each later chapter's art (public/art/ch<n>) is a
// subpackage of its own, named ch<n>: game.json declares it and its root gets the game.js
// entry WeChat requires; the game fetches it with wx.loadSubpackage before the chapter's run
// (art.ts loadChapterArt). The bought monks' rigs (public/art/monks) are a pack the same way,
// 'monks' (art.ts loadMonkArt), and so are the mobs' sheets (art/mobs, 'mobs') and the abbot's rig
// (art/boss_monk, 'boss_monk'), which art.ts loadArt fetches before it reads them. The recorded sounds and music (public/audio) are one more
// subpackage, 'audio', which Sound loads at boot, except the music only maps 3–5 play (track.ts), which
// is 'audio_maps': sounds.json names that pack on each of its tracks and Sound loads it after the rest,
// so the two stay under 4 MB each at the web's own quality. build/checkWeChatPackage.mjs budgets each package.
// The art only dev scene switches draw (src/platform/wechat/devOnlyArt.json: ?ground=earth,
// ?face=white) stays out, since the WeChat entry always plays DEFAULT_SCENE.
const DEV_ONLY = new Set(JSON.parse(readFileSync(fileURLToPath(new URL('./src/platform/wechat/devOnlyArt.json', import.meta.url)), 'utf8')));
const MAP_MUSIC = ['snow', 'market', 'peak'];

/** Moves the maps' music out of wechat/audio into the 'audio_maps' subpackage and points sounds.json at it. */
function splitMapMusic(audioTo, mapsTo) {
  const manifestPath = `${audioTo}/sounds.json`;
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  mkdirSync(mapsTo, { recursive: true });
  for (const track of MAP_MUSIC) {
    const def = manifest.music?.[track];
    if (!def) continue;
    const name = def.path.split('/').pop();
    renameSync(`${audioTo}/music/${name}`, `${mapsTo}/${name}`);
    manifest.music[track] = { ...def, path: `audio_maps/${name}`, pack: 'audio_maps' };
  }
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 1)}\n`);
  writeFileSync(`${mapsTo}/game.js`, '// audio_maps: the music of maps 3-5, loaded by wx.loadSubpackage\n');
}

const copyArt = {
  name: 'copy-art',
  closeBundle() {
    const from = fileURLToPath(new URL('./public/art', import.meta.url));
    const to = fileURLToPath(new URL('./wechat/art', import.meta.url));
    rmSync(to, { recursive: true, force: true });
    // the web builds' WebP copies (tools/webp.py) stay out: WeChat loads the PNGs
    const publicPath = (src) => relative(fileURLToPath(new URL('./public', import.meta.url)), src).split(sep).join('/');
    cpSync(from, to, { recursive: true, filter: (src) => !src.endsWith('.webp') && !DEV_ONLY.has(publicPath(src)) });
    const packs = readdirSync(to).filter((d) => /^(ch\d+|monks|mobs|boss_monk)$/.test(d)).sort();
    for (const name of packs) writeFileSync(`${to}/${name}/game.js`, `// ${name}: an art pack, loaded by wx.loadSubpackage\n`);
    const gameJson = fileURLToPath(new URL('./wechat/game.json', import.meta.url));
    const game = JSON.parse(readFileSync(gameJson, 'utf8'));
    game.subpackages = packs.map((name) => ({ name, root: `art/${name}/` }));
    const audioFrom = fileURLToPath(new URL('./public/audio', import.meta.url));
    const audioTo = fileURLToPath(new URL('./wechat/audio', import.meta.url));
    const mapsTo = fileURLToPath(new URL('./wechat/audio_maps', import.meta.url));
    rmSync(audioTo, { recursive: true, force: true });
    rmSync(mapsTo, { recursive: true, force: true });
    if (existsSync(audioFrom)) {
      cpSync(audioFrom, audioTo, { recursive: true });
      writeFileSync(`${audioTo}/game.js`, '// audio: sounds and music, loaded by wx.loadSubpackage\n');
      splitMapMusic(audioTo, mapsTo);
      game.subpackages.push({ name: 'audio', root: 'audio/' }, { name: 'audio_maps', root: 'audio_maps/' });
      packs.push('audio', 'audio_maps');
    }
    writeFileSync(gameJson, `${JSON.stringify(game, null, 2)}\n`);
    console.log(`  mirrored public/art and public/audio -> wechat (subpackages: ${packs.join(', ') || 'none'})`);
  },
};

export default defineConfig(({ mode }) => ({
  plugins: [stripWebGPU, onlyEnZh, copyArt, sourceMaps('wechat')],
  resolve: { alias: engineAlias },
  define: buildDefine(),
  // public/ is mirrored by copyArt; Vite must not also copy it into wechat/js.
  publicDir: false,
  build: {
    // es2019: WeChat DevTools' package validator (which also gates preview QR codes and
    // real-device debugging) rejects optional chaining and ?? (a sibling project hit
    // "SyntaxError: Unexpected token ." there), so esbuild lowers them, dependencies included.
    // build/checkWeChatPackage.mjs fails the check if any slip through.
    target: 'es2019',
    outDir: 'wechat/js',
    emptyOutDir: true,
    minify: mode !== 'development',
    // Guard against a texture silently becoming a base64 string inside the bundle.
    assetsInlineLimit: 0,
    lib: {
      entry: fileURLToPath(new URL('./src/main.wechat.ts', import.meta.url)),
      formats: ['iife'],
      name: 'HolyKicker',
      fileName: () => 'game.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
}));
