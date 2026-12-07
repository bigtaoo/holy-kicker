import { mkdir, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { MessageChannel } from 'node:worker_threads';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { DEFAULT_RUN } from '@hk/engine';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openApp, type App } from './app';
import { engineFor } from './engines';
import { LIMITS, type BoardReply } from './protocol';
import { resimulate, chapterConfig, CURRENT_ENGINE } from './resim';
import { ResimPool } from './resimPool';
import { serveResims, type ResimAnswer } from './resimWorker';
import { play, playChapter } from './testPlay';

// The re-simulation workers: the server's own bundle (index.ts, built as build.mjs builds it)
// started as a worker thread verifies runs as this thread would, and the API thread keeps
// answering while one replays.

const DIR = fileURLToPath(new URL(`../dist/test-resim-${randomBytes(4).toString('hex')}/`, import.meta.url));
const BUNDLE = `${DIR}server.mjs`;

beforeAll(async () => {
  await mkdir(DIR, { recursive: true });
  // in dist/ beside the real bundle, so the bundle finds mongodb as the image does
  await build({
    entryPoints: [fileURLToPath(new URL('./index.ts', import.meta.url))],
    outfile: BUNDLE, bundle: true, platform: 'node', format: 'esm', target: 'node22',
    external: ['mongodb'], loader: { '.html': 'text' }, logLevel: 'silent',
  });
}, 60_000);

afterAll(async () => {
  await rm(DIR, { recursive: true, force: true });
});

const PLAYED = playChapter();
/** A long run: the most a bot plays of chapter 1 in four minutes of game time, with three revives. */
const LONG = play({ ...DEFAULT_RUN, seed: 31, waves: LIMITS.waves, revives: 3, firstRun: false, mutator: null, chapter: 1 }, 30 * 240);

describe('a re-simulation worker', () => {
  it('answers each job with the verdict this thread gives, on a port', async () => {
    const { port1, port2 } = new MessageChannel();
    serveResims(port2, engineFor);
    const ask = (id: number, replay: typeof PLAYED.replay) =>
      new Promise<ResimAnswer>((done) => {
        const on = (a: ResimAnswer) => a.id === id && (port1.off('message', on), done(a));
        port1.on('message', on);
        port1.postMessage({ id, kind: 'board', replay, run: PLAYED.run });
      });
    expect(await ask(1, PLAYED.replay)).toEqual({ id: 1, verdict: resimulate(PLAYED.replay, PLAYED.run, CURRENT_ENGINE, chapterConfig) });
    expect(await ask(2, { ...PLAYED.replay, hash: PLAYED.replay.hash ^ 1 })).toEqual({ id: 2, verdict: { ok: false, why: 'hash' } });
    // a job the verifier throws on comes back as an error, not a verdict
    expect(await ask(3, null as never)).toMatchObject({ id: 3, error: expect.any(String) });
    port1.close();
  });
});

describe('the worker pool, on the server\'s bundle', () => {
  it('verifies a run, refuses a forged one, and runs the jobs it has slots for', async () => {
    const pool = new ResimPool(BUNDLE, 2);
    try {
      const forged = { ...PLAYED.replay, config: { ...PLAYED.replay.config, bonus: { attack: 1_000 } } };
      const [ok, hash, config] = await Promise.all([
        pool.verify('board', PLAYED.replay, PLAYED.run),
        pool.verify('board', { ...PLAYED.replay, hash: PLAYED.replay.hash ^ 1 }, PLAYED.run),
        pool.verify('board', forged, PLAYED.run),
      ]);
      expect(ok.ok).toBe(true);
      expect(hash).toEqual({ ok: false, why: 'hash' });
      expect(config).toEqual({ ok: false, why: 'config' });
      expect(await pool.verify('challenge', PLAYED.replay, PLAYED.run)).toEqual({ ok: false, why: 'config' });
    } finally {
      await pool.close();
    }
    await expect(pool.verify('board', PLAYED.replay, PLAYED.run)).rejects.toThrow('closed');
  });

  it('replaces a worker that runs past its time, and fails only that run', async () => {
    const lines: string[] = [];
    const pool = new ResimPool(BUNDLE, 1, (l) => lines.push(l), 1);
    try {
      await expect(pool.verify('board', LONG.replay, LONG.run)).rejects.toThrow('no verdict');
      expect(lines.join('\n')).toContain('resim worker lost');
    } finally {
      await pool.close();
    }
    const again = new ResimPool(BUNDLE, 1);
    try {
      expect((await again.verify('board', PLAYED.replay, PLAYED.run)).ok).toBe(true);
    } finally {
      await again.close();
    }
  });

  it('replaces a worker that dies, and fails only that run', async () => {
    const pool = new ResimPool(new URL('data:text/javascript,process.exit(3)'), 1);
    try {
      await expect(pool.verify('board', PLAYED.replay, PLAYED.run)).rejects.toThrow();
    } finally {
      await pool.close();
    }
  });
});

describe('the API thread while a long run replays', () => {
  let app: App | null = null;
  let server: Server | null = null;

  afterAll(async () => {
    await new Promise((done) => (server ? server.close(done) : done(undefined)));
    await app?.resim.close();
    await app?.store.close();
  });

  it('keeps answering within milliseconds, where replaying it on this thread would stall it', async () => {
    // the run replayed on this thread in one go: the stall the workers spare the API
    const t0 = performance.now();
    expect(resimulate(LONG.replay, LONG.run, CURRENT_ENGINE, chapterConfig).ok).toBe(true);
    const inline = performance.now() - t0;

    app = await openApp({ HK_RESIM_WORKERS: '1' }, { dash: '', privacyEn: '', privacyZh: '' }, () => {}, BUNDLE);
    server = createServer(app.listener);
    await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    // the worker started and warmed by a first run, so what follows times only the replay
    await fetch(`${url}/v1/runs`, { method: 'POST', body: JSON.stringify({ ...PLAYED.run, replay: PLAYED.replay }) });
    await app.resim.idle();

    const lag = monitorEventLoopDelay({ resolution: 5 });
    const sent = await fetch(`${url}/v1/runs`, { method: 'POST', body: JSON.stringify({ ...LONG.run, install: 'longrun00001', replay: LONG.replay }) });
    expect(sent.status).toBe(200);
    expect(app.resim.length).toBe(1);
    lag.enable();
    const t1 = performance.now();
    const answers: number[] = [];
    while (app.resim.length > 0) {
      const t = performance.now();
      expect((await fetch(`${url}/health`)).status).toBe(200);
      answers.push(performance.now() - t);
    }
    const busy = performance.now() - t1;
    lag.disable();
    const worst = Math.max(...answers);
    console.log(`resim inline ${inline.toFixed(0)} ms; in a worker ${busy.toFixed(0)} ms, ${answers.length} health checks meanwhile, slowest ${worst.toFixed(1)} ms, event loop delay max ${(lag.max / 1e6).toFixed(1)} ms`);
    expect(answers.length).toBeGreaterThan(3);
    // the replay is a real stall on this thread, and none in the worker
    expect(inline).toBeGreaterThan(100);
    expect(lag.max / 1e6).toBeLessThan(Math.max(50, inline / 4));
    // and the run was verified there: it is on the board
    const board = (await (await fetch(`${url}/v1/boards/c1`, { headers: { 'x-hk-install': 'longrun00001' } })).json()) as BoardReply;
    expect(board.own).toBeUndefined();
    expect(board.mine?.wave).toBe(LONG.run.wave);
  });
});
