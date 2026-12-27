import { ENGINE_VERSION, MONK_IDS } from '@hk/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { boardReplay } from './boardDocs';
import { engineFor } from './engines';
import { MemoryStore } from './memoryStore';
import type { ReplayWire, RunEntry } from './protocol';
import { CURRENT_ENGINE, chapterConfig, rankedConfig, resimulate, type EngineModule } from './resim';
import { ResimQueue } from './resimQueue';
import { route, type Deps, type Req } from './routes';
import { checkRunPost } from './rules';
import { INSTALL, mostStats, playChapter, playStage, wonStage } from './testPlay';

// Stage runs re-simulated: runs the engine's bot plays here and now, so no number of the stages is pinned.

let won: { run: RunEntry; replay: ReplayWire };
let part: { run: RunEntry; replay: ReplayWire };
beforeAll(() => {
  won = wonStage(1, 5);
  part = playStage(3, 2, { ticks: 3600 });
  // whole stages are played: seconds each, more on a busy machine
}, 120_000);

const config = (more: Record<string, unknown>): Record<string, unknown> => ({ ...part.replay.config, ...more });

function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Req {
  return { method, path, query: new URLSearchParams(), headers, body, ip: '1.2.3.4' };
}

describe('a stage run re-simulated', () => {
  it('passes a won last stage and a run given up, as the wire carries them', () => {
    expect(won.run).toMatchObject({ chapter: 1, stage: 5, won: true, wave: 17, yards: 4 });
    expect(won.run.doors).toHaveLength(3);
    for (const { run, replay } of [won, part]) {
      const post = checkRunPost({ ...run, replay });
      expect(post.ok && post.value).toMatchObject({ run, replay });
      expect(boardReplay(run, replay)).toBe(replay);
      expect(resimulate(replay, run, CURRENT_ENGINE, chapterConfig).ok).toBe(true);
    }
  });

  it('refuses a run that claims another stage, yards or doors than its replay has', () => {
    const { run, replay } = part;
    const why = (more: Partial<RunEntry>) => {
      const v = resimulate(replay, { ...run, ...more }, CURRENT_ENGINE, chapterConfig);
      return v.ok ? 'ok' : v.why;
    };
    expect(why({ stage: 5 })).toBe('config');
    expect(why({ chapter: 4 })).toBe('config');
    expect(why({ stage: undefined })).toBe('config');
    expect(why({ yards: run.yards! + 1 })).toBe('outcome');
    expect(why({ doors: [...run.doors!, 'blood'] })).toBe('outcome');
    // one that says less than it could is not a lie
    expect(why({ yards: undefined, doors: undefined })).toBe('ok');
  });

  it("reads only a config the stage's own client sets up", () => {
    const fit = (more: Record<string, unknown>, run: Partial<RunEntry> = {}) => chapterConfig(config(more), { ...part.run, ...run });
    expect(fit({})).toMatchObject({ yard: 'five', stage: 2, chapter: 3, waves: 17, variety: true, firstRun: false });
    const other = MONK_IDS.find((m) => m !== part.run.monk);
    for (const bad of [{ plan: 'x' }, { yard: 'open' }, { yard: undefined }, { stage: 3 }, { waves: 50 }, { waves: 16 }, { arena: true }, {
      mutator: 'frenzy',
    }, { revives: 4 }, { hard: true }, { firstRun: true }, { monk: other }, { mobs: 1 }])
      expect(fit(bad), JSON.stringify(bad)).toBeNull();
    // the first run is stage 1-1, nowhere else
    expect(fit({ firstRun: true, chapter: 1, stage: 1 }, { chapter: 1, stage: 1 })).toMatchObject({ firstRun: true, stage: 1 });
    expect(fit({ firstRun: true, chapter: 1, stage: 1, hard: true }, { chapter: 1, stage: 1, hard: true })).toBeNull();
    // stats up to what a save can have in that chapter and mode, never past them
    const caps = mostStats(3, false);
    const [stat, most] = Object.entries(caps)[0];
    expect(fit({ bonus: caps })).not.toBeNull();
    expect(fit({ bonus: { [stat]: most + 1 } })).toBeNull();
  });

  it('keeps the yards out of every other kind of run', () => {
    const open = playChapter(60);
    expect(chapterConfig(open.replay.config, open.run)).not.toBeNull();
    for (const more of [{ yard: 'five' }, { stage: 1 }, { yard: 'open' }, { plan: 'x' }]) {
      expect(chapterConfig({ ...open.replay.config, ...more }, open.run), JSON.stringify(more)).toBeNull();
      expect(rankedConfig({ ...open.replay.config, revives: 0, variety: undefined, ...more }), JSON.stringify(more)).toBeNull();
    }
    expect(rankedConfig({ ...open.replay.config, revives: 0, variety: undefined })).not.toBeNull();
  });

  it('has no stage on an engine from before them', () => {
    const { stageConfig: _, ...old } = CURRENT_ENGINE;
    const older: EngineModule = { ...old, ENGINE_VERSION };
    expect(chapterConfig(config({}), part.run, older)).toBeNull();
    expect(resimulate(part.replay, part.run, older, chapterConfig)).toEqual({ ok: false, why: 'config' });
  });
});

describe('the stage boards over the API', () => {
  const NOW = Date.parse('2026-12-26T09:30:00Z');

  it('show a won last stage once re-simulated, and answer any other stage run unranked', async () => {
    const store = new MemoryStore();
    const resim = new ResimQueue(store, engineFor, () => NOW, () => {}, (fn) => setTimeout(fn, 0));
    const d: Deps = { store, tagSalt: 'salt', adminKey: 'key', now: () => NOW, allow: () => true, resim };
    const post = (r: typeof won) => route(req('POST', '/v1/runs', { ...r.run, replay: r.replay }), d);
    const board = async (id: string) => await route(req('GET', `/v1/boards/${id}`, undefined, { 'x-hk-install': INSTALL }), d);

    expect(await post(won)).toMatchObject({ status: 200, body: { board: 's1', status: 'pending' } });
    await resim.idle();
    expect((await board('s1')).body).toMatchObject({ total: 1, mine: { rank: 1, wave: 17 } });
    expect((await board('c1')).body).toMatchObject({ total: 0 });
    expect(await post(part)).toMatchObject({ status: 200, body: { board: '', rank: 0, best: false, status: 'unranked' } });

    for (const id of ['s20h', 's3-corgi', 's3h-corgi']) expect((await board(id)).status, id).toBe(200);
    for (const id of ['s0', 's21', 's', 's1x', 'sh1']) expect((await board(id)).status, id).toBe(400);
  });
});
