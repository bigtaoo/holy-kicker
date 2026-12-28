import { Worker, type ResourceLimits } from 'node:worker_threads';
import type { ReplayWire, RunEntry } from './protocol';
import type { Verdict } from './resim';
import { RESIM_ROLE, type ResimAnswer, type ResimJob, type ResimReady } from './resimWorker';
import type { ResimKind, Verifier } from './verifier';

// The re-simulation workers: a few threads running the server's bundle as resimWorker.ts, each
// stepping one run at a time, so the API thread never steps a replay itself. A worker posts
// `ready` once it listens. One that dies after that (out of its memory, a crash) or takes past
// the timeout is ended and replaced, and its run's verify rejects: the queue tries that run again
// a few times, then refuses it (resimQueue.ts). One that dies before it is ready never ran the
// run, so the pool hands the run to a fresh worker itself; after MAX_START_FAILURES such deaths in
// a row (a bad bundle, no memory for a thread) it stops starting workers, logs it once, and
// verifies on the fallback (the API thread, in slices) until the server restarts.

/** A worker's heap: the engine's state is a few MB; the cap keeps a bad replay from taking the box's memory. */
const WORKER_LIMITS: ResourceLimits = { maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 16 };

/** The longest a run's re-simulation may take before its worker is replaced (the longest real run takes seconds). */
const VERIFY_TIMEOUT_MS = 120_000;

/** The longest a new worker may take to post `ready`. */
const START_TIMEOUT_MS = 30_000;

/** Workers in a row that die before they are ready, after which the pool verifies on its fallback. */
export const MAX_START_FAILURES = 3;

const CLOSED = 'the re-simulation pool is closed';

/** A worker died before it was ready: the run never ran, so the pool tries it on another. */
class StartFailure extends Error {}

interface Job {
  id: number;
  done: (v: Verdict) => void;
  fail: (err: Error) => void;
  timer: NodeJS.Timeout | null;
}

interface Slot {
  worker: Worker;
  ready: boolean;
  started: NodeJS.Timeout | null;
  job: Job | null;
}

export class ResimPool implements Verifier {
  private readonly free: Slot[] = [];
  private readonly all = new Set<Slot>();
  private readonly waiting: (() => void)[] = [];
  private ids = 0;
  private closed = false;
  /** Workers in a row that died before they were ready. */
  private startFailures = 0;
  private broken = false;

  private readonly script: URL | string;

  /**
   * `script`: the module a worker runs (the server's bundle): a path, or a file URL, as a URL or
   * its text (`import.meta.url`, which `new Worker` refuses as a string); `slots` workers, started as they
   * are first needed; `fallback`: who verifies once workers cannot start.
   */
  constructor(
    script: URL | string,
    private readonly fallback: Verifier,
    readonly slots = 1,
    private readonly log: (line: string) => void = () => {},
    private readonly timeoutMs = VERIFY_TIMEOUT_MS,
    private readonly limits: ResourceLimits = WORKER_LIMITS,
    private readonly startTimeoutMs = START_TIMEOUT_MS,
  ) {
    this.script = typeof script === 'string' && script.startsWith('file:') ? new URL(script) : script;
  }

  async verify(kind: ResimKind, replay: ReplayWire, run: RunEntry): Promise<Verdict> {
    for (;;) {
      const slot = await this.take();
      // closed while take() handed the slot over
      if (this.closed) throw new Error(CLOSED);
      if (!slot) return this.fallback.verify(kind, replay, run);
      try {
        return await this.send(slot, kind, replay, run);
      } catch (err) {
        if (!(err instanceof StartFailure) || this.closed) throw err;
      } finally {
        if (this.all.has(slot)) this.give(slot);
      }
    }
  }

  /** Ends the workers; a run they were on, or waiting for one, rejects (the queue leaves it pending). */
  async close(): Promise<void> {
    this.closed = true;
    const slots = [...this.all];
    this.all.clear();
    this.free.length = 0;
    const err = new Error(CLOSED);
    for (const slot of slots) {
      if (slot.started) clearTimeout(slot.started);
      const job = slot.job;
      slot.job = null;
      if (job) {
        if (job.timer) clearTimeout(job.timer);
        job.fail(err);
      }
    }
    for (const wake of this.waiting.splice(0)) wake();
    await Promise.all([...slots.map((s) => s.worker.terminate()), this.fallback.close()]);
  }

  private send(slot: Slot, kind: ResimKind, replay: ReplayWire, run: RunEntry): Promise<Verdict> {
    const id = ++this.ids;
    return new Promise<Verdict>((done, fail) => {
      slot.job = { id, done, fail, timer: null };
      // the clock runs from when the worker can step the run, not while it starts
      if (slot.ready) this.arm(slot);
      slot.worker.postMessage({ id, kind, replay, run } satisfies ResimJob);
    });
  }

  private arm(slot: Slot): void {
    const job = slot.job!;
    job.timer = setTimeout(() => this.lose(slot, new Error(`no verdict in ${this.timeoutMs} ms`)), this.timeoutMs);
  }

  /** A free worker, started if the pool has room, else the next one given back; null once the pool is broken. */
  private async take(): Promise<Slot | null> {
    for (;;) {
      if (this.closed) throw new Error(CLOSED);
      if (this.broken) return null;
      const room = this.all.size < this.slots;
      const slot = this.free.pop() ?? (room ? this.spawn() : null);
      if (slot) return slot;
      // the thread could not even be made: try again, or go to the fallback once that is too often
      if (room) continue;
      await new Promise<void>((r) => this.waiting.push(r));
    }
  }

  private give(slot: Slot): void {
    slot.job = null;
    this.free.push(slot);
    this.waiting.shift()?.();
  }

  /** A new worker, or null (counted as a failed start) when Node makes no thread of the script. */
  private spawn(): Slot | null {
    let worker: Worker;
    try {
      worker = new Worker(this.script, { workerData: { role: RESIM_ROLE }, resourceLimits: this.limits });
    } catch (err) {
      this.log(`resim worker not made: ${err instanceof Error ? err.message : String(err)}`);
      this.failedStart();
      return null;
    }
    const slot: Slot = { worker, ready: false, started: null, job: null };
    slot.started = setTimeout(() => this.lose(slot, new Error(`not ready in ${this.startTimeoutMs} ms`)), this.startTimeoutMs);
    this.all.add(slot);
    worker.unref();
    worker.on('message', (a: ResimAnswer | ResimReady) => {
      if ('ready' in a) return this.ready(slot);
      const job = slot.job;
      if (!job || job.id !== a.id) return;
      if (job.timer) clearTimeout(job.timer);
      slot.job = null;
      if ('verdict' in a) job.done(a.verdict);
      else job.fail(new Error(a.error));
    });
    worker.on('error', (err) => this.lose(slot, err));
    worker.on('exit', (code) => this.lose(slot, new Error(`re-simulation worker exited (${code})`)));
    return slot;
  }

  private ready(slot: Slot): void {
    if (slot.ready || !this.all.has(slot)) return;
    slot.ready = true;
    if (slot.started) clearTimeout(slot.started);
    slot.started = null;
    this.startFailures = 0;
    if (slot.job) this.arm(slot);
  }

  /** Counts a worker that never got ready; after MAX_START_FAILURES in a row the pool stops starting them. */
  private failedStart(): void {
    if (++this.startFailures < MAX_START_FAILURES || this.broken) return;
    this.broken = true;
    this.log(`resim workers failed to start ${this.startFailures} times in a row: re-simulating on the API thread until a restart`);
    // the runs waiting for a worker go to the fallback
    for (const wake of this.waiting.splice(0)) wake();
  }

  /** Ends a worker that failed or ran too long: its job fails, and a new worker takes its place when needed. */
  private lose(slot: Slot, err: Error): void {
    if (!this.all.delete(slot)) return;
    const i = this.free.indexOf(slot);
    if (i >= 0) this.free.splice(i, 1);
    if (slot.started) clearTimeout(slot.started);
    if (!this.closed) this.log(`resim worker lost${slot.ready ? '' : ' before it was ready'}: ${err.message}`);
    if (!slot.ready && !this.closed) this.failedStart();
    const job = slot.job;
    slot.job = null;
    if (job) {
      if (job.timer) clearTimeout(job.timer);
      job.fail(slot.ready ? err : new StartFailure(err.message));
    }
    void slot.worker.terminate();
    // a waiter may start the replacement, or (broken) go to the fallback
    if (this.broken) { for (const wake of this.waiting.splice(0)) wake(); }
    else this.waiting.shift()?.();
  }
}
