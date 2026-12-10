import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engineDir } from '../../build/engines.mjs';
import { bundledOldVersions, frozenRuns } from './frozenEngines';
import { chapterConfig, resimulate, type EngineModule } from './resim';

// The old engines as the server bundle really takes them: each version's engine/ from git
// (build/engines.mjs engineDir, what server/build.mjs puts in place of oldEngines.ts), not the
// frozen copies oldEngines.test.ts plays on. Every run frozen on a version must re-simulate on
// that version's sources to the hash it was recorded with, so a wrong commit for a version (a
// bump the log misreads, an ENDS entry gone stale) fails here and not on the live boards.
// A shallow clone (the check job in CI) has no old commits: the test is skipped with a warning,
// or fails under HK_OLD_ENGINES_STRICT (the deploy job, which fetches the whole history).

function dirOf(v: number): string | null {
  try {
    return engineDir(v);
  } catch (err) {
    console.warn(`engine ${v}: ${(err as Error).message}`);
    return null;
  }
}

const VERSIONS = bundledOldVersions().map((v) => ({ v, dir: dirOf(v) }));
const strict = Boolean(process.env.HK_OLD_ENGINES_STRICT);

describe('the old engines from git', () => {
  for (const { v, dir } of VERSIONS) {
    if (!dir && !strict) console.warn(`engine ${v} is not in git (a shallow clone?): its re-simulation from source is skipped`);
    it.skipIf(!dir && !strict)(`engine ${v}: re-simulates every run frozen on it to its recorded hash`, async () => {
      expect(dir, `engine ${v} is not in git: fetch the whole history`).toBeTruthy();
      const E = (await import(/* @vite-ignore */ pathToFileURL(join(dir!, 'index.ts')).href)) as EngineModule;
      expect(E.ENGINE_VERSION).toBe(v);
      const runs = frozenRuns(v);
      expect(runs.length, `engine ${v} is not frozen: run node server/fixtures/engines/freeze.mjs`).toBeGreaterThan(0);
      for (const { name, run, replay } of runs) {
        const verdict = resimulate(replay, run, E, chapterConfig);
        expect(verdict.ok, `${name}: ${JSON.stringify(verdict)}`).toBe(true);
        // and one hash off is refused: the hash is what it checked
        expect(resimulate({ ...replay, hash: replay.hash ^ 1 }, run, E, chapterConfig)).toEqual({ ok: false, why: 'hash' });
      }
    });
  }
});
