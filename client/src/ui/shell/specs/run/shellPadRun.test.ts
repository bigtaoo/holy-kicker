import { describe, expect, it } from 'vitest';
import { Bot } from '@hk/engine/bot/bot';
import { KICK, type LocalInputSource, type SimState } from '@hk/engine';
import { t } from '../../../../i18n';
import { padSnap } from '../../../../testkit/pad';
import { TICK_MS } from '../../../../testkit/liveRun';
import { CARD_LOCK } from '../../../cards/cardGate';
import { clearedChapterOne, deviceWith, rigShell, settle, type ShellRig } from '../../../../testkit/testShell';

// A whole run by gamepad alone (docs/design.md "Controls"): the real Shell with a simulated pad
// fed through the input hub each frame, as the web hosts poll navigator.getGamepads(). The D-pad
// and A start the run from the lobby, the left stick steers the hero (the balance bot's way), the
// D-pad and A pick every card, Start pauses and B resumes, X sends the Holy Kick, and A and B
// walk the results back to the lobby. No touch, key or test hook reaches the game on the way.

const A = 0, B = 1, X = 2, START = 9, DOWN = 13, RIGHT = 15;

interface PadRun extends ShellRig {
  /** Buttons held in the next frames, with the stick. */
  hold(buttons: number[]): void;
  /** One tick-long frame with the pad's state polled first. */
  frame(): Promise<void>;
  /** Presses and lets go of `b`, a frame each. */
  press(b: number): Promise<void>;
  sim(): SimState;
}

async function padRun(query: string): Promise<PadRun> {
  const rig = await rigShell({ storage: deviceWith(clearedChapterOne()), device: 'desktop', query });
  await rig.shell.start();
  await rig.until(() => rig.shell.place() === 'lobby');
  await rig.tick(2);
  const hub = rig.platform.input;
  const sim = () => rig.shell.run!.engine.state;
  let clock = 0;
  let held: number[] = [];
  let bot: Bot | null = null;
  // the stick: the bot's direction once a run is on, at rest otherwise
  const stick = () => {
    if (rig.shell.place() !== 'run' || !rig.shell.run) return { x: 0, y: 0 };
    bot ??= new Bot(0, 'skilled', sim().config.seed);
    const c = bot.command(sim());
    const a = (c.moveBrad / 65536) * 2 * Math.PI;
    return c.moveMag ? { x: Math.cos(a), y: Math.sin(a) } : { x: 0, y: 0 };
  };
  const frame = async () => {
    const s = stick();
    hub.padFrame(padSnap(held, s.x, s.y), clock += TICK_MS);
    await new Promise<void>((r) => setImmediate(r));
    rig.app.ticker.update(rig.app.ticker.lastTime + TICK_MS);
  };
  const press = async (b: number) => {
    held = [b];
    await frame();
    held = [];
    await frame();
    await settle();
  };
  return Object.assign(rig, { hold: (b: number[]) => (held = b), frame, press, sim });
}

describe('a run by gamepad', { timeout: 60_000 }, () => {
  it('starts, steers, picks cards, pauses, kicks and ends the run, then walks the results back to the lobby', async () => {
    // a short boss run with the Holy Kick: wave 49 of the chapter after the cleared one
    const run = await padRun('?wave=49');
    await run.press(DOWN);
    expect(run.shell.nav.current?.label).toBe('play');
    await run.press(A);
    await run.until(() => run.shell.place() === 'run');
    await run.tick(2);
    const p = () => run.sim().players[0];
    // the hero cannot fall: the test is about the pad, not the fight
    p().maxHp = p().hp = 1_000_000;
    const start = { x: p().x, y: p().y };

    let cards = 0;
    let paused = false;
    let kicked = false;
    for (let f = 0; f < 9000 && run.sim().outcome === 'playing'; f++) {
      const s = run.sim();
      if (s.players[0].offer.length > 0) {
        // a card: wait out the lock, then the D-pad shows the focus and A takes it
        for (let i = 0; i < Math.ceil(CARD_LOCK * 30) + 4; i++) await run.frame();
        await run.press(RIGHT);
        await run.press(A);
        await run.tick(1);
        if (run.sim().players[0].offer.length === 0) cards++;
        else throw new Error(`the card did not take A: ${JSON.stringify(run.texts())}`);
        continue;
      }
      if (!paused && s.tick > 90) {
        paused = true;
        await run.press(START);
        expect(run.shell.run!.paused).toBe(true);
        expect(run.texts()).toContain(t('run.paused'));
        const at = run.sim().tick;
        for (let i = 0; i < 10; i++) await run.frame();
        expect(run.sim().tick).toBe(at);
        await run.press(B);
        await run.tick(2);
        expect(run.shell.run!.paused).toBe(false);
        continue;
      }
      if (!kicked && paused && s.players[0].charge !== undefined) {
        // a full charge (the kills would fill it on a longer run): X sends it
        s.players[0].charge = KICK.full;
        kicked = true;
        await run.press(X);
        continue;
      }
      if (s.boss && s.wave >= s.config.waves && s.boss.hp > 1) s.boss.hp = 1;
      await run.frame();
    }
    expect(run.sim().outcome).toBe('won');
    // the stick moved the hero, and every card came by the pad
    expect(Math.hypot(p().x - start.x, p().y - start.y)).toBeGreaterThan(0);
    expect(cards).toBeGreaterThan(0);
    expect(paused).toBe(true);
    expect(kicked).toBe(true);
    expect((run.shell.run!.engine.input as LocalInputSource).history.some((c) => c.kick)).toBe(true);

    // the kill cam, then the results, walked back to the lobby by A and B
    for (let i = 0; i < 400 && run.shell.place() !== 'results'; i++) await run.frame();
    expect(run.shell.place()).toBe('results');
    for (let i = 0; i < 400 && run.shell.place() !== 'lobby'; i += 30) {
      await run.tick(30);
      await run.press(B);
      if (run.shell.place() !== 'lobby') await run.press(A);
    }
    expect(run.shell.place()).toBe('lobby');
    // the run noted who it met
    expect(run.store.load().foes.length).toBeGreaterThan(0);
    expect(run.faults).toEqual([]);
  });
});
