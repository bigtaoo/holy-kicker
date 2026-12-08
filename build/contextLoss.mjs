// A lost WebGL context in the middle of a fight (a phone's GPU reset, Safari putting a background
// tab's context away): the release web build is played until the first run fights, its context is
// lost through WEBGL_lose_context and given back a moment later, as the browser would. Then:
//   - every baked texture (game/bake.ts: shadows, glows, atlases) was drawn again on the restored
//     context (rebake, on the renderer's contextChange) and reads back as it did before the loss;
//   - the game goes on: frames keep coming, the canvas keeps moving and is not blank, the run screen stays;
//   - nothing errors on the page.
// The renderer is reached through Pixi's own devtools hook (__PIXI_RENDERER_INIT__, in release
// builds too); the build itself is not changed. The backend is the smoke's (smokeBackend.mjs), behind
// its proxy (smokeProxy.mjs); other hosts are answered empty, so nothing goes out.
//
//   node build/contextLoss.mjs            Chrome (installed) and WebKit (`npx playwright-core install webkit`)
//   node build/contextLoss.mjs webkit     one of them
//
// Needs client/dist (`npx vite build` in client/); not in `npm run check` (a browser and a build): CI's `webkit` job.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright-core';
import { backend } from './smokeBackend.mjs';
import { tapUntil } from './smokeLoop.mjs';
import { proxy } from './smokeProxy.mjs';

/** The backend every release build calls, answered by the server's own router (smokeBackend.mjs). */
const API = 'https://hk.gamestao.com/';
const DIST = fileURLToPath(new URL('../client/dist/', import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' };
/** How long the context stays lost: frames keep being asked for meanwhile. */
const LOST_MS = 1500;
/** Frames the game must draw after the restore. */
const FRAMES = 10;

// Before the game's scripts: the renderer from Pixi's hook; every texture it generates (the bakes
// go through generateTexture) and every render into a texture, counted from the restore on.
const WATCH = `(() => {
  const w = (window.__loss = { bakes: [], rebakes: 0, frames: 0, restored: false, quiet: false });
  globalThis.__PIXI_RENDERER_INIT__ = (r) => {
    w.renderer = r;
    const generate = r.generateTexture.bind(r);
    r.generateTexture = (o) => { const t = generate(o); if (!w.quiet) w.bakes.push(t); return t; };
    const render = r.render.bind(r);
    r.render = (...a) => {
      const o = a[0];
      if (o && o.target && o.clearColor) { if (w.restored) w.rebakes++; } else w.frames++;
      return render(...a);
    };
    r.runners.contextChange.add({ contextChange: () => { if (w.renderer.gl === r.gl && w.lost) w.restored = true; } });
  };
})();`;

/** In the page: each live bake's size and a hash of its pixels (0: all transparent). */
const readBakes = () => {
  const w = window.__loss;
  w.quiet = true;
  try {
    return w.bakes.filter((t) => !t.destroyed).map((t) => {
      const { pixels, width, height } = w.renderer.extract.pixels(t);
      let h = 2166136261;
      let lit = 0;
      for (let i = 0; i < pixels.length; i++) {
        h = Math.imul(h ^ pixels[i], 16777619);
        if ((i & 3) === 3 && pixels[i]) lit++;
      }
      return { id: t.uid, size: `${width}x${height}`, hash: lit ? h >>> 0 : 0 };
    });
  } finally {
    w.quiet = false;
  }
};

function serve() {
  const server = createServer((req, res) => {
    let file = normalize(join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (!file.startsWith(DIST)) return void res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    // the browser's own favicon guess (Chrome asks, the dist has none)
    if (!existsSync(file)) return void res.writeHead(req.url === '/favicon.ico' ? 204 : 404).end();
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(file));
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

async function until(page, test, ms, what, arg) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await page.evaluate(test, arg)) return;
    await page.waitForTimeout(250);
  }
  throw new Error(`no ${what} within ${ms / 1000} s`);
}

async function lose(kind) {
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const api = await backend();
  const tunnel = await proxy((route) => {
    const url = route.request().url();
    return url.startsWith(origin) ? route.continue() : url.startsWith(API) ? api.handle(route) : route.fulfill({ status: 204, body: '' });
  });
  const browser = kind === 'webkit'
    ? await webkit.launch({ headless: true, proxy: { server: tunnel.server, bypass: '<-loopback>' } })
    : await chromium.launch({ channel: 'chrome', headless: true, proxy: { server: tunnel.server },
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 405, height: 720 }, locale: 'en-US', ignoreHTTPSErrors: true });
  await context.addInitScript(WATCH);
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`page error: ${e.stack ?? e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console error: ${m.text()} ${m.location().url ?? ''}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`HTTP ${r.status()}: ${r.url()}`));
  const t0 = Date.now();
  try {
    await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 30_000 });
    // a new player opens on the title screen; its PLAY starts the first run (tapped again while a
    // tap lands as the screen is still coming in)
    await tapUntil(page, 'titlePlay', (l) => l.screen === 'run', 40_000, 'the run');
    await until(page, () => document.documentElement.dataset.hkScreen === 'run' && !!window.__loss.renderer, 40_000, 'fight');
    await page.waitForTimeout(3000);
    const before = await page.evaluate(readBakes);
    if (!before.length) throw new Error('the run baked no textures');
    if (before.some((b) => !b.hash)) problems.push(`${before.filter((b) => !b.hash).length} bakes were blank before the loss`);
    const shotBefore = await page.locator('canvas').first().screenshot();
    await page.evaluate(() => {
      const w = window.__loss;
      w.ext = w.renderer.context.extensions.loseContext ?? w.renderer.gl.getExtension('WEBGL_lose_context');
      w.lost = true;
      w.ext.loseContext();
    });
    await page.waitForTimeout(LOST_MS);
    const lostState = await page.evaluate(() => ({ lost: window.__loss.renderer.gl.isContextLost(), frames: window.__loss.frames }));
    if (!lostState.lost) throw new Error('the context was not lost');
    await page.evaluate(() => window.__loss.ext.restoreContext());
    await until(page, () => window.__loss.restored && !window.__loss.renderer.gl.isContextLost(), 10_000, 'restored context');
    // frames on a runner's software GL can take a second each (WebKit on Linux), so the wait is for
    // frames, not for a fixed time
    await until(page, ([from, n]) => window.__loss.frames - from >= n, 30_000, `${FRAMES} frames after the restore`, [lostState.frames,
      FRAMES]).catch((e) => problems.push(e.message));
    const after = await page.evaluate(() => ({ rebakes: window.__loss.rebakes, frames: window.__loss.frames,
      screen: document.documentElement.dataset.hkScreen })
    );
    const now = new Map((await page.evaluate(readBakes)).map((b) => [b.id, b]));
    const kept = before.filter((b) => now.has(b.id));
    const blank = kept.filter((b) => !now.get(b.id).hash);
    const changed = kept.filter((b) => now.get(b.id).hash && now.get(b.id).hash !== b.hash);
    if (after.rebakes < kept.length)
      problems.push(`${after.rebakes} textures were drawn again after the restore, ${kept.length} bakes live`);
    if (blank.length)
      problems.push(`${blank.length}/${kept.length} bakes are blank after the restore: ${blank.slice(0, 5).map((b) => b.size).join(', ')}`);
    if (changed.length)
      problems.push(
        `${changed.length}/${kept.length} bakes read back differently after the restore: ${
          changed.slice(0, 5).map((b) => b.size).join(', ')
        }`,
      );
    if (after.screen !== 'run') problems.push(`the screen is ${after.screen} after the restore, not the run`);
    const a = await page.locator('canvas').first().screenshot();
    let still = true;
    for (let i = 0; i < 8 && still; i++) {
      await page.waitForTimeout(500);
      still = a.equals(await page.locator('canvas').first().screenshot());
    }
    if (still) problems.push('the canvas stopped moving after the restore');
    if (a.length < shotBefore.length / 3)
      problems.push(`the canvas looks blank after the restore (${a.length} bytes of PNG, ${shotBefore.length} before)`);
    return { kind, problems,
      line: `${before.length} bakes, ${kept.length} still live redrawn ${after.rebakes} times, ${
        after.frames - lostState.frames
      } frames after the restore`, ms: Date.now() - t0 };
  } catch (err) {
    problems.push(err.message);
    return { kind, problems, line: '', ms: Date.now() - t0 };
  } finally {
    // the server's checker on what the page posted (the anomaly report of the loss among them)
    problems.push(...(await api.problems({ guest: true })));
    await browser.close().catch(() => {});
    tunnel.close();
    server.close();
  }
}

async function main() {
  const kinds = process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'webkit'];
  if (!existsSync(join(DIST, 'index.html'))) throw new Error('client/dist is not built');
  let failed = 0;
  for (const kind of kinds) {
    const r = await lose(kind);
    console.log(`${r.problems.length ? 'FAIL' : 'ok  '} ${kind.padEnd(8)} ${(r.ms / 1000).toFixed(1)} s  ${r.line}`);
    for (const p of r.problems.slice(0, 10)) console.log(`       ${p}`);
    if (r.problems.length) failed++;
  }
  console.log(`context loss: ${kinds.length - failed}/${kinds.length} browsers came back cleanly`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
