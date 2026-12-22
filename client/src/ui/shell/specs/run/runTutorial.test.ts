import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '@hk/engine';
import { t } from '../../../../i18n';
import { TUTORIAL_AUTO, TUTORIAL_GEMS, TUTORIAL_MOVE } from '../../../hud/tutorial';
import { liveRun, playUntil } from '../../../../testkit/liveRun';
import { NO_PORTAL } from '../../../../platform/types';
import { HoverPointer } from '../../../../game/hoverSteer';

describe("the first run's tutorial on a live run", { timeout: 30_000 }, () => {
  it('asks the phone player to move, then teaches the kicks and the gems, then goes', async () => {
    const run = await liveRun({ save: {} });
    await run.ticks(TICK_RATE);
    // standing still, the move hint stays
    expect(run.texts()).toContain(t('tutorial.move'));
    run.steer({ x: 1, y: 0 });
    await playUntil(run, (s) => s.players[0].moving);
    await run.untilSim(() => run.texts().includes(t('tutorial.auto')), Math.ceil((TUTORIAL_MOVE + 1) * TICK_RATE) * 3);
    expect(run.texts()).not.toContain(t('tutorial.move'));
    run.steer('bot');
    await playUntil(run, () => run.texts().includes(t('tutorial.gems')), Math.ceil((TUTORIAL_AUTO + 1) * TICK_RATE) * 3);
    expect(run.texts()).not.toContain(t('tutorial.auto'));
    await playUntil(run, () => !run.texts().includes(t('tutorial.gems')), Math.ceil((TUTORIAL_GEMS + 1) * TICK_RATE) * 3);
    for (const k of ['tutorial.move', 'tutorial.auto', 'tutorial.gems'] as const) expect(run.texts()).not.toContain(t(k));
    expect(run.faults).toEqual([]);
  });

  it('names the keys on a desktop', async () => {
    const run = await liveRun({ save: {}, device: 'desktop' });
    await run.ticks(TICK_RATE);
    expect(run.texts()).toContain(t('tutorial.keys'));
    expect(run.texts()).toContain(t('tutorial.mouse'));
    expect(run.texts()).not.toContain(t('tutorial.move'));
  });

  it('holds a desktop first run on the click hint while the keys cannot reach it, and plays once they can', async () => {
    let reach = false;
    const told: string[] = [];
    const portal = { ...NO_PORTAL, gameplayStart: () => told.push('start'), gameplayStop: () => told.push('stop') };
    const run = await liveRun({ save: {}, device: 'desktop', keysReach: () => reach, portal });
    const at = run.sim().tick;
    await run.tick(TICK_RATE);
    expect(run.sim().tick).toBe(at);
    // what works already leads, the click that brings the keys under it
    expect(run.texts()).toContain(t('tutorial.hover'));
    expect(run.texts()).toContain(t('tutorial.click'));
    expect(run.texts()).not.toContain(t('tutorial.keys'));
    expect(told).not.toContain('start');
    reach = true;
    await run.ticks(TICK_RATE);
    expect(run.texts()).toContain(t('tutorial.keys'));
    expect(run.texts()).not.toContain(t('tutorial.click'));
    expect(told).toEqual(['start']);
    expect(run.faults).toEqual([]);
  });

  it('lets a held desktop first run go once the mouse moves over the game, the click hint staying until the keys reach it', async () => {
    // a portal's iframe sees the mouse before any click gives it the keys; the hint says moving it is enough
    const hover = new HoverPointer();
    const told: string[] = [];
    const portal = { ...NO_PORTAL, gameplayStart: () => told.push('start') };
    const run = await liveRun({ save: {}, device: 'desktop', keysReach: () => false, hover, portal });
    const at = run.sim().tick;
    await run.tick(TICK_RATE);
    expect(run.sim().tick).toBe(at);
    hover.move(100, 100);
    await run.ticks(TICK_RATE);
    expect(run.sim().tick).toBeGreaterThan(at);
    expect(told).toEqual(['start']);
    expect(run.texts()).toContain(t('tutorial.click'));
    expect(run.faults).toEqual([]);
  });

  it('keeps the pause panel off a held first run that the portal pauses, so the mouse still starts it', async () => {
    const hover = new HoverPointer();
    const run = await liveRun({ save: {}, device: 'desktop', keysReach: () => false, hover });
    const at = run.sim().tick;
    run.platform.hide();
    await run.tick(3);
    expect(run.texts()).not.toContain(t('run.resume'));
    expect(run.texts()).toContain(t('tutorial.click'));
    expect(run.sim().tick).toBe(at);
    hover.move(100, 100);
    await run.ticks(TICK_RATE);
    expect(run.sim().tick).toBeGreaterThan(at);
    // once it plays, going to the background opens the panel as before
    run.platform.hide();
    await run.tick(3);
    expect(run.texts()).toContain(t('run.resume'));
    expect(run.faults).toEqual([]);
  });

  it("holds a desktop's first run under a portal's own page though the game took the focus, until the mouse moves over it", async () => {
    const hover = new HoverPointer();
    let focus = true;
    const told: string[] = [];
    const portal = { ...NO_PORTAL, gameplayStart: () => told.push('start') };
    const run = await liveRun({ save: {}, device: 'desktop', keysReach: () => focus, covered: true, hover, portal });
    const at = run.sim().tick;
    await run.tick(TICK_RATE);
    // a click on the portal's page takes the focus and pauses the game: no pause panel over the hint
    focus = false;
    run.platform.hide();
    await run.tick(TICK_RATE);
    expect(run.sim().tick).toBe(at);
    expect(run.texts()).not.toContain(t('run.resume'));
    expect(run.texts()).toContain(t('tutorial.click'));
    expect(told).toEqual([]);
    hover.move(100, 100);
    await run.ticks(TICK_RATE);
    expect(run.sim().tick).toBeGreaterThan(at);
    expect(told).toEqual(['start']);
    expect(run.faults).toEqual([]);
  });

  it("holds a phone's first run under a portal's own page until a finger comes down, which steers at once", async () => {
    const told: string[] = [];
    const portal = { ...NO_PORTAL, gameplayStart: () => told.push('start') };
    const run = await liveRun({ save: {}, covered: true, portal });
    const at = run.sim().tick;
    await run.tick(TICK_RATE);
    // the portal pauses the game as its page takes the focus: no pause panel over the hint
    run.platform.hide();
    await run.tick(TICK_RATE);
    expect(run.sim().tick).toBe(at);
    expect(run.texts()).toContain(t('tutorial.move'));
    expect(run.texts()).not.toContain(t('run.resume'));
    expect(told).toEqual([]);
    const x = run.sim().players[0].x;
    run.platform.finger().down(1, 200, 600);
    run.platform.finger().move(1, 400, 600);
    await run.ticks(TICK_RATE);
    expect(run.sim().players[0].x).toBeGreaterThan(x);
    expect(told).toEqual(['start']);
    // from here on the background opens the panel as before
    run.platform.hide();
    await run.tick(3);
    expect(run.texts()).toContain(t('run.resume'));
    expect(run.faults).toEqual([]);
  });

  it("starts a phone's first run at once where no portal covers it, and a later run under one", async () => {
    for (const o of [{ save: {} }, { covered: true }]) {
      const run = await liveRun(o);
      const at = run.sim().tick;
      await run.ticks(TICK_RATE);
      expect(run.sim().tick).toBeGreaterThan(at);
    }
  });

  it("takes the first run's opening level-ups itself and says what it gained", async () => {
    const run = await liveRun({ save: {} });
    run.steer('bot');
    await run.untilSim((s) => s.players[0].level >= 2, 6000);
    await run.tick(2);
    const gained = run.texts().filter((s) => s.startsWith(t('card.gained', { name: '' }).trim()));
    expect(run.sim().players[0].offer).toEqual([]);
    expect(gained.length).toBe(1);
    expect(run.commands().some((c) => c.pick !== undefined && c.pick >= 0)).toBe(true);
  });
});
