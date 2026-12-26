import { FP, STAGE, YARD, yardCount, yardGates, type SimEvent } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { t } from '../../../../i18n';
import type { SaveData } from '../../../../meta/save';
import { loadSettings } from '../../../../meta/settings';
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
    await rig.until(() => rig.texts().includes(t('results.lobby')));
    await rig.tick(30);
    expect(rig.store.load()).toEqual(before);
    await tapWhenUp(rig, 'results.lobby');
    await rig.until(() => rig.shell.place() === 'lobby');
    expect(rawKeys(rig.texts())).toEqual([]);
    expect(rig.faults).toEqual([]);
  });

  it('ends a won stage on its rewards over the open hall, and goes on into the next', async () => {
    const rig = await open('?direct&yard=8-3', true);
    await rig.until(() => rig.shell.place() === 'run');
    endRun(rig, 'won');
    await tapWhenUp(rig, 'results.nextStage');
    await rig.until(() => rig.shell.run?.engine.state.config.stage === 4);
    expect(config(rig)).toMatchObject({ chapter: 8, yard: 'five' });
    expect(rig.shell.place()).toBe('run');
    // the last of the chapter keeps the results
    endRun(rig, 'won');
    await tapWhenUp(rig, 'results.nextStage');
    await rig.until(() => rig.shell.run?.engine.state.config.stage === 5);
    endRun(rig, 'won');
    await rig.until(() => rig.shell.place() === 'results');
    expect(rig.faults).toEqual([]);
  });

  it('goes on into the next stage as the hero walks through the door', async () => {
    const run = await liveRun({ query: '?direct&yard=8-3' });
    run.steer('still');
    const s = run.sim();
    if (s.yard) delete s.yard.plot;
    Object.assign(s.players[0], { x: 0, px: 0, y: 0, py: 0 });
    endRun(run, 'won');
    await run.until(() => run.texts().filter((x) => x === t('results.nextStage')).length === 2);
    await run.tick(60);
    run.steer({ x: 0, y: -1 });
    await run.until(() => run.shell.run?.engine.state.config.stage === 4);
    expect(run.faults).toEqual([]);
  });

  it('shows a lost stage on the results with the yards it cleared', async () => {
    const rig = await open('?direct&yard=8-3', true);
    await rig.until(() => rig.shell.place() === 'run');
    const s = rig.shell.run!.engine.state;
    s.yard!.n = 3;
    s.yard!.stage!.cleared = 2;
    s.players[0].revives = 0;
    endRun(rig, 'lost');
    await rig.until(() => rig.shell.place() === 'results' || rig.texts().includes(t('run.giveUp')));
    if (rig.shell.place() === 'run') await tapWhenUp(rig, 'run.giveUp');
    await rig.until(() => rig.shell.place() === 'results');
    await rig.tick(30);
    expect(rig.texts()).toContain(t('results.stage', { n: '8-3' }));
    expect(rig.texts()).toContain(t('results.yards', { n: 2, total: 4 }));
    expect(rig.texts()).not.toContain(t('results.waves'));
    expect(rawKeys(rig.texts())).toEqual([]);
    expect(rig.faults).toEqual([]);
  });

  it.each([['?direct&yard=8-3', false], ['?direct&chapter=1', true]])('%s: a kick puts the hint away on the device: %s',
    async (query, told) => {
      const run = await liveRun({ query });
      const kick = { type: 'holyKick', owner: 0 } as unknown as SimEvent;
      run.game().onEvents([kick]);
      expect(loadSettings(run.platform.storage).kickTold).toBe(told);
    });

  it('shows both signs whole while its doors stand open, and changes yards in the dark, not at once', async () => {
    const run = await liveRun({ query: '?direct&yard=8-3&wave=4' });
    run.steer('still');
    await run.untilSim((s) => s.wave === 4);
    const s = run.sim();
    s.waveKills = s.yard!.quota;
    await run.untilSim((x) => x.yard!.stage!.doors.length > 0, 600);
    // the cards are their own tests' to show
    s.yard!.stage!.picks.fill(0);
    s.gems.length = 0;
    await run.ticks(30);
    const game = run.game();
    const yard = game['yard']!;
    const signs = yard['doors']!['signs'];
    const { width, height } = game['app'].screen;
    const gates = yardGates(!!s.config.wide);
    const p = s.players[0];
    for (const { gate } of s.yard!.stage!.doors) {
      p.x = p.px = gates[gate].x;
      p.y = p.py = gates[gate].y + 200 * FP;
      for (let i = 0; i < 120; i++) game['draw'](1, 1 / 60, 1 / 60);
      const band = game['hudView'].band!;
      for (const sign of signs.children) {
        const b = sign.getBounds();
        expect(b.x).toBeGreaterThan(0);
        expect(b.x + b.width).toBeLessThan(width);
        expect(b.y).toBeGreaterThan(Math.max(band.bottom, band.column) + game['vp'].playY);
        expect(b.y + b.height).toBeLessThan(height);
      }
    }

    // through the door he stands at: the dark has fallen by the change, and clears with the run stopped
    const dark = yard['dark'];
    expect(dark.visible).toBe(false);
    let before = 0;
    run.steer({ x: 0, y: -1 });
    await run.untilSim((x) => {
      if (x.yard!.n === 1) before = dark.visible ? dark.alpha : 0;
      return x.yard!.n === 2;
    }, 600);
    run.steer('still');
    expect(before).toBeGreaterThan(0.5);
    game['draw'](1, 0, 1 / 60);
    expect(dark.alpha).toBe(1);
    for (let i = 0; i < 15; i++) game['draw'](1, 0, 1 / 60);
    expect(dark.visible).toBe(false);
    expect(run.faults).toEqual([]);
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

    // made-up state: the yard's last wave is felled, so its doors open and he walks to one whose sign deals no cards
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
      // a pair has at least one of these three (engine/doors.ts); the way to the hall is a door alone
      const { doors } = s.yard!.stage!;
      const { gate } = doors.find((d) => ['sutra', 'medicine', 'coin'].includes(d.sign)) ?? doors[0];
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
