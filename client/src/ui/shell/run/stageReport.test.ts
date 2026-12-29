import { DEFAULT_RUN, Engine, stageConfig, takeReplay, type LocalInputSource, type RunConfig } from '@hk/engine';
import { Bot } from '@hk/engine/bot/bot';
import type { PropValue } from '@hk/protocol';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { chapterConfig, CURRENT_ENGINE, resimulate } from '../../../../../server/src/resim';
import { checkRunPost } from '../../../../../server/src/rules';
import { mostStats } from '../../../../../server/src/testPlay';
import { Backend, type BackendHost } from '../../../net/backend';
import { runBuild, runLeave } from '../../../net/leaveProps';
import { doorProps } from '../../../net/stageProps';
import { API, boardServer } from '../../../testkit/boardServer';
import { sentPosts } from '../../../testkit/sentPosts';
import { runEnd } from './runEnd';

// The contract of a stage run (docs/yard-design.md) with the server: stages the engine's bot really plays, told the way
// RunFlow tells them, through the real Backend, and every post judged by the server's own checks and re-simulation.

interface Played {
  engine: Engine;
  replay: ReturnType<typeof takeReplay>;
  /** The `door` events in play order. */
  doors: Record<string, PropValue>[];
}

const DICE = { dice: 1234 };
/** Ticks enough for a slow stage. */
const STAGE_TICKS = 30 * 60 * 15;

/** Plays a stage to its end, or for `ticks`; its doors are read as they are walked through, not afterwards. */
function play(chapter: number, stage: number, more: Partial<RunConfig>, ticks = STAGE_TICKS): Played {
  const config: RunConfig = { ...DEFAULT_RUN, ...stageConfig(chapter, stage), firstRun: false, mutator: null, variety: true, ...more };
  const engine = new Engine(config);
  const bot = new Bot(0, 'skilled', config.seed);
  const doors: Played['doors'] = [];
  while (engine.state.outcome === 'playing' && engine.state.tick < ticks) {
    engine.submit(bot.command(engine.state));
    for (const e of engine.advance() ?? []) {
      const props = doorProps(engine.state, e);
      if (props) doors.push(props);
    }
  }
  return { engine, doors, replay: takeReplay(engine, (engine.input as LocalInputSource).history) };
}

/** A won run: which seed wins moves with the stages' numbers, so the first of a few. */
function won(chapter: number, stage: number, hard: boolean): Played {
  for (let seed = 1; seed <= 8; seed++) {
    const p = play(chapter, stage, { seed, hard, revives: 3, bonus: mostStats(chapter, hard) });
    if (p.engine.state.outcome === 'won') return p;
  }
  throw new Error(`the bot won no run of ${chapter}-${stage}`);
}

/** Tells the server of `p` the way runFlow.ts does (its report), and hands back what went out. */
async function report(p: Played) {
  boardServer();
  const sent = sentPosts(API);
  const kept = new Map<string, string>();
  const host: BackendHost = { host: 'web',
    storage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }, onHide: () => {},
    languages: () => ['en'] };
  const net = new Backend(host, API, '1.0.0', () => 'en');
  const s = p.engine.state;
  const { chapter, hard } = s.config;
  for (const d of p.doors) net.track('door', d);
  net.track('alive', runLeave(s, chapter, 321, null));
  const end = runEnd({ s, chapter, hard, kills: 321, ranked: true, challenge: null, name: DICE, named: true, online: true, cause: null,
    build: runBuild(s, 321) });
  net.track('run_end', { ...end.track, kicks: 3 });
  const rank = end.board ? await net.submitRun(end.board, p.replay as never) : null;
  await net.flush();
  return { sent, end, rank };
}

const SIGNS = /^[a-z]+(,[a-z]+)?$/;

let easy: Played;
let hard: Played;
beforeAll(() => {
  easy = won(1, 5, false);
  hard = won(1, 5, true);
  // whole stages are played: seconds each, more on a busy machine
}, 180_000);

afterEach(() => vi.unstubAllGlobals());

describe('a won last stage', { timeout: 60_000 }, () => {
  it.each([['normal', 's1'], ['hard', 's1h']])('goes on the stage board, %s mode', async (mode, board) => {
    const p = mode === 'hard' ? hard : easy;
    const { sent, end, rank } = await report(p);
    const { taken } = p.engine.state.yard!.stage!;
    expect(end.counted).toBe(false);
    expect(sent.to('/v1/runs')).toHaveLength(1);
    const [entry] = sent.to('/v1/runs');
    expect(entry).toMatchObject({ chapter: 1, hard: mode === 'hard', won: true, wave: 17, stage: 5, yards: 4, doors: taken, ...DICE,
      replay: { config: { ...stageConfig(1, 5) } } });
    expect(rank).toMatchObject({ board, status: 'pending' });
    // the server's own shape check and its re-simulation, which reads stage, yards and doors off the replay
    const post = checkRunPost(entry);
    if (!post.ok) throw new Error(post.reason);
    expect(resimulate(post.value.replay!, post.value.run, CURRENT_ENGINE, chapterConfig)).toMatchObject({ ok: true });
  });

  it('tells of each door between yards and none to the hall, and of its end, in a batch the server takes', async () => {
    const { sent } = await report(easy);
    const { taken, offers } = easy.engine.state.yard!.stage!;
    const doors = sent.events('door');
    expect(doors.map((d) => [d.yard, d.took])).toEqual(taken.map((sign, i) => [i + 1, sign]));
    expect(doors).toHaveLength(3);
    doors.forEach((d, i) => {
      expect(d).toEqual({ chapter: 1, hard: false, stage: 5, yard: i + 1, signs: offers[i].join(','), took: taken[i] });
      expect(d.signs).toMatch(SIGNS);
    });
    expect(sent.events('run_end')).toEqual([
      expect.objectContaining({ chapter: 1, stage: 5, won: true, wave: 17, waves: 17, yards: 4, doors: taken.join(',') }),
    ]);
    expect(sent.events('alive')).toEqual([expect.objectContaining({ chapter: 1, stage: 5 })]);
  });
});

describe('a stage run no board takes', { timeout: 60_000 }, () => {
  it.each([[1], [2], [3], [4]])('stage %s, won, tells its end and posts no entry', async (stage) => {
    // the last stage's won state under another stage's number: what is asked is where it goes, not how it was won
    const { state } = easy.engine;
    const p = { ...easy, doors: [], engine: { state: { ...state, config: { ...state.config, stage } } } as Engine };
    const { sent, end, rank } = await report(p);
    expect(sent.events('run_end')).toEqual([expect.objectContaining({ stage, won: true, yards: 4 })]);
    expect(end.board).toBeNull();
    expect(rank).toBeNull();
    expect(sent.to('/v1/runs')).toEqual([]);
  });

  it('the last stage, left on the way, tells how far it came and posts no entry', async () => {
    const p = play(3, 5, { seed: 7, revives: 1 }, 3600);
    const { sent, end } = await report(p);
    const { cleared, taken } = p.engine.state.yard!.stage!;
    expect(p.engine.state.outcome).not.toBe('won');
    expect(sent.events('run_end')).toEqual([
      expect.objectContaining({ chapter: 3, stage: 5, won: false, yards: cleared, doors: taken.join(',') }),
    ]);
    expect(end.board).toBeNull();
    expect(sent.to('/v1/runs')).toEqual([]);
  });
});
