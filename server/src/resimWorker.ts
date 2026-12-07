import { parentPort, workerData, type MessagePort } from 'node:worker_threads';
import { engineFor, type Engines } from './engines';
import type { ReplayWire, RunEntry } from './protocol';
import type { Verdict } from './resim';
import { verifyNow, type ResimKind } from './verifier';

// A re-simulation worker thread (resimPool.ts): the server's own bundle started again in a worker
// (index.ts), which answers each job the pool posts with its verdict, one at a time.

/** The workerData that starts the bundle as a re-simulation worker rather than the server. */
export const RESIM_ROLE = 'resim';

export interface ResimJob {
  id: number;
  kind: ResimKind;
  replay: ReplayWire;
  run: RunEntry;
}

export type ResimAnswer = { id: number; verdict: Verdict } | { id: number; error: string };

/** What a worker posts once it is up and listening, before any answer (resimPool.ts tells a start failure by it). */
export interface ResimReady {
  ready: true;
}

/** Whether this thread was started as a re-simulation worker. */
export function isResimWorker(): boolean {
  return parentPort !== null && (workerData as { role?: unknown } | null)?.role === RESIM_ROLE;
}

/** Answers the jobs posted to `port`. */
export function serveResims(port: MessagePort = parentPort as MessagePort, engines: Engines = engineFor): void {
  port.on('message', (job: ResimJob) => {
    verifyNow(engines, job.kind, job.replay, job.run).then(
      (verdict) => port.postMessage({ id: job.id, verdict } satisfies ResimAnswer),
      (err) => port.postMessage({ id: job.id, error: String(err) } satisfies ResimAnswer),
    );
  });
  port.postMessage({ ready: true } satisfies ResimReady);
}
