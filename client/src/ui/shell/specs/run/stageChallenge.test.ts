import { ENGINE_VERSION, YARD, stageConfig } from '@hk/engine';
import { DAILY_STAGE, STAGES, WEEKLY_STAGE, challengeBoardId, packDice, type RunEntry, type ReplayWire } from '@hk/protocol';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dailyOf, misfit, weeklyOf } from '../../../../../../server/src/challenge';
import { t } from '../../../../i18n';
import { API, boardServer, type BoardServer } from '../../../../testkit/boardServer';
import { liveRun, playUntil, type LiveRun } from '../../../../testkit/liveRun';
import { lobbyRig } from '../../../../testkit/lobbyRig';
import { sentPosts } from '../../../../testkit/sentPosts';
import { clearedChapterOne, tapWhenUp } from '../../../../testkit/testShell';
import { THEME } from '../../../../theme';
import { diceName } from '../../../challenge/boardNames';
import type { Screen } from '../../../layout/uiLayout';
import { stageName } from '../../../lobby/stagePath';
import { setMotionInstant } from '../../../motion/policy';
import { LobbyArtLoad } from '../../lobbyArtLoad';

// A challenge played as a yard stage (docs/yard-design.md section 9) on the real Shell, the server's own router
// listing it (`stagesFrom`) and its own re-simulation judging the run and replay the client sends.

afterEach(() => vi.unstubAllGlobals());

const NOW = Date.now();
/** The daily is played with the player's own stats: enough training that the bot sees the second yard. */
const TRAINED = 100;
type Sent = { challenge: string; run: RunEntry; replay: ReplayWire };

/** Plays the open challenge into yard `yard`, falls there in earnest, and hands back what was posted. */
async function fallIn(yard: number, kind: 'daily' | 'weekly'): Promise<{ srv: BoardServer; run: LiveRun; sent: Sent }> {
  const srv = boardServer(Date.now, ENGINE_VERSION);
  const posts = sentPosts(API);
  const run = await liveRun({ api: API, challenge: kind, save: { ...clearedChapterOne(), trained: TRAINED } });
  expect(srv.calls).toContain(`GET /v1/challenge?engine=${ENGINE_VERSION}`);
  // the walls are drawn: their art comes with a challenge's stage as with the lobby's
  expect(run.game()['yard']).toBeTruthy();
  run.steer('kicks');
  await playUntil(run, (s) => s.yard!.n === yard && s.wave > STAGES.yardWaves * (yard - 1), 9000);
  run.steer('still');
  // he falls, and the results come up by themselves (revives are 0)
  await playUntil(run, (s) => s.outcome !== 'playing', 9000);
  expect(run.sim().outcome).toBe('lost');
  await run.until(() => run.shell.place() === 'results');
  await run.until(() => posts.to('/v1/challenge/runs').length > 0);
  await srv.idle();
  return { srv, run, sent: posts.to('/v1/challenge/runs')[0] as Sent };
}

describe('a challenge on a stage', { timeout: 120_000 }, () => {
  it("the daily: played on the record's stage, its run and replay taken and confirmed by the server's re-simulation", async () => {
    const record = dailyOf(NOW, ENGINE_VERSION, true);
    const { srv, run, sent } = await fallIn(2, 'daily');
    expect(sent.replay.config).toMatchObject({ ...stageConfig(sent.run.chapter, DAILY_STAGE), seed: record.seed, revives: 0 });
    expect(sent.replay.config.variety).toBeFalsy();
    expect(sent.run).toMatchObject({ stage: DAILY_STAGE, yards: 1, won: false });
    expect(sent.run.doors).toHaveLength(1);
    expect(misfit(record, sent.run, sent.replay)).toBeNull();
    // on the board, and still there once the replay was played through: a run it could not confirm goes
    const board = await srv.store.challengeBoard(challengeBoardId(record.id, ENGINE_VERSION, sent.run.chapter, THEME), 10,
      srv.tag(sent.run.install));
    expect(board.mine?.rank).toBe(1);
    // the first yard's milestone, for the same pay an open field's first gives
    await run.until(() => run.texts().includes(t('results.yards', { n: 1, total: YARD.yards - 1 })));
    expect(run.texts()).toContain(t('challenge.title'));
    expect(run.store.load().dailyBest.waves).toBeGreaterThanOrEqual(STAGES.yardWaves);
    expect(run.faults).toEqual([]);
  });

  it("the weekly: the boss stage with the record's loadout and none of the player's stats, confirmed and on the week's board", async () => {
    const record = weeklyOf(NOW, ENGINE_VERSION, true);
    const { srv, run, sent } = await fallIn(1, 'weekly');
    const l = record.loadout!;
    expect(sent.replay.config).toMatchObject({ ...stageConfig(l.chapter, WEEKLY_STAGE), relic: l.relic, monk: l.monk, sutras: l.sutras,
      seed: record.seed });
    expect(misfit(record, sent.run, sent.replay)).toBeNull();
    const { top } = await srv.store.challengeBoard(challengeBoardId(record.id, ENGINE_VERSION, l.chapter, THEME), 10, null);
    // the top of a weekly shows once the re-simulation has played it: its picks come from there
    expect(top![0].picks.length).toBeGreaterThan(0);
    expect(run.faults).toEqual([]);
  });

  it('a board run on a stage is watched in its yards, a wave on and back', async () => {
    const srv = boardServer(Date.now, ENGINE_VERSION);
    const record = weeklyOf(NOW, ENGINE_VERSION, true);
    const dice = packDice(1, 2, 31);
    await srv.challengeRun(record, 'player-top-0', 1500, dice);
    const rig = await lobbyRig({}, { api: API });
    await tapWhenUp(rig, 'challenge.tile');
    await tapWhenUp(rig, 'weekly.tab');
    await rig.until(() => rig.texts().includes(t('weekly.loadout')));
    const { chapter } = record.loadout!;
    expect(rig.texts()).toContain(
      t('challenge.stageRule', { stage: stageName(chapter, WEEKLY_STAGE - 1, false), yards: STAGES.yards, waves: STAGES.waves }),
    );
    await tapWhenUp(rig, 'board.button');
    // with the wipe between screens on: the lobby must be gone before its art is freed, or the next frame draws a dead texture
    setMotionInstant(false);
    const lobby = rig.shell['screen'] as Screen;
    let gone: boolean | null = null;
    const free = vi.spyOn(LobbyArtLoad.prototype, 'free').mockImplementation(() => void (gone = lobby.view.destroyed));
    await tapWhenUp(rig, 'weekly.watch');
    await rig.until(() => gone !== null);
    free.mockRestore();
    setMotionInstant(true);
    expect(gone).toBe(true);
    await rig.until(() => rig.texts().includes(t('weekly.replayOf', { name: diceName(dice) })));
    const total = YARD.yards;
    const at = (wave: number) => `${t('run.yard', { n: 1, total })} · ${t('board.wave', { wave })}`;
    await rig.until(() => rig.texts().includes(at(1)));
    await tapWhenUp(rig, 'weekly.nextWave');
    await rig.until(() => rig.texts().includes(at(2)));
    await tapWhenUp(rig, 'weekly.prevWave');
    await rig.until(() => rig.texts().includes(at(1)));
    expect(rig.faults).toEqual([]);
  });
});
