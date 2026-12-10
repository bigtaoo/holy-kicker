import { describe, expect, it, vi } from 'vitest';
import { RESIM_WORKERS, MAX_RESIM_WORKERS, resimWorkers } from './app';
import { engineFor } from './engines';
import type { ReplayWire, RunEntry } from './protocol';
import type { Verdict } from './resim';
import { MAX_TRIES, REREAD_RETRY_MS, ResimQueue } from './resimQueue';
import { MemoryStore } from './memoryStore';
import { playChapter } from './testPlay';
import { verifyNow, type ResimKind, type Verifier } from './verifier';

// The queue when its verifier fails rather than answering (a worker that dies on a run, or the
// pool closing under it), and how the server reads HK_RESIM_WORKERS.

const NOW = Date.parse('2026-10-22T09:30:00Z');
const PLAYED = playChapter();

/** A verifier failing its first `failures` calls, then verifying on this thread. */
function failing(failures: number): Verifier & { calls: number } {
  return {
    slots: 1,
    calls: 0,
    async verify(kind: ResimKind, replay: ReplayWire, run: RunEntry): Promise<Verdict> {
      if (++this.calls <= failures) throw new Error('worker exited (1)');
      return verifyNow(engineFor, kind, replay, run);
    },
    async close() {},
  };
}

async function queued(verifier: Verifier) {
  const store = new MemoryStore();
  const logs: string[] = [];
  await store.submitRun(PLAYED.run, 'tag1', PLAYED.replay, NOW);
  const resim = new ResimQueue(store, verifier, () => NOW, (l) => logs.push(l));
  await resim.start();
  return { store, logs, resim };
}

describe('a run its verifier fails on', () => {
  it('is queued again and enters the board once a try succeeds', async () => {
    const verifier = failing(MAX_TRIES - 1);
    const { store, logs, resim } = await queued(verifier);
    await resim.idle();
    expect(verifier.calls).toBe(MAX_TRIES);
    expect(logs.filter((l) => l.includes('queued again'))).toHaveLength(MAX_TRIES - 1);
    expect((await store.board('c1', 50, 'tag1')).mine?.rank).toBe(1);
    expect(store.reportList).toEqual([]);
  });

  it('is refused and reported with its replay after MAX_TRIES failures, not left to fail at every start', async () => {
    const verifier = failing(Infinity);
    const { store, logs, resim } = await queued(verifier);
    await resim.idle();
    expect(verifier.calls).toBe(MAX_TRIES);
    expect(logs.join('\n')).toContain(`failed on c1 ${MAX_TRIES} times`);
    expect(await store.pendingResims()).toEqual([]);
    expect((await store.board('c1', 50, 'tag1')).total).toBe(0);
    expect(store.reportList).toHaveLength(1);
    expect(store.reportList[0]).toMatchObject({ text: expect.stringContaining('(resim)'), replay: PLAYED.replay });
  });

  it('stays pending, uncounted, when the queue closes under it', async () => {
    let fail: (err: Error) => void = () => {};
    let called: () => void = () => {};
    const verifying = new Promise<void>((r) => (called = r));
    const verifier: Verifier = {
      slots: 1,
      verify: () => new Promise((_, reject) => ((fail = reject), called())),
      close: async () => fail(new Error('the re-simulation pool is closed')),
    };
    const { store, logs, resim } = await queued(verifier);
    await verifying;
    expect(resim.length).toBe(1);
    await resim.close();
    await resim.idle();
    expect(logs.join('\n')).toContain('stays pending');
    expect(await store.pendingResims()).toHaveLength(1);
    expect(store.reportList).toEqual([]);
    // nothing new starts once closed
    resim.push((await store.pendingResims())[0]);
    expect(resim.length).toBe(0);
  });
});

describe('runs pushed past the cap', () => {
  async function overflowing(tags: string[]) {
    const store = new MemoryStore();
    const logs: string[] = [];
    for (const tag of tags) await store.submitRun(PLAYED.run, tag, PLAYED.replay, NOW);
    // a cap of 1: the first run goes to the verifier, the second waits, the third is turned away
    const resim = new ResimQueue(store, failing(0), () => NOW, (l) => logs.push(l), setImmediate, 1);
    return { store, logs, resim };
  }

  it('stay pending and are read from the store again once the queue drains, not at the next restart', async () => {
    const { store, logs, resim } = await overflowing(['a', 'b', 'c', 'd']);
    await resim.start();
    await resim.idle();
    expect(logs.filter((l) => l.includes('resim queue full'))).toHaveLength(1);
    expect(logs.join('\n')).toContain('again after an overflow');
    expect(await store.pendingResims()).toEqual([]);
    expect((await store.board('c1', 50, null)).total).toBe(4);
  });

  it('are read again after a while when the store cannot be read', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const { store, logs, resim } = await overflowing(['a', 'b', 'c']);
      await resim.start();
      const read = store.pendingResims.bind(store);
      store.pendingResims = () => Promise.reject(new Error('store down'));
      await resim.idle();
      expect(logs.join('\n')).toContain('could not read pending runs');
      expect(await read()).toHaveLength(1);
      store.pendingResims = read;
      await vi.advanceTimersByTimeAsync(REREAD_RETRY_MS);
      await resim.idle();
      expect(await store.pendingResims()).toEqual([]);
      expect((await store.board('c1', 50, null)).total).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('are never queued twice when the store is read while they wait', async () => {
    const store = new MemoryStore();
    for (const tag of ['a', 'b']) await store.submitRun(PLAYED.run, tag, PLAYED.replay, NOW);
    const verifier = failing(0);
    const resim = new ResimQueue(store, verifier, () => NOW);
    await resim.start();
    await resim.start();
    await resim.idle();
    expect(verifier.calls).toBe(2);
  });
});

describe('HK_RESIM_WORKERS', () => {
  it('takes a whole number up to the cap, and logs anything else and keeps the default', () => {
    const logs: string[] = [];
    const read = (v: string | undefined) => resimWorkers(v, (l) => logs.push(l));
    expect(read(undefined)).toBe(RESIM_WORKERS);
    expect(read('')).toBe(RESIM_WORKERS);
    expect(read('0')).toBe(0);
    expect(read(' 2 ')).toBe(2);
    expect(read(String(MAX_RESIM_WORKERS))).toBe(MAX_RESIM_WORKERS);
    expect(logs).toEqual([]);
    for (const bad of ['two', '1.5', '-1', '1e3', '0x2', String(MAX_RESIM_WORKERS + 1)]) expect(read(bad)).toBe(RESIM_WORKERS);
    expect(logs).toHaveLength(6);
    expect(logs[0]).toContain('"two"');
  });
});
