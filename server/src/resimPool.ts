import { Worker, type ResourceLimits } from 'node:worker_threads';
import type { ReplayWire, RunEntry } from './protocol';
import type { Verdict } from './resim';
import { RESIM_ROLE, type ResimAnswer, type ResimJob } from './resimWorker';
import type { ResimKind, Verifier } from './verifier';

// The re-simulation workers: a few threads running the server's bundle as resimWorker.ts, each
// stepping one run at a time, so the API thread never steps a replay itself. A worker that dies
// (out of its memory, a crash) or takes past the timeout is ended and replaced, and its run's
// verify rejects: the queue leaves that run pending for the next start, rather than refusing it.

/** A worker's heap: the engine's state is a few MB; the cap keeps a bad replay from taking the box's memory. */
export const WORKER_LIMITS: ResourceLimits = { maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 16 };

/** The longest a run's re-simulation may take before its worker is replaced (the longest real run takes seconds). */
export const VERIFY_TIMEOUT_MS = 120_000;

interface Slot {
  worker: Worker;
  job: { id: number; done: (v: Verdict) => void; fail: (err: Error) => void; timer: NodeJS.Timeout } | null;
}

export class ResimPool implements Verifier {
  private readonly free: Slot[] = [];
  private readonly all = new Set<Slot>();
  private readonly waiting: (() => void)[] = [];
  private ids = 0;
  private closed = false;

  /** `script`: the module a worker runs (the server's bundle); `slots` workers, started as they are first needed. */
  constructor(
    private readonly script: URL | string,
    readonly slots = 1,
    private readonly log: (line: string) => void = () => {},
    private readonly timeoutMs = VERIFY_TIMEOUT_MS,
    private readonly limits: ResourceLimits = WORKER_LIMITS,
  ) {}

  async verify(kind: ResimKind, replay: ReplayWire, run: RunEntry): Promise<Verdict> {
    const slot = await this.take();
    const id = ++this.ids;
    try {
      return await new Promise<Verdict>((done, fail) => {
        const timer = setTimeout(() => this.lose(slot, new Error(`no verdict in ${this.timeoutMs} ms`)), this.timeoutMs);
        slot.job = { id, done, fail, timer };
        slot.worker.postMessage({ id, kind, replay, run } satisfies ResimJob);
      });
    } finally {
      if (this.all.has(slot)) this.give(slot);
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    const slots = [...this.all];
    this.all.clear();
    this.free.length = 0;
    await Promise.all(slots.map((s) => s.worker.terminate()));
  }

  /** A free worker, started if the pool has room, else the next one given back. */
  private async take(): Promise<Slot> {
    for (;;) {
      if (this.closed) throw new Error('the re-simulation pool is closed');
      const slot = this.free.pop() ?? (this.all.size < this.slots ? this.spawn() : null);
      if (slot) return slot;
      await new Promise<void>((r) => this.waiting.push(r));
    }
  }

  private give(slot: Slot): void {
    slot.job = null;
    this.free.push(slot);
    this.waiting.shift()?.();
  }

  private spawn(): Slot {
    const worker = new Worker(this.script, { workerData: { role: RESIM_ROLE }, resourceLimits: this.limits });
    const slot: Slot = { worker, job: null };
    this.all.add(slot);
    worker.unref();
    worker.on('message', (a: ResimAnswer) => {
      const job = slot.job;
      if (!job || job.id !== a.id) return;
      clearTimeout(job.timer);
      slot.job = null;
      if ('verdict' in a) job.done(a.verdict);
      else job.fail(new Error(a.error));
    });
    worker.on('error', (err) => this.lose(slot, err));
    worker.on('exit', (code) => this.lose(slot, new Error(`re-simulation worker exited (${code})`)));
    return slot;
  }

  /** Ends a worker that failed or ran too long: its job fails, and a new worker takes its place when needed. */
  private lose(slot: Slot, err: Error): void {
    if (!this.all.delete(slot)) return;
    const i = this.free.indexOf(slot);
    if (i >= 0) this.free.splice(i, 1);
    if (!this.closed) this.log(`resim worker lost: ${err.message}`);
    const job = slot.job;
    slot.job = null;
    if (job) {
      clearTimeout(job.timer);
      job.fail(err);
    }
    void slot.worker.terminate();
    // a waiter may start the replacement
    this.waiting.shift()?.();
  }
}
