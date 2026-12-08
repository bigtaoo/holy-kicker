// Pixi reaches its WebGL renderer and its browser extensions through dynamic imports, so a first
// visit fetched them only once index.js had run, then the extensions only once the renderer had:
// two more round trips before the first art request (about 1.5 s on a slow phone network). A
// <link rel="modulepreload"> per chunk fetches them beside index.js. The renderer is always WebGL
// (platform createApp), so the WebGPU chunks are left out. A browser without modulepreload
// ignores the links, and a failed preload costs nothing: the import fetches the chunk itself.
// Web hosts only: WeChat has no HTML, and the iOS app reads its files from the device.

// the dynamic entries; the shared chunks they import come along (Pixi renames those between
// releases: 8.23's getTexelRangeRects was 8.21's BufferResource)
const ENTRIES = ['WebGLRenderer', 'browserAll', 'webworkerAll'];

export function preloadRenderer() {
  let base = '/';
  return {
    name: 'hk-preload-renderer',
    apply: 'build',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle ?? {};
        const all = Object.values(bundle).filter((c) => c.type === 'chunk');
        const entries = all.filter((c) => c.isDynamicEntry && ENTRIES.includes(c.name));
        const missing = ENTRIES.filter((name) => !entries.some((c) => c.name === name));
        // each entry and what it imports, short of the page's own entry (already loading)
        const chunks = [];
        const add = (c) => {
          if (!c || c.type !== 'chunk' || c.isEntry || chunks.includes(c)) return;
          chunks.push(c);
          for (const f of c.imports) add(bundle[f]);
        };
        entries.forEach(add);
        // a Pixi upgrade that renames them should say so, not quietly lose the head start
        if (missing.length) throw new Error(`preloadRenderer: no chunk named ${missing.join(', ')}; update build/preloadRenderer.mjs`);
        return chunks.map((c) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `${base}${c.fileName}` },
          injectTo: 'head' })
        );
      },
    },
  };
}
