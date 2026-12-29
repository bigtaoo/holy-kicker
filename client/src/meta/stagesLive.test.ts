import { ENGINE_VERSION } from '../engineVersion';
import { stageForm } from '@hk/protocol';
import { expect, it, vi } from 'vitest';
import { setSentBack, setStageChallenges, setStagesLive, stageChallenges, stagesLive } from './stagesLive';

// These hold with the release switch either way, so turning it is the one line it is meant to be.

/** The module as a release loads it: no `?stages` heard yet, not even the tests' own `false`. */
async function released() {
  vi.resetModules();
  vi.stubEnv('DEV', false);
  return import('./stagesLive');
}

it('hears ?stages in development only', async () => {
  setStagesLive(true);
  expect(stagesLive()).toBe(true);
  const release = await released();
  const ships = release.stagesLive();
  for (const asked of [true, false]) {
    release.setStagesLive(asked);
    expect(release.stagesLive()).toBe(ships);
  }
  vi.unstubAllEnvs();
});

it('goes back to the open field while the operator says so, and comes back after', async () => {
  setStagesLive(true);
  setSentBack(true);
  expect(stagesLive()).toBe(false);
  setSentBack(false);
  expect(stagesLive()).toBe(true);
  const release = await released();
  const ships = release.stagesLive();
  release.setSentBack(true);
  expect(release.stagesLive()).toBe(false);
  release.setSentBack(false);
  expect(release.stagesLive()).toBe(ships);
  vi.unstubAllEnvs();
});

it("leaves the challenges' form to the engine: one form for all who share a board, sent back or not", () => {
  const form = stageForm(ENGINE_VERSION, ENGINE_VERSION);
  setStageChallenges(null);
  for (const [live, back] of [[false, false], [true, false], [true, true]]) {
    setStagesLive(live);
    setSentBack(back);
    expect(stageChallenges()).toBe(form);
  }
});

it("takes the challenges' form from a test in development only", async () => {
  for (const asked of [true, false]) {
    setStageChallenges(asked);
    expect(stageChallenges()).toBe(asked);
  }
  const release = await released();
  const form = release.stageChallenges();
  release.setStageChallenges(!form);
  expect(release.stageChallenges()).toBe(form);
  vi.unstubAllEnvs();
});
