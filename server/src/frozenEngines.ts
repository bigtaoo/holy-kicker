import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ReplayWire, RunEntry } from './protocol';
import { CURRENT_ENGINE, type EngineModule } from './resim';

// For the tests: the old engines the server bundle carries (server/build.mjs puts the
// OLD_ENGINE_COUNT versions before the current one into oldEngines.ts, from git), as frozen copies
// in fixtures/engines/ (freeze.mjs), with the runs the bot recorded on each.

const FIXTURES = new URL('../fixtures/engines/', import.meta.url);

/** The versions the bundle carries, newest first, as server/build.mjs counts them. */
export function bundledOldVersions(): number[] {
  const count = Number(/const OLD_ENGINE_COUNT = (\d+)/.exec(readFileSync(new URL('../build.mjs', import.meta.url), 'utf8'))?.[1]);
  const now = CURRENT_ENGINE.ENGINE_VERSION;
  return Array.from({ length: count }, (_, i) => now - 1 - i).filter((v) => v > 0);
}

/** The frozen engine of version `v`, as a file path. */
export const frozenFile = (v: number): string => fileURLToPath(new URL(`e${v}.mjs`, FIXTURES));

/** What server/build.mjs writes in place of the empty oldEngines.ts, with the frozen engines that are there. */
export function frozenEngines(): Record<number, () => Promise<EngineModule>> {
  const out: Record<number, () => Promise<EngineModule>> = {};
  for (const v of bundledOldVersions()) {
    if (existsSync(frozenFile(v))) out[v] = () => import(/* @vite-ignore */ new URL(`e${v}.mjs`, FIXTURES).href) as Promise<EngineModule>;
  }
  return out;
}

export interface Recorded {
  name: string;
  run: RunEntry;
  replay: ReplayWire;
}

/** The runs recorded on engine `v`, as clients send them; none when it is not frozen. */
export function frozenRuns(v: number): Recorded[] {
  const file = new URL(`e${v}.runs.json`, FIXTURES);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Recorded[]) : [];
}
