import type { Engines } from './engines';
import type { Verdict } from './resim';
import type { ResimLoad, ResimRef, Store } from './store';
import { SlicedVerifier, type Verifier } from './verifier';

// The re-simulation queue: challenge runs and chapter-board bests kept pending wait here and are
// handed to a verifier (verifier.ts): in the server a pool of worker threads (resimPool.ts), so
// the API thread keeps answering while a long run replays; in the tests this thread, in slices.
// The queue holds only references: a run's replay is read from the store at its turn, so memory
// stays flat however many wait. A verdict settles the run in the store; a mismatch is also kept as
// a problem report with the replay, for the operator (it may be a determinism bug, not a cheat). A
// run with no engine here to check it on (engines.ts) is kept aside `stale` instead, neither
// deleted nor reported. One the verifier failed on (its worker died or ran out of time) is queued
// again, up to MAX_TRIES in this process; a run that kills its worker every time is then refused
// and reported like a mismatch (`why` 'resim'), so it cannot take a worker down at every start.
// While the queue closes, a failure is not counted: the run stays pending. The queue lives in the
// process: after a restart, start() queues the store's pending runs again. A run pushed past
// QUEUE_CAP stays pending in the store; once the queue has drained it reads the store's pending
// runs again (and every REREAD_RETRY_MS while that read fails), so an overflow waits for room, not
// for a restart.

export { SLICE_TICKS } from './verifier';

/** References queued at most; a run past it stays pending in the store until the queue drains. */
export const QUEUE_CAP = 10_000;

/** How long after a failed read of the store's pending runs (after an overflow) it is tried again. */
export const REREAD_RETRY_MS = 60_000;

/** Verifier failures one run may have in this process before it is refused. */
export const MAX_TRIES = 3;

const refKey = (ref: ResimRef): string => `${ref.kind}/${ref.board}/${ref.tag}/${ref.at}`;

export class ResimQueue {
  private readonly jobs: ResimRef[] = [];
  /** Runs queued or being verified (refKey), so a read of the store never queues one twice. */
  private readonly queued = new Set<string>();
  private busy = 0;
  /** A run was turned away at the cap: read the store again once the queue drains. */
  private overflow = false;
  /** A read of the store's pending runs after an overflow is under way. */
  private reading = false;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private waiters: (() => void)[] = [];
  private readonly verifier: Verifier;
  /** Verifier failures so far, by run (refKey). */
  private readonly tries = new Map<string, number>();
  private closed = false;

  /** `check`: the verifier, or the engines for one on this thread (stepping a slice per `later`). */
  constructor(
    private readonly store: Store,
    check: Engines | Verifier,
    private readonly now: () => number,
    private readonly log: (line: string) => void = () => {},
    later: (fn: () => void) => void = setImmediate,
    private readonly cap = QUEUE_CAP,
  ) {
    this.verifier = typeof check === 'function' ? new SlicedVerifier(check, later) : check;
  }

  /** Queues the runs the store still has pending (call once at startup). */
  async start(): Promise<void> {
    for (const ref of await this.store.pendingResims()) this.push(ref);
  }

  push(ref: ResimRef): void {
    const key = refKey(ref);
    if (this.closed || this.queued.has(key)) return;
    if (this.jobs.length >= this.cap) {
      if (!this.overflow) this.log(`resim queue full: ${ref.kind} ${ref.board} and later runs wait until it drains`);
      this.overflow = true;
      return;
    }
    this.queued.add(key);
    this.jobs.push(ref);
    this.fill();
  }

  /** After an overflow, queues the store's pending runs again (the queue has drained). */
  private async reread(): Promise<void> {
    this.overflow = false;
    this.reading = true;
    let refs: ResimRef[];
    try {
      refs = await this.store.pendingResims();
    } catch (err) {
      this.reading = false;
      this.overflow = true;
      this.log(`resim queue could not read pending runs, tries again in ${REREAD_RETRY_MS / 1000} s: ${String(err)}`);
      this.retry ??= setTimeout(() => {
        this.retry = null;
        if (this.overflow && this.length === 0 && !this.closed) void this.reread();
      }, REREAD_RETRY_MS);
      this.retry.unref?.();
      return this.wake();
    }
    this.reading = false;
    this.log(`resim queue read ${refs.length} pending run${refs.length === 1 ? '' : 's'} again after an overflow`);
    for (const ref of refs) this.push(ref);
    this.wake();
  }

  /** Resolves idle() once nothing is queued or being verified. */
  private wake(): void {
    if (this.length === 0 && !this.reading) { for (const w of this.waiters.splice(0)) w(); }
  }

  get length(): number {
    return this.jobs.length + this.busy;
  }

  /** Resolves once the queue is empty (the tests). */
  idle(): Promise<void> {
    return this.length === 0 && !this.reading ? Promise.resolve() : new Promise((r) => this.waiters.push(r));
  }

  /** Starts queued runs while the verifier has room. */
  private fill(): void {
    while (!this.closed && this.busy < this.verifier.slots && this.jobs.length > 0) {
      const ref = this.jobs.shift()!;
      this.busy++;
      void this.take(ref).then((again) => {
        if (again && !this.closed) this.jobs.push(ref);
        else this.queued.delete(refKey(ref));
      }).finally(() => {
        this.busy--;
        this.fill();
        if (this.length > 0) return;
        if (this.overflow && !this.closed) return void this.reread();
        this.wake();
      });
    }
  }

  /** Verifies and settles one run; true when it is to be queued again (its verifier failed). */
  private async take(ref: ResimRef): Promise<boolean> {
    let job: ResimLoad | null;
    try {
      job = await this.store.resimJob(ref);
    } catch (err) {
      this.log(`resim load failed on ${ref.board}: ${String(err)}`);
      return false;
    }
    if (!job) return false;
    let v: Verdict;
    try {
      v = await this.verifier.verify(ref.kind, job.replay, job.run);
    } catch (err) {
      if (this.closed) {
        this.log(`resim stopped on ${ref.board}, the run stays pending: ${String(err)}`);
        return false;
      }
      const key = refKey(ref);
      const tries = (this.tries.get(key) ?? 0) + 1;
      if (tries < MAX_TRIES) {
        this.tries.set(key, tries);
        this.log(`resim failed on ${ref.board} (try ${tries} of ${MAX_TRIES}), queued again: ${String(err)}`);
        return true;
      }
      this.tries.delete(key);
      this.log(`resim failed on ${ref.board} ${tries} times: ${String(err)}`);
      v = { ok: false, why: 'resim' };
    }
    this.tries.delete(refKey(ref));
    await this.settle(ref, job, v);
    return false;
  }

  private async settle(ref: ResimRef, job: ResimLoad, v: Verdict): Promise<void> {
    const stale = !v.ok && v.why === 'engine';
    try {
      if (ref.kind === 'challenge')
        await this.store.settleChallengeRun(ref.board, ref.tag, ref.at, v.ok ? v.picks : stale ? 'stale' : null);
      else await this.store.settleBoardRun(ref.board, ref.tag, ref.at, stale ? 'stale' : v.ok);
      if (v.ok) return;
      if (stale) return this.log(`${ref.kind} run on ${ref.board} kept aside: no engine ${job.replay.engine} here`);
      this.log(`${ref.kind} run refused on ${ref.board}: ${v.why}`);
      const r = job.run;
      await this.store.addReport({
        install: r.install,
        host: r.host,
        build: r.build,
        locale: '',
        text: `${job.what}: re-simulation refused the run (${v.why})`,
        device: 'server re-simulation',
        chapter: r.chapter,
        wave: r.wave,
        replay: job.replay,
      }, this.now());
    } catch (err) {
      this.log(`${ref.kind} settle failed on ${ref.board}: ${String(err)}`);
    }
  }

  /** Stops the verifier (its workers); runs not settled yet stay pending in the store. */
  close(): Promise<void> {
    this.closed = true;
    this.jobs.length = 0;
    this.queued.clear();
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    if (this.busy === 0) { for (const w of this.waiters.splice(0)) w(); }
    return this.verifier.close();
  }
}
