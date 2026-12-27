import { restoreState, takeSnapshot, type Snapshot } from '@hk/engine';
import { RUN_KEY, type SavedRun } from './resume';
import type { KeyValueStore } from './saveStore';

// Writing and reading the run left unfinished (resume.ts) as the engine's snapshot
// (engine/snapshot.ts): in the run's chunk with the engine, off the first screen.

interface Stored {
  snap: Snapshot;
  freeRevives: number;
  kills: number;
  elites?: number;
  bosses?: number;
}

export function keepRun(kv: KeyValueStore, run: SavedRun): void {
  const stored: Stored = { snap: takeSnapshot(run.state), freeRevives: run.freeRevives, kills: run.kills, elites: run.elites,
    bosses: run.bosses };
  kv.setItem(RUN_KEY, JSON.stringify(stored));
}

/** The kept run, or null: none, unreadable, or from another engine version. */
export function loadRun(kv: KeyValueStore): SavedRun | null {
  const text = kv.getItem(RUN_KEY);
  if (!text) return null;
  try {
    const raw = JSON.parse(text) as Partial<Stored> | null;
    if (!raw?.snap) return null;
    const state = restoreState(raw.snap);
    // only a chapter's or a stage's run with its one hero is kept
    if (!state || !(state.config?.waves > 0) || state.players?.length !== 1 || !(state.wave >= 1)) return null;
    return { state, freeRevives: count(raw.freeRevives), kills: count(raw.kills), elites: count(raw.elites), bosses: count(raw.bosses) };
  } catch {
    return null;
  }
}

function count(v: unknown): number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : 0;
}
