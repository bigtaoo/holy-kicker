import { describe, expect, it } from 'vitest';
import { ENDLESS } from '@hk/engine';
import { LIMITS, runBoard, runScore, type BoardReply } from './protocol';
import { CURRENT_ENGINE, chapterConfig, rankedConfig, resimulate, type EngineModule } from './resim';
import { engineFor } from './engines';
import { ResimQueue } from './resimQueue';
import { route, type Deps, type Req } from './routes';
import { checkRun, wireOk } from './rules';
import { boardsOf } from './stats';
import { MemoryStore } from './memoryStore';
import { INSTALL, playArena, playEndless } from './testPlay';

// The endless yard's board (docs/yard.md "The endless yard"): the arena's rules on another field, and a board of its own.

const NOW = Date.parse('2026-12-28T09:30:00Z');
const YARD = playEndless();
const { run: RUN, replay: REPLAY } = YARD;

function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Req {
  return { method, path, query: new URLSearchParams(), headers, body, ip: '1.2.3.4' };
}

describe('an endless yard run', () => {
  it("has a board of its own per game, not the arena's", () => {
    expect(runBoard(RUN)).toBe('endless');
    expect(runBoard({ ...RUN, game: 'corgi' })).toBe('endless-corgi');
    expect(runBoard(playArena(300).run)).toBe('arena');
  });

  it('ranks by waves, then the longer survived', () => {
    const at = (wave: number, tenths: number) => runScore({ won: false, wave, tenths, endless: true });
    expect(at(12, 3000)).toBeGreaterThan(at(12, 2000));
    expect(at(13, 1000)).toBeGreaterThan(at(12, 9000));
  });

  it("is checked as one: chapter 1, normal mode, never won, no stage and not the arena, past a chapter's waves", () => {
    expect(LIMITS.arenaWaves).toBe(ENDLESS.waves);
    const run = { ...RUN, wave: 60, tenths: 60 * 60 * 10 };
    const ok = checkRun(run);
    expect(ok.ok && ok.value.endless).toBe(true);
    for (
      const wrong of [{ chapter: 2 }, { hard: true }, { won: true }, { endless: 'yes' }, { endless: undefined }, { arena: true }, {
        stage: 1,
      }]
    ) expect(checkRun({ ...run, ...wrong }).ok).toBe(false);
    expect(wireOk('run_end', { waves: LIMITS.arenaWaves, endless: true })).toBe(true);
  });

  it("must have the endless yard's config, and passes the re-simulation as played", () => {
    const c = REPLAY.config;
    expect(chapterConfig(c, RUN)?.yard).toBe('endless');
    for (
      const wrong of [{ revives: 1 }, { waves: 50 }, { yard: undefined }, { yard: 'single' }, { stage: 1 }, { arena: true }, { chapter: 2 },
        { hard: true }, { variety: true }, { firstRun: true }]
    ) expect(chapterConfig({ ...c, ...wrong }, RUN)).toBeNull();
    // sent as another kind of run, or another kind of run sent as this one
    const { endless: _, ...plain } = RUN;
    expect(chapterConfig(c, plain)).toBeNull();
    expect(chapterConfig(c, { ...plain, arena: true })).toBeNull();
    expect(rankedConfig(c, plain)).toBeNull();
    const arena = playArena(300);
    expect(chapterConfig(arena.replay.config, { ...arena.run, arena: undefined, endless: true })).toBeNull();
    // an engine from before it knows no such run
    const old: EngineModule = { ...CURRENT_ENGINE, endlessConfig: undefined };
    expect(chapterConfig(c, RUN, old)).toBeNull();
    expect(resimulate(REPLAY, RUN, CURRENT_ENGINE, chapterConfig).ok).toBe(true);
  });

  it("shows on its own board once re-simulated, not on the arena's or chapter 1's", async () => {
    const store = new MemoryStore();
    const resim = new ResimQueue(store, engineFor, () => NOW, () => {}, (fn) => setTimeout(fn, 0));
    const d: Deps = { store, tagSalt: 'salt', adminKey: 'key', now: () => NOW, allow: () => true, resim };
    const sent = await route(req('POST', '/v1/runs', { ...RUN, replay: REPLAY }), d);
    expect(sent.status).toBe(200);
    await resim.idle();
    const get = async (id: string) =>
      (await route(req('GET', `/v1/boards/${id}`, undefined, { 'x-hk-install': INSTALL }), d)).body as BoardReply;
    expect((await get('endless')).rows.map((r) => r.wave)).toEqual([RUN.wave]);
    for (const other of ['arena', 'c1', 'endless-corgi']) expect((await get(other)).rows).toHaveLength(0);
    expect((await route(req('GET', '/v1/boards/endlessh'), d)).status).toBe(400);
  });

  it('counts on the dashboard apart from the arena', () => {
    const end = { chapter: 1, hard: false, won: false, gaveUp: false, wave: 9, arena: true };
    expect(boardsOf([{ ...end, endless: true, n: 2 }, { ...end, n: 1 }]).map((b) => b.board).sort()).toEqual(['arena', 'endless']);
  });
});
