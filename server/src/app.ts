import type { IncomingMessage, ServerResponse } from 'node:http';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { MemoryVault, MongoVault } from './cloudVault';
import { MemoryLiveVault } from './liveVault';
import { MongoLiveVault } from './mongoLiveVault';
import { engineFor } from './engines';
import { appleKeys } from './gameCenter';
import { GateBook } from './gate';
import { BodyGate, ipOf, MAX_BODY, maxBody, pageLang, readBody, takesGzip } from './http';
import { WeekMarks } from './marks';
import { MongoStore } from './mongoStore';
import { pageGame, privacyPage } from './privacyPage';
import { DiskShelf, MemoryShelf, type ReplayShelf } from './replayShelf';
import { ResimPool } from './resimPool';
import { ResimQueue } from './resimQueue';
import { SlicedVerifier } from './verifier';
import { Limiter, RATES, rateOf, route } from './routes';
import { SPOT_SHARE } from './runRoutes';
import type { Store } from './store';
import { MemoryStore } from './memoryStore';
import { Watch } from './watch';

// The backend's wiring, apart from the process (index.ts) so a test can start it: the store and
// the vault chosen from the environment (index.ts lists the variables), the re-simulation queue,
// and the request handler that puts the routes behind CORS, rate limits and body limits.

/** Replies longer than this (bytes of JSON) go gzipped to a client that takes it. */
const GZIP_FROM = 4096;
/** Off the event loop: a replay can be megabytes, and every other request would wait for it. */
const gzipAsync = promisify(gzip);

/** Any page may call the API: it is anonymous and sets no cookies (the game runs in portal iframes). */
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, x-hk-install, authorization',
  'access-control-max-age': '86400',
};

/** The HTML pages the server answers itself (bundled as text by build.mjs). */
export interface Pages {
  dash: string;
  privacyEn: string;
  privacyZh: string;
}

export interface App {
  store: Store;
  replays: ReplayShelf;
  /** The re-simulation queue (its workers stop with close()). */
  resim: ResimQueue;
  /** 'mongo' or 'memory', for the start line. */
  kind: 'mongo' | 'memory';
  /** The server's request listener: a request that throws answers 500. */
  listener: (req: IncomingMessage, res: ServerResponse) => void;
}

/** Worker threads re-simulating runs when HK_RESIM_WORKERS does not say: one, on the small box. */
export const RESIM_WORKERS = 1;

/** The most HK_RESIM_WORKERS may ask for (each worker may take WORKER_LIMITS of memory). */
export const MAX_RESIM_WORKERS = 8;

/** HK_RESIM_WORKERS read strictly: a whole number up to MAX_RESIM_WORKERS, else the default (logged). */
export function resimWorkers(value: string | undefined, log: (line: string) => void): number {
  if (value === undefined || value.trim() === '') return RESIM_WORKERS;
  const n = /^\s*\d+\s*$/.test(value) ? Number(value) : NaN;
  if (Number.isSafeInteger(n) && n <= MAX_RESIM_WORKERS) return n;
  log(`HK_RESIM_WORKERS=${JSON.stringify(value)} is not a whole number from 0 to ${MAX_RESIM_WORKERS}: using ${RESIM_WORKERS}`);
  return RESIM_WORKERS;
}

/**
 * `workerScript`: the module a re-simulation worker runs (index.ts passes the server's own bundle);
 * without it, or with HK_RESIM_WORKERS=0, runs are re-simulated on this thread in slices.
 */
export async function openApp(
  env: NodeJS.ProcessEnv,
  pages: Pages,
  log: (line: string) => void = (line) => console.log(line),
  workerScript?: string | URL,
): Promise<App> {
  const uri = env.HK_MONGO_URI ?? '';
  if (uri && !env.HK_TAG_SALT) throw new Error('HK_TAG_SALT is required with HK_MONGO_URI');
  const dbName = env.HK_MONGO_DB || 'holykicker';
  const store: Store = uri ? await MongoStore.open(uri, dbName) : new MemoryStore();
  const limiter = new Limiter(RATES, Date.now);
  // challenge runs and board bests are re-simulated off the request path, in worker threads
  const workers = workerScript ? resimWorkers(env.HK_RESIM_WORKERS, log) : 0;
  log(workers > 0 ? `re-simulating runs in ${workers} worker thread${workers === 1 ? '' : 's'}` : 're-simulating runs on the API thread');
  const verifier = workers > 0 ? new ResimPool(workerScript!, new SlicedVerifier(engineFor), workers, log) : engineFor;
  const resim = new ResimQueue(store, verifier, Date.now, log);
  await resim.start();
  const marks = new WeekMarks(store, Date.now);
  const replays = env.HK_REPLAY_DIR ? await DiskShelf.open(env.HK_REPLAY_DIR) : new MemoryShelf();
  // the cloud save's slots (cloudSave.ts), in Mongo beside the rest
  const cloud = { vault: uri ? await MongoVault.open(uri, dbName) : new MemoryVault(), gcKey: appleKeys() };
  const bigReads = new BodyGate();
  // gift codes and the event schedule (liveops.ts), in Mongo beside the rest
  const live = { vault: uri ? await MongoLiveVault.open(uri, dbName) : new MemoryLiveVault() };
  // every answer's status and every thrown request, for the alert job (watch.ts)
  const watch = new Watch(Date.now);
  const deps = { store, tagSalt: env.HK_TAG_SALT || 'dev', adminKey: env.HK_ADMIN_KEY ?? '', now: Date.now,
    allow: limiter.allow.bind(limiter), resim, marks, replays, cloud, gate: new GateBook(store, Date.now), live, watch,
    spotCheck: () => Math.random() < SPOT_SHARE };

  async function serve(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://local');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS).end();
      return;
    }
    // the operator's numbers page: it holds no data, it asks for the admin key and reads /v1/stats
    if (req.method === 'GET' && url.pathname === '/dash') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY',
        'referrer-policy': 'no-referrer' }).end(pages.dash);
      return;
    }
    // the game's privacy policy, linked from its settings and the consent card (en, or zh by ?lang= or
    // the browser), the corgi's under its own name by ?g=corgi
    if (req.method === 'GET' && url.pathname === '/privacy') {
      const lang = pageLang(url.searchParams, req.headers['accept-language']);
      const page = privacyPage(lang === 'zh' ? pages.privacyZh : pages.privacyEn, lang, pageGame(url.searchParams));
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600',
        'referrer-policy': 'no-referrer' }).end(page);
      return;
    }
    // the caller's rate is charged before its body is read, and big bodies are read a few at a time
    const method = req.method ?? 'GET';
    const ip = ipOf(req);
    const rate = rateOf(method, url.pathname);
    if (rate && !limiter.allow(rate, ip)) {
      res.writeHead(429, { ...CORS, connection: 'close' }).end();
      return;
    }
    const limit = maxBody(url.pathname);
    const big = method === 'POST' && limit > MAX_BODY;
    if (big && !bigReads.take()) {
      res.writeHead(503, { ...CORS, 'retry-after': '5', connection: 'close' }).end();
      return;
    }
    let body: unknown;
    try {
      body = method === 'POST' ? await readBody(req, limit) : undefined;
    } catch (err) {
      res.writeHead((err as Error).message === 'too slow' ? 408 : 413, { ...CORS, connection: 'close' }).end();
      return;
    } finally {
      if (big) bigReads.give();
    }
    const headers = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
    const reply = await route({ method, path: url.pathname, query: url.searchParams, headers, body, ip, rated: true }, deps);
    if (reply.body === undefined) res.writeHead(reply.status, CORS).end();
    else {
      // replays and boards with their pick timelines are big and compress well
      const json = JSON.stringify(reply.body);
      const zip = json.length > GZIP_FROM && takesGzip(req.headers['accept-encoding']);
      const head = { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'accept-encoding' };
      if (zip) {
        const packed = await gzipAsync(json);
        res.writeHead(reply.status, { ...head, 'content-encoding': 'gzip' }).end(packed);
      } else res.writeHead(reply.status, head).end(json);
    }
  }

  function listener(req: IncomingMessage, res: ServerResponse): void {
    res.on('finish', () => watch.answered(res.statusCode));
    serve(req, res).catch((err) => {
      console.error('request failed', req.method, req.url, err);
      watch.failed(err);
      if (!res.headersSent) res.writeHead(500, CORS);
      res.end();
    });
  }

  return { store, replays, resim, kind: uri ? 'mongo' : 'memory', listener };
}
