import { ENGINE_VERSION } from '@hk/engine';
import { afterEach, expect, it, vi } from 'vitest';
import { checkRunPost } from '../../../../../../server/src/rules';
import { API, boardServer } from '../../../../testkit/boardServer';
import { sentPosts } from '../../../../testkit/sentPosts';
import { clearedChapterOne, deviceWith, endRun, rigShell, tapNamed } from '../../../../testkit/testShell';

// What an open-field chapter run sends, field for field. The stages (docs/yard-design.md) say more of
// themselves on the same events and in the same board entry (net/stageProps.ts); a run in the open field
// must go on sending exactly this: the server refuses a whole batch for a stage field on one.

afterEach(() => vi.unstubAllGlobals());

const WHERE = { chapter: 2, hard: false };
const WHO = { monk: 'kicker', relic: 'ball' };

it('an open-field run sends its start, leave, end and board entry with no field more or less', { timeout: 60_000 }, async () => {
  boardServer();
  const sent = sentPosts(API);
  const rig = await rigShell({ storage: deviceWith(clearedChapterOne()), api: API });
  await rig.shell.start();
  await rig.until(() => rig.shell.place() === 'lobby');
  await tapNamed(rig, 'play');
  await rig.until(() => rig.shell.place() === 'run');
  await rig.tick(3);
  const s = rig.shell.run!.engine.state;
  // made-up state: a fall on wave 7, late enough for the board
  Object.assign(s, { wave: 7, tick: 6000 });
  rig.platform.hide();
  await rig.tick(2);
  s.players[0].revives = 0;
  endRun(rig, 'lost');
  await rig.until(() => rig.shell.place() === 'results');
  await rig.tick(30);
  await rig.net.flush();

  const run = { ...WHERE, won: false, wave: 7, tenths: 2000, level: 1, kills: 0, ...WHO };
  expect(sent.events('run_start')).toEqual([{ ...WHERE, waves: 50, ...WHO }]);
  expect(sent.events('leave')).toEqual([{ place: 'run', secs: expect.any(Number), chapter: 2, wave: 7, level: 1, kills: 0, card: false }]);
  expect(sent.events('run_end')).toEqual([{ ...run, waves: 50, spells: '', passives: '', tags: '', relicLv: 1, awakened: false, moving: 0,
    dealt: '', felled: '', rerolls: 0, adRerolls: 0, bans: 0, skips: 0, sites: 0, opened: 0, curses: 0, affixes: 0, kicks: 0, gaveUp: false,
    cause: 'level' }]);
  expect(sent.events('door')).toEqual([]);
  expect(sent.to('/v1/runs')).toEqual([{ ...run, dice: expect.any(Number), install: rig.net.install, host: 'web', build: 'test',
    game: 'monk',
    replay: { engine: ENGINE_VERSION, config: expect.any(Object), wave: 1, cmds: expect.any(Array), tick: 6000,
      hash: expect.any(Number) } }]);
  const [entry] = sent.to('/v1/runs') as { replay: { config: object } }[];
  expect(entry.replay.config).not.toHaveProperty('stage');
  expect(entry.replay.config).not.toHaveProperty('yard');
  expect(checkRunPost(entry).ok).toBe(true);
  expect(rig.faults).toEqual([]);
});
