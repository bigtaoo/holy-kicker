import { DEFAULT_RUN, Engine, FP, stageConfig, yardGates } from '@hk/engine';
import { Container } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { API, boardServer } from '../../../../testkit/boardServer';
import { liveRun, type LiveRun } from '../../../../testkit/liveRun';
import { sentPosts } from '../../../../testkit/sentPosts';
import { endRun, findTap, tap } from '../../../../testkit/testShell';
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
    const resumed = (left: SavedRun) => {
      const root = new Container();
      const setScreen = (s: Screen) => {
        s.layout(uiFrame(computeViewport(1080, 1920)));
        s.update?.(10); // past its reveal, so the button takes a tap
        root.addChild(s.view);
      };
      const track = vi.fn();
      const play = vi.fn();
      offerResume(
        { net: { track }, play, giveUp: vi.fn(), setScreen, device: 'touch',
          lobbyArt: { ready: () => new Promise(() => {}), bakeMenu: () => null } } as unknown as OpeningHost,
        left,
      );
      tap(findTap(root, t('common.continue'))!);
      expect(play).toHaveBeenCalledWith(left.state.config.chapter, left);
      return track.mock.calls;
    };
    const left = (config: object) => ({ state: { ...new Engine({ ...DEFAULT_RUN, ...config }).state, wave: 6 } }) as unknown as SavedRun;
    expect(resumed(left({ ...stageConfig(4, 5), hard: true }))).toEqual([['run_resume', { chapter: 4, hard: true, wave: 6, stage: 5 }]]);
    expect(resumed(left({ chapter: 4, hard: true }))).toEqual([['run_resume', { chapter: 4, hard: true, wave: 6 }]]);
  });
});
