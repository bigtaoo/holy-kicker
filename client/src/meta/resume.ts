import type { SimState } from '@hk/engine';
import type { KeyValueStore } from './saveStore';

// A chapter run, or a stage of the save's path (docs/yard-design.md), the player left without finishing it
// (the game went to the background, the tab closed, the app was killed), kept so the next launch can offer to go on with it. It is
// the engine's snapshot (engine/snapshot.ts) plus what the shell counts beside the sim. It is
// written when the game goes to the background and at each wave start, and cleared as the run
// is settled; a game update that changes the engine version drops it. Writing and reading the
// snapshot takes the engine (runKeep.ts), so the first screen loads it only when a run was left.

export const RUN_KEY = 'hk.run';

export interface SavedRun {
  state: SimState;
  /** Free revives (training) the run had left. */
  freeRevives: number;
  /** Enemies, elites and bosses defeated so far, for the daily tasks. */
  kills: number;
  elites: number;
  bosses: number;
}

export function dropRun(kv: KeyValueStore): void {
  if (kv.getItem(RUN_KEY)) kv.setItem(RUN_KEY, '');
}

/** The kept run, or null (loadRun); the engine's snapshot code comes in only when one was kept. */
export async function loadLeftRun(kv: KeyValueStore): Promise<SavedRun | null> {
  if (!kv.getItem(RUN_KEY)) return null;
  const { loadRun } = await import('./runKeep');
  return loadRun(kv);
}
