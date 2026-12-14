import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { PACKED } from '@hk/engine/replay';
import { describe, expect, it, vi } from 'vitest';
import { openApp } from './app';
import { KNOWN_ENGINES, engineFor } from './engines';
import type { BoardReply, ReplayWire } from './protocol';
import { CURRENT_ENGINE, chapterConfig, resimulate, type EngineModule } from './resim';
import { bundledOldVersions, frozenFile, frozenRuns } from './frozenEngines';
import { verifyNow } from './verifier';

// The old engines the server bundle carries (server/build.mjs puts the OLD_ENGINE_COUNT before the
// current one into oldEngines.ts, from git), here as frozen copies of the same engines
// (fixtures/engines/freeze.mjs) with runs the bot recorded on each: every run re-simulates on the
// engine it names and passes, and a run changed by one byte is refused.

// what server/build.mjs writes in place of the empty oldEngines.ts, with the frozen engines
vi.mock('./oldEngines', async () => ({ OLD_ENGINES: (await import('./frozenEngines')).frozenEngines() }));

const VERSIONS = bundledOldVersions();
const runsOf = frozenRuns;

/**
 * The replay with one byte of it changed: the high byte of the direction of the first move
 * command `at` (a fraction) of the way in, turned a quarter turn (engine/replay.ts packCommands:
 * tick, owner, moveBrad, moveMag, flags per command).
 */
function oneByteOff(r: ReplayWire, at: number): ReplayWire {
  const cmds = [...r.cmds];
  let i = Math.floor((cmds.length / PACKED) * at) * PACKED;
  while (i + PACKED <= cmds.length && cmds[i + 3] === 0) i += PACKED;
  expect(i + PACKED).toBeLessThanOrEqual(cmds.length);
  cmds[i + 2] ^= 0x4000;
  return { ...r, cmds };
}

describe('the frozen old engines', () => {
  it('cover every version the bundle carries', () => {
    expect(VERSIONS.length).toBeGreaterThan(0);
    for (const v of VERSIONS) {
      const missing = `engine ${v} is not frozen: run node server/fixtures/engines/freeze.mjs`;
      expect(existsSync(frozenFile(v)), missing).toBe(true);
      expect(runsOf(v).length, missing).toBeGreaterThan(0);
    }
    expect(KNOWN_ENGINES[0]).toBe(CURRENT_ENGINE.ENGINE_VERSION);
    expect([...KNOWN_ENGINES.slice(1)].sort((x, y) => y - x)).toEqual(VERSIONS);
  });

  it.each(VERSIONS)('engine %i: verifies each run recorded on it, and refuses each changed by a byte', async (v) => {
    const E = await engineFor(v);
    expect(E?.ENGINE_VERSION).toBe(v);
    for (const { name, run, replay } of runsOf(v)) {
      expect(replay.engine, name).toBe(v);
      const verdict = await verifyNow(engineFor, 'board', replay, run);
      expect(verdict.ok, `${name}: ${JSON.stringify(verdict)}`).toBe(true);
      for (const at of [1 / 4, 1 / 2, 3 / 4])
        expect((await verifyNow(engineFor, 'board', oneByteOff(replay, at), run)).ok, `${name} at ${at}`).toBe(false);
      expect(await verifyNow(engineFor, 'board', { ...replay, hash: replay.hash ^ 1 }, run)).toEqual({ ok: false, why: 'hash' });
      // the result sent with it, a wave higher
      expect((await verifyNow(engineFor, 'board', replay, { ...run, wave: run.wave + 1 })).ok).toBe(false);
    }
  });

  it('play each run on the engine it names, not a neighbour', async () => {
    const newest = Math.max(...VERSIONS);
    const runs = runsOf(newest);
    // a neighbour plays at least one recorded run differently: the current engine or the version before,
    // unless a bump only changed what these short runs never reach (61's night bosses, chapters 6 to 9;
    // 66's act moves from act 2; 67's variety, off without RunConfig.variety), so 65 to 67 play alike
    const differs = async (v: number) => {
      const E = (await engineFor(v)) as EngineModule;
      return runs.some(({ run, replay }) => !resimulate({ ...replay, engine: v }, run, E, chapterConfig).ok);
    };
    const current = CURRENT_ENGINE.ENGINE_VERSION;
    expect(current).toBeGreaterThan(newest);
    const near = [current, ...VERSIONS.filter((v) => v < newest).sort((x, y) => y - x)];
    let nearest: number | undefined;
    for (const v of near)
      if (await differs(v)) {
        nearest = v;
        break;
      }
    expect(nearest).toBeGreaterThanOrEqual(newest - 2);
    // a version the server has none of is refused as such
    expect(await verifyNow(engineFor, 'board', { ...runs[0].replay, engine: Math.min(...VERSIONS) - 1 }, runs[0].run)).toEqual({ ok: false,
      why: 'engine' });
  });

  it('reach the boards through the API, re-simulated on their own engine', async () => {
    const app = await openApp({}, { dash: '', privacyEn: '', privacyZh: '' }, () => {});
    const server = createServer(app.listener);
    try {
      await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
      const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      for (const v of VERSIONS) {
        const { run, replay } = runsOf(v).find((r) => r.name === 'chapter4')!;
        const install = `frozen${String(v).padStart(6, '0')}`;
        expect((await fetch(`${url}/v1/runs`, { method: 'POST', body: JSON.stringify({ ...run, install, replay }) })).status).toBe(200);
        await app.resim.idle();
        const board = (await (await fetch(`${url}/v1/boards/c4`, { headers: { 'x-hk-install': install } })).json()) as BoardReply;
        expect(board.mine?.wave, `engine ${v}`).toBe(run.wave);
      }
    } finally {
      await new Promise((done) => server.close(done));
      await app.resim.close();
      await app.store.close();
    }
  });
});
