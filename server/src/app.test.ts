import { randomBytes } from 'node:crypto';
import { createServer, get, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gunzipSync } from 'node:zlib';
import { MongoClient } from 'mongodb';
import { afterEach, describe, expect, it } from 'vitest';
import { openApp, type App } from './app';
import { MongoStore } from './mongoStore';
import { MemoryStore } from './memoryStore';

// index.ts's wiring, started as the process starts it but on a free port: the store chosen from the
// environment and the routes mounted behind the handler.

const PAGES = { dash: '<p>dash</p>', privacyEn: '<p>privacy</p>', privacyZh: '<p>隐私</p>' };
const quiet = () => {};
let server: Server | null = null;
let app: App | null = null;

afterEach(async () => {
  await new Promise((done) => (server ? server.close(done) : done(undefined)));
  await app?.store.close();
  server = app = null;
});

async function listen(env: NodeJS.ProcessEnv): Promise<string> {
  app = await openApp(env, PAGES, quiet);
  server = createServer(app.listener);
  await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** A GET read raw (fetch would ask for gzip itself and unpack it out of sight): its encoding and its body. */
function rawGet(url: string, headers: Record<string, string>): Promise<{ encoding?: string; body: Buffer }> {
  return new Promise((done, fail) => {
    get(url, { headers }, (res) => {
      const parts: Buffer[] = [];
      res.on('data', (part: Buffer) => parts.push(part));
      res.on('end', () => done({ encoding: res.headers['content-encoding'], body: Buffer.concat(parts) }));
    }).on('error', fail);
  });
}

describe('the server wiring', () => {
  it('keeps everything in memory without a Mongo, and answers the routes and its pages', async () => {
    const base = await listen({});
    expect(app!.kind).toBe('memory');
    expect(app!.store).toBeInstanceOf(MemoryStore);
    expect((await fetch(`${base}/v1/boards/c1`)).status).toBe(200);
    expect(await (await fetch(`${base}/dash`)).text()).toBe(PAGES.dash);
    const pre = await fetch(`${base}/v1/events`, { method: 'OPTIONS' });
    expect([pre.status, pre.headers.get('access-control-allow-origin')]).toEqual([204, '*']);
    // the admin routes answer 401 without HK_ADMIN_KEY
    expect((await fetch(`${base}/v1/stats`)).status).toBe(401);
    expect((await fetch(`${base}/nothing-here`)).status).toBe(404);
  });

  it("refuses a Mongo without the board tags' salt", async () => {
    await expect(openApp({ HK_MONGO_URI: 'mongodb://localhost:1' }, PAGES, quiet)).rejects.toThrow('HK_TAG_SALT');
  });

  it.skipIf(!process.env.HK_TEST_MONGO_URL)('opens the Mongo store from HK_MONGO_URI', async () => {
    const db = `hk_test_${randomBytes(6).toString('hex')}`;
    try {
      const base = await listen({ HK_MONGO_URI: process.env.HK_TEST_MONGO_URL, HK_MONGO_DB: db, HK_TAG_SALT: 'test' });
      expect(app!.kind).toBe('mongo');
      expect(app!.store).toBeInstanceOf(MongoStore);
      expect((await fetch(`${base}/v1/boards/c1`)).status).toBe(200);
    } finally {
      const client = await MongoClient.connect(process.env.HK_TEST_MONGO_URL!);
      await client.db(db).dropDatabase();
      await client.close();
    }
  });

  it('gzips a big reply for a client that takes gzip, and only for one', async () => {
    const base = await listen({ HK_ADMIN_KEY: 'key' });
    // a problem report whose replay alone is far over the 4 KB from which replies go gzipped
    const replay = { engine: 31, config: { seed: 5, waves: 50 }, wave: 1, cmds: Array.from({ length: 3000 }, (_, i) => i % 7), tick: 900,
      hash: 1 };
    const report = { install: 'install-0001', host: 'web', build: '0.0.1', locale: 'de', text: 'The boss got stuck', device: 'Mozilla/5.0',
      chapter: 1, wave: 12, replay };
    const sent = await fetch(`${base}/v1/reports`, { method: 'POST', body: JSON.stringify(report) });
    const { id } = (await sent.json()) as { id: string };
    const url = `${base}/v1/reports/${id}`;
    const admin = { authorization: 'Bearer key' };

    const zipped = await rawGet(url, { ...admin, 'accept-encoding': 'deflate, gzip;q=0.8' });
    expect(zipped.encoding).toBe('gzip');
    const whole = JSON.parse(gunzipSync(zipped.body).toString()) as { replay: { cmds: number[] } };
    expect(whole.replay.cmds).toEqual(replay.cmds);

    for (const headers of [admin, { ...admin, 'accept-encoding': 'identity' }, { ...admin, 'accept-encoding': 'xgzip' }, { ...admin,
      'accept-encoding': 'gzip;q=0' }]) {
      const plain = await rawGet(url, headers);
      expect(plain.encoding).toBeUndefined();
      expect((JSON.parse(plain.body.toString()) as { replay: { cmds: number[] } }).replay.cmds).toEqual(replay.cmds);
    }
  });

  it('counts every answer for the alert job behind the admin key', async () => {
    const base = await listen({ HK_ADMIN_KEY: 'key' });
    await fetch(`${base}/v1/nothing`);
    expect((await fetch(`${base}/v1/admin/watch`)).status).toBe(401);
    const report = (await (await fetch(`${base}/v1/admin/watch`, { headers: { authorization: 'Bearer key' } })).json()) as {
      minutes: { n: number; fiveXx: number }[];
      alerts: unknown[];
    };
    expect(report.minutes.reduce((s, m) => s + m.n, 0)).toBe(2);
    expect(report.alerts).toEqual([]);
  });
});
