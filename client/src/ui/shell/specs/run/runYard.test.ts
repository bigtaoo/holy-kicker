import { FP, STAGE, YARD, yardCount, yardGates } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { t } from '../../../../i18n';
import type { SaveData } from '../../../../meta/save';
import { liveRun } from '../../../../testkit/liveRun';
import { clearedChapterOne, deviceWith, endRun, rawKeys, rigShell, tapWhenUp, type ShellRig } from '../../../../testkit/testShell';

// The yard prototype on the real Shell (?direct&yard=five): a fresh account's first run whatever the save says, in the yards or
// on the open map, which leaves nothing in the save and starts again in the same mode.

const MODES = [['?direct&yard=five', 'five'], ['?direct&yard=single', 'single'], ['?direct&yard=open', undefined]] as const;

/** The game opened at `query` on a save that has cleared chapter 1. */
async function open(query: string, direct: boolean, patch: Partial<SaveData> = {}): Promise<ShellRig> {
  const rig = await rigShell({ storage: deviceWith({ ...clearedChapterOne(), ...patch }), query });
  await rig.shell.start(direct);
  return rig;
}

const config = (rig: ShellRig) => rig.shell.run!.engine.state.config;

describe('the yard prototype', { timeout: 30000 }, () => {
  it.each(MODES)('%s plays the first run, pays nothing and starts again', async (query, yard) => {
    const rig = await open(query, true, { monk: 'fat', hard: true });
    await rig.until(() => rig.shell.place() === 'run');
    expect(config(rig)).toMatchObject({ chapter: 1, waves: 20, firstRun: true, monk: 'kicker', bonus: {}, hard: false });
    expect(config(rig).yard).toBe(yard);
    const seed = config(rig).seed;
    const before = rig.store.load();

    const s = rig.shell.run!.engine.state;
    s.wave = 7;
    s.tick = 3000;
    s.players[0].revives = 0;
    endRun(rig, 'lost');
    await rig.until(() => rig.shell.place() === 'results' || rig.texts().includes(t('run.giveUp')));
    if (rig.shell.place() === 'run') await tapWhenUp(rig, 'run.giveUp');
    await rig.until(() => rig.shell.place() === 'results');
    await rig.tick(30);
    expect(rig.store.load()).toEqual(before);
    const title = yard === 'five' ? t('run.yard', { n: 1, total: yardCount(s.config) }) : t('run.wave', { wave: 7, total: 20 });
    expect(rig.texts()).toContain(title);
    expect(rawKeys(rig.texts())).toEqual([]);

    await tapWhenUp(rig, 'results.again');
    await rig.until(() => rig.shell.place() === 'run');
    expect(config(rig).yard).toBe(yard);
    expect(config(rig)).toMatchObject({ firstRun: true, seed });
    expect(rig.faults).toEqual([]);
  });

  it('shows the yard, keeps the camera inside its walls and cuts through the dark into the next', async () => {
    const run = await liveRun({ query: '?direct&yard=five' });
    run.steer('still');
    await run.untilSim((s) => s.wave === 1);
    await run.tick(2);
    const s = run.sim();
    expect(run.texts()).toContain(t('run.yard', { n: 1, total: YARD.yards }));
    const view = run.game()['yard']!;
    const dark = view['dark'];
    const ground = view['ground'];
    expect(dark.visible).toBe(false);
    const first = ground.tint;

    // made-up state: the doors stand open, then the hero is at the next yard's entrance
    s.yard!.pause = 1;
    run.game()['draw'](1, 1 / 60, 1 / 60);
    expect(dark.alpha).toBeGreaterThan(0.5);
    s.yard!.pause = 0;
    s.yard!.n = 2;
    // the hero is drawn on the way to the entrance for a frame, then at it: the camera is there with him
    run.game()['draw'](0.2, 1 / 60, 1 / 60);
    const p = s.players[0];
    p.y += 500 * FP;
    run.game()['draw'](1, 1 / 60, 1 / 60);
    expect(run.game()['camPos'].y).toBeCloseTo(p.y / FP, 3);
    expect(dark.visible).toBe(true);
    expect(ground.tint).not.toBe(first);
    for (let i = 0; i < 12; i++) run.game()['draw'](1, 1 / 60, 1 / 60);
    expect(dark.visible).toBe(false);
    expect(run.faults).toEqual([]);
  });

  it('does nothing without ?direct', async () => {
    const rig = await open('?yard', false);
    await rig.until(() => rig.shell.place() === 'lobby');
    expect(rig.shell.run).toBeNull();
  });
});

describe('a stage run', { timeout: 60000 }, () => {
  it('opens 1-1 as a first run and saves nothing of it', async () => {
    const rig = await open('?direct&yard', true, { monk: 'fat', hard: true });
    await rig.until(() => rig.shell.place() === 'run');
    expect(config(rig)).toMatchObject({ chapter: 1, stage: 1, yard: 'five', waves: STAGE.waves + 1, firstRun: true, monk: 'kicker' });
    const before = rig.store.load();
    endRun(rig, 'won');
    await rig.until(() => rig.shell.place() === 'results');
    await rig.tick(30);
    expect(rig.store.load()).toEqual(before);
    expect(rawKeys(rig.texts())).toEqual([]);
    expect(rig.faults).toEqual([]);
  });

  it('goes from the horde through a door, and into the hall, with its yards on the HUD and no wave', async () => {
    const run = await liveRun({ query: '?direct&yard=8-3&wave=4' });
    expect(run.sim().config).toMatchObject({ chapter: 8, stage: 3 });
    expect(run.sim().config.firstRun).toBeFalsy();
    run.steer('still');
    await run.untilSim((s) => s.wave === 4);
    await run.tick(2);
    const waves = () =>
      run.texts().filter((x) => x === t('run.wave', { wave: run.sim().wave, total: STAGE.waves + 1 }) || /\bwave\b/i.test(x));
    expect(run.texts()).toContain(t('run.yard', { n: 1, total: STAGE.count }));
    expect(waves()).toEqual([]);

    // made-up state: the yard's last wave is felled, so its doors open and he walks to the left one
    const clear = async () => {
      const s = run.sim();
      s.waveKills = s.yard!.quota;
      s.players[0].hp = s.players[0].maxHp;
      await run.untilSim((x) => x.yard!.stage!.doors.length > 0, 600);
      // the free pick and the gems' levels are the cards' own tests' to show
      s.yard!.stage!.picks.fill(0);
      s.gems.length = 0;
      await run.ticks(2);
    };
    const enter = async (n: number) => {
      const s = run.sim();
      const { gate } = s.yard!.stage!.doors[0];
      const door = yardGates(!!s.config.wide)[gate];
      s.players[0].x = door.x;
      s.players[0].y = door.y + 200 * FP;
      run.steer({ x: 0, y: -1 });
      await run.untilSim((x) => x.yard!.n === n, 600);
      run.steer('still');
    };
    await clear();
    expect(run.sim().yard!.stage!.doors).toHaveLength(2);
    expect(run.texts()).toContain(t('run.doors'));
    for (const { sign } of run.sim().yard!.stage!.doors) expect(run.texts()).toContain(t(`site.sign.${sign}`));
    await enter(2);
    await run.untilSim((s) => s.wave === 5, 600);
    await run.tick(2);
    expect(run.texts()).toContain(t('run.yard', { n: 2, total: STAGE.count }));

    // the last yard's last wave
    run.sim().wave = STAGE.waves;
    run.sim().yard!.n = STAGE.count - 1;
    run.sim().elites.length = 0;
    await clear();
    expect(run.texts()).toContain(t('run.toHall'));
    await enter(STAGE.count);
    await run.untilSim((s) => s.elites.length > 0 || !!s.boss, 600);
    await run.tick(2);
    expect(run.texts()).toContain(t('run.hall', { n: STAGE.count, total: STAGE.count }));
    expect(waves()).toEqual([]);
    expect(rawKeys(run.texts())).toEqual([]);
    expect(run.faults).toEqual([]);
  });
});
