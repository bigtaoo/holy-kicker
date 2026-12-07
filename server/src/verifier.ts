import type { Engines } from './engines';
import type { ReplayWire, RunEntry } from './protocol';
import { Resim, chapterConfig, rankedConfig, resimulate, type Verdict } from './resim';

// Who re-simulates a queued run (resimQueue.ts): a pool of worker threads in the server
// (resimPool.ts), so the API thread only waits for the verdict, or this thread itself in slices of
// ticks between other work (the tests, and a server built without the worker entry).

/** Which rules a run's config is read by: a challenge's (resim.ts rankedConfig) or a chapter board's (chapterConfig). */
export type ResimKind = 'challenge' | 'board';

export interface Verifier {
  /** How many runs it re-simulates at once. */
  readonly slots: number;
  /** The run's verdict; rejects when the verifier itself failed (the run stays pending). */
  verify(kind: ResimKind, replay: ReplayWire, run: RunEntry): Promise<Verdict>;
  close(): Promise<void>;
}

/** The engine `replay` was recorded on, and the run's verdict on it in one go (a worker's job). */
export async function verifyNow(engines: Engines, kind: ResimKind, replay: ReplayWire, run: RunEntry): Promise<Verdict> {
  return resimulate(replay, run, await engines(replay.engine), fitOf(kind));
}

const fitOf = (kind: ResimKind) => (kind === 'challenge' ? rankedConfig : chapterConfig);

/** Ticks stepped per turn of the event loop by the in-thread verifier (a few milliseconds of simulation). */
export const SLICE_TICKS = 300;

/** Re-simulates on this thread, a slice of ticks per turn, so other work runs between slices. */
export class SlicedVerifier implements Verifier {
  readonly slots = 1;

  constructor(
    private readonly engines: Engines,
    private readonly later: (fn: () => void) => void = setImmediate,
  ) {}

  async verify(kind: ResimKind, replay: ReplayWire, run: RunEntry): Promise<Verdict> {
    const resim = new Resim(replay, run, await this.engines(replay.engine), fitOf(kind));
    return new Promise((done) => {
      const turn = () => {
        const v = resim.step(SLICE_TICKS);
        if (v) done(v);
        else this.later(turn);
      };
      this.later(turn);
    });
  }

  async close(): Promise<void> {}
}
