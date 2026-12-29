import { DEFAULT_RUN, Engine, FP, stageConfig, yardGates } from '@hk/engine';
import { Container } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { API, boardServer } from '../../../../testkit/boardServer';
import { liveRun, type LiveRun } from '../../../../testkit/liveRun';
import { sentPosts } from '../../../../testkit/sentPosts';
import { endRun, findTap, tap, tapWhenUp } from '../../../../testkit/testShell';
import { t } from '../../../../i18n';
import type { SavedRun } from '../../../../meta/resume';
import { computeViewport } from '../../../../game/viewport';
import { uiFrame, type Screen } from '../../../layout/uiLayout';
import { offerResume, type OpeningHost } from '../../shellOpening';

// A stage run on the real Shell (a stage's development link) tells the server of itself: the stage on its
// start, leave and end, a `door` as he walks through one, and no board entry. The server's own check judges
// every batch (testkit/sentPosts.ts); runEnd's side of it is ../../run/stageReport.test.ts.

afterEach(() => vi.unstubAllGlobals());

/** Made-up state: the yard's last wave is felled, and he walks through the first of its doors that deals no cards. */
async function throughDoor(run: LiveRun): Promise<{ signs: string; took: string }> {
  const s = run.sim();
  s.waveKills = s.yard!.quota;
  const stage = s.yard!.stage!;
  await run.untilSim(() => stage.doors.length > 0, 600);
  stage.picks.fill(0);
  s.gems.length = 0;
  const signs = stage.doors.map((d) => d.sign).join(',');
  const { gate, sign } = stage.doors.find((d) => ['sutra', 'medicine', 'coin'].includes(d.sign)) ?? stage.doors[0];
  const door = yardGates(!!s.config.wide)[gate];
  s.players[0].x = door.x;
  s.players[0].y = door.y + 200 * FP;
  run.steer({ x: 0, y: -1 });
  const from = s.yard!.n;
  await run.untilSim((x) => x.yard!.n > from, 600);
  run.steer('still');
  return { signs, took: sign };
}

describe('a stage run', { timeout: 60_000 }, () => {
  it('tells its stage from its start to its end, and the door he took on the way', async () => {
    boardServer();
    const sent = sentPosts(API);
    const run = await liveRun({ query: '?direct&yard=8-3&wave=4', api: API });
    run.steer('still');
    await run.untilSim((s) => s.wave === 4);
    const { signs, took } = await throughDoor(run);
    run.platform.hide();
    await run.tick(2);
    run.sim().players[0].revives = 0;
    endRun(run, 'lost');
    await run.until(() => run.shell.place() === 'results');
    await run.tick(10);
    await run.net.flush();

    const at = { chapter: 8, hard: false, stage: 3 };
    expect(sent.events('run_start')).toEqual([expect.objectContaining({ ...at, waves: 17 })]);
    expect(sent.events('door')).toEqual([{ ...at, yard: 1, signs, took }]);
    expect(sent.events('leave')).toEqual([expect.objectContaining({ place: 'run', chapter: 8, stage: 3 })]);
    expect(sent.events('run_end')).toEqual([expect.objectContaining({ ...at, won: false, yards: 1, doors: took, waves: 17 })]);
    expect(sent.to('/v1/runs')).toEqual([]);
    expect(run.faults).toEqual([]);
  });

  // a won stage ends on the strip over its open hall, not on the results: its end is told as the strip comes up,
  // so a page closed there still counts, and no way off it tells it again
  it.each<[string, (run: LiveRun) => Promise<void>]>([
    ['Next stage', async (run) => {
      await tapWhenUp(run, 'results.nextStage');
      await run.until(() => run.shell.run?.engine.state.config.stage === 4);
    }],
    ['the far door', async (run) => {
      await run.tick(60);
      run.steer({ x: 0, y: -1 });
      await run.until(() => run.shell.run?.engine.state.config.stage === 4);
    }],
    ['the lobby', async (run) => {
      await tapWhenUp(run, 'results.lobby');
      await run.until(() => run.shell.place() === 'lobby');
    }],
    ['a fault', async (run) => {
      run.shell.fault(new Error('made up'));
      await run.until(() => run.shell.place() === 'results');
    }],
  ])('tells a won stage once, as its strip comes up, left by %s', async (way, off) => {
    boardServer();
    const sent = sentPosts(API);
    const run = await liveRun({ query: '?direct&yard=8-3', api: API });
    run.steer('still');
    const s = run.sim();
    delete s.yard!.plot;
    Object.assign(s.players[0], { x: 0, px: 0, y: 0, py: 0 });
    Object.assign(s.yard!.stage!, { cleared: 4, taken: ['coin', 'elite', 'sutra'] });
    endRun(run, 'won');
    await run.until(() => run.texts().filter((x) => x === t('results.nextStage')).length === 2);
    await run.net.flush();
    const at = { chapter: 8, hard: false, stage: 3 };
    const told = [expect.objectContaining({ ...at, won: true, yards: 4, doors: 'coin,elite,sutra', waves: 17 })];
    expect(run.shell.place()).toBe('run');
    expect(sent.events('run_end')).toEqual(told);

    await off(run);
    await run.tick(10);
    await run.net.flush();
    expect(sent.events('run_end')).toEqual(told);
    const starts = [expect.objectContaining(at)];
    if (way === 'Next stage' || way === 'the far door') starts.push(expect.objectContaining({ ...at, stage: 4 }));
    expect(sent.events('run_start')).toEqual(starts);
    expect(sent.to('/v1/runs')).toEqual([]);
    if (way !== 'a fault') expect(run.faults).toEqual([]);
  });

  it('tells a won fifth stage once, on its way to the results, and each stage gone on to tells its own end', async () => {
    boardServer();
    const sent = sentPosts(API);
    const run = await liveRun({ query: '?direct&yard=8-4', api: API });
    run.steer('still');
    endRun(run, 'won');
    await tapWhenUp(run, 'results.nextStage');
    await run.until(() => run.shell.run?.engine.state.config.stage === 5);
    endRun(run, 'won');
    await run.until(() => run.shell.place() === 'results');
    await run.tick(10);
    await run.net.flush();
    expect(sent.events('run_end')).toEqual([4, 5].map((stage) => expect.objectContaining({ chapter: 8, stage, won: true })));
    expect(sent.to('/v1/runs')).toEqual([]);
    expect(run.faults).toEqual([]);
  });

  it.each([['?direct&yard=five'], ['?direct&yard=open']])('%s, a prototype with no stage, still reports no run', async (query) => {
    boardServer();
    const sent = sentPosts(API);
    const run = await liveRun({ query, api: API });
    run.sim().players[0].revives = 0;
    endRun(run, 'lost');
    await run.until(() => run.shell.place() === 'results');
    await run.net.flush();
    expect([...sent.events('run_start'), ...sent.events('run_end'), ...sent.events('door')]).toEqual([]);
    expect(sent.to('/v1/runs')).toEqual([]);
  });

  it('names its stage when it is gone on with, and an open-field run names none', () => {
    const resumed = (left: SavedRun, how: unknown[] = []) => {
      const scene = {};
      const root = new Container();
      const setScreen = (s: Screen) => {
        s.layout(uiFrame(computeViewport(1080, 1920)));
        s.update?.(10); // past its reveal, so the button takes a tap
        root.addChild(s.view);
      };
      const track = vi.fn();
      const play = vi.fn();
      offerResume(
        { scene, net: { track }, play, giveUp: vi.fn(), setScreen, device: 'touch',
          lobbyArt: { ready: () => new Promise(() => {}), bakeMenu: () => null } } as unknown as OpeningHost,
        left,
      );
      tap(findTap(root, t('common.continue'))!);
      expect(play).toHaveBeenCalledWith(left.state.config.chapter, left, ...how);
      return { sent: track.mock.calls, scene };
    };
    const left = (config: object) => ({ state: { ...new Engine({ ...DEFAULT_RUN, ...config }).state, wave: 6 } }) as unknown as SavedRun;
    // a stage goes on as the save's own; an open-field run asks for no mode
    expect(resumed(left({ ...stageConfig(4, 5), hard: true }), [null, 'yard'])).toEqual({
      sent: [['run_resume', { chapter: 4, hard: true, wave: 6, stage: 5 }]],
      scene: { yard: 'five', stage: { chapter: 4, stage: 5, hard: true, live: true }, kit: null },
    });
    expect(resumed(left({ chapter: 4, hard: true }))).toEqual({
      sent: [['run_resume', { chapter: 4, hard: true, wave: 6 }]],
      scene: {},
    });
  });
});
