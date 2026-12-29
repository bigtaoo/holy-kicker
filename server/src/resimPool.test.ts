import { spawn } from 'node:child_process';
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
import { MAX_START_FAILURES, ResimPool } from './resimPool';
import { serveResims, type ResimAnswer } from './resimWorker';
import { play, playChapter } from './testPlay';
import { SlicedVerifier, type Verifier } from './verifier';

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
    outfile: BUNDLE,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    external: ['mongodb'],
    loader: { '.html': 'text' },
    logLevel: 'silent',
  });
}, 60_000);

afterAll(async () => {
  await rm(DIR, { recursive: true, force: true });
});

const PLAYED = playChapter();
/** A port nothing listens on: the server process reads 0 as its default one. */
async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, '127.0.0.1', done));
  const { port } = probe.address() as AddressInfo;
  await new Promise((done) => probe.close(done));
  return port;
}
const onThread = (): Verifier => new SlicedVerifier(engineFor);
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

describe("the worker pool, on the server's bundle", () => {
  it('verifies a run, refuses a forged one, and runs the jobs it has slots for', async () => {
    const pool = new ResimPool(BUNDLE, onThread(), 2);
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
    const pool = new ResimPool(BUNDLE, onThread(), 1, (l) => lines.push(l), 1);
    try {
      await expect(pool.verify('board', LONG.replay, LONG.run)).rejects.toThrow('no verdict');
      expect(lines.join('\n')).toContain('resim worker lost');
    } finally {
      await pool.close();
    }
    const again = new ResimPool(BUNDLE, onThread(), 1);
    try {
      expect((await again.verify('board', PLAYED.replay, PLAYED.run)).ok).toBe(true);
    } finally {
      await again.close();
    }
  });

  it('gives a run whose worker died before it was ready to a fresh one, then falls back to this thread', async () => {
    const lines: string[] = [];
    let spawned = 0;
    const fallback = onThread();
    const pool = new ResimPool(new URL('data:text/javascript,process.exit(3)'), { slots: 1, verify: (...a) => fallback.verify(...a),
      close: async () => {} }, 1, (l) => {
      lines.push(l);
      if (l.includes('before it was ready')) spawned++;
    });
    try {
      // the run is not failed to the queue for the workers' deaths: it is verified all the same
      expect((await pool.verify('board', PLAYED.replay, PLAYED.run)).ok).toBe(true);
      expect(spawned).toBe(MAX_START_FAILURES);
      expect(lines.filter((l) => l.includes('failed to start'))).toHaveLength(1);
      // and later runs go straight to the fallback, starting no worker
      expect(await pool.verify('board', { ...PLAYED.replay, hash: PLAYED.replay.hash ^ 1 }, PLAYED.run)).toEqual({ ok: false,
        why: 'hash' });
      expect(spawned).toBe(MAX_START_FAILURES);
    } finally {
      await pool.close();
    }
  });

  it('falls back the same way when no thread can be made of its script at all', async () => {
    const lines: string[] = [];
    // `new Worker` throws on this one at once, instead of a worker that dies
    const pool = new ResimPool('https://localhost/server.mjs', onThread(), 1, (l) => lines.push(l));
    try {
      const [a, b] = await Promise.all([pool.verify('board', PLAYED.replay, PLAYED.run), pool.verify('board', PLAYED.replay, PLAYED.run)]);
      expect([a.ok, b.ok]).toEqual([true, true]);
      expect(lines.filter((l) => l.includes('not made'))).toHaveLength(MAX_START_FAILURES);
      expect(lines.filter((l) => l.includes('failed to start'))).toHaveLength(1);
    } finally {
      await pool.close();
    }
  });

  it('fails the run it is on and the ones waiting when it closes', async () => {
    const pool = new ResimPool(BUNDLE, onThread(), 1);
    // closed in the same turn as a verify is asked for, before it reaches its worker
    const early = new ResimPool(BUNDLE, onThread(), 1);
    const asked = early.verify('board', PLAYED.replay, PLAYED.run).catch((err: Error) => err.message);
    await early.close();
    expect(await asked).toContain('closed');
    const on = pool.verify('board', LONG.replay, LONG.run);
    const waiting = pool.verify('board', PLAYED.replay, PLAYED.run);
    const settled = Promise.allSettled([on, waiting]);
    // the long run under way in its worker
    await new Promise((r) => setTimeout(r, 500));
    const t0 = performance.now();
    await pool.close();
    const [a, b] = await settled;
    expect(a).toMatchObject({ status: 'rejected', reason: expect.objectContaining({ message: expect.stringContaining('closed') }) });
    expect(b).toMatchObject({ status: 'rejected', reason: expect.objectContaining({ message: expect.stringContaining('closed') }) });
    expect(performance.now() - t0).toBeLessThan(5_000);
  });
});

describe('the server as its image runs it', () => {
  it('starts its own workers and puts a verified run on the board', async () => {
    // index.ts names the worker's script itself, which no test through openApp or the pool covers
    const port = await freePort();
    const child = spawn(process.execPath, [BUNDLE], {
      env: { ...process.env, PORT: String(port), HK_MONGO_URI: '', HK_REPLAY_DIR: '', HK_RESIM_WORKERS: '1' },
    });
    let said = '';
    try {
      await new Promise<void>((done, fail) => {
        const on = (chunk: Buffer) => {
          said += chunk.toString();
          if (said.includes(`api on :${port}`)) done();
        };
        child.stdout.on('data', on);
        child.stderr.on('data', on);
        child.on('exit', (code) => fail(new Error(`the server ended (${code}): ${said}`)));
      });
      const url = `http://127.0.0.1:${port}`;
      const sent = await fetch(`${url}/v1/runs`, { method: 'POST', body: JSON.stringify({ ...PLAYED.run, replay: PLAYED.replay }) });
      expect(sent.status).toBe(200);
      let total = 0;
      // asked no more than once a second: the server limits each address
      for (const end = Date.now() + 40_000; total === 0 && !said.includes('refused') && Date.now() < end;) {
        await new Promise((r) => setTimeout(r, 1_000));
        total = ((await (await fetch(`${url}/v1/boards/c1`)).json()) as BoardReply).total;
      }
      expect(said).not.toContain('resim');
      expect(total).toBe(1);
    } finally {
      child.kill();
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
    const sent = await fetch(`${url}/v1/runs`, { method: 'POST',
      body: JSON.stringify({ ...LONG.run, install: 'longrun00001', replay: LONG.replay }) });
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
    console.log(
      `resim inline ${inline.toFixed(0)} ms; in a worker ${busy.toFixed(0)} ms, ${answers.length} health checks meanwhile, slowest ${
        worst.toFixed(1)
      } ms, event loop delay max ${(lag.max / 1e6).toFixed(1)} ms`,
    );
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
