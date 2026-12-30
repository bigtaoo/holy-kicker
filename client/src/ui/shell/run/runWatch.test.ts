import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_RUN, Engine, FIRST_RUN_PICK, FP, TICK_RATE, WAVES, isEliteWave, type Card, type SimEvent } from '@hk/engine';
import { t } from '../../../i18n';
import { BALANCE } from '../../../meta/balance';
import type { RunPast } from '../../../meta/falls';
import type { RunHud } from '../../hud/RunHud';
import { ALIVE_EVERY, RunWatch, firstGoal, nextChest, type RunWatchDeps, type WatchedGame } from './runWatch';
import { cardText } from '../../cards/cardText';
import { TUTORIAL_MOVE } from '../../hud/tutorial';

/** A HUD whose every method is a spy (RunWatch only calls them). */
function fakeHud(): RunHud & { calls: Record<string, unknown[][]> } {
  const calls: Record<string, unknown[][]> = {};
  const spies: Record<string, unknown> = { calls };
  return new Proxy(spies, {
    get: (target, key: string) => (target[key] ??= vi.fn((...args: unknown[]) => void (calls[key] ??= []).push(args))),
  }) as unknown as RunHud & { calls: Record<string, unknown[][]> };
}

function watch(teach: boolean, past?: RunPast, cam = { busy: false }, offer = { free: 0, ad: false }, steer = false,
  hold?: { reach(): boolean; start(): void }, waves = 50, gong?: () => void) {
  const game: WatchedGame = { engine: new Engine({ ...DEFAULT_RUN, waves, firstRun: teach }), paused: false, barUp: false,
    barsCovered: false, downCamBusy: () => cam.busy, pick: vi.fn(), slowMo: vi.fn(), endSlowMo: vi.fn() };
  const hud = fakeHud();
  const portal = { gameplayStart: vi.fn(), gameplayStop: vi.fn() };
  const net = { track: vi.fn() };
  const ads = { rewardedAvailable: () => Promise.resolve(offer.ad) };
  const end = vi.fn();
  const w = new RunWatch(game, hud, { chapter: 1, portal, ads, net, past, freeRevives: () => offer.free, kills: () => 9, keepRun: vi.fn(),
    end, steer, hold, gong }, teach);
  return { game, hud, net, w, end };
}

describe('RunWatch', () => {
  it('beats once a minute of play, not while paused, with where the run is', () => {
    const { game, net, w } = watch(false);
    const alive = () => vi.mocked(net.track).mock.calls.filter(([e]) => e === 'alive');
    for (let i = 0; i < ALIVE_EVERY - 1; i++) w.update(1);
    game.paused = true;
    for (let i = 0; i < 30; i++) w.update(1);
    expect(alive()).toHaveLength(0);
    game.paused = false;
    w.update(5); // a stalled frame counts as one second at most
    expect(alive()).toEqual([['alive', { chapter: 1, wave: 1, level: 1, kills: 9, card: false }]]);
  });

  it('starts a first run live, with the move hint up, whether or not the player gives input', () => {
    const { game, hud, w } = watch(true);
    expect(game.paused).toBe(false);
    expect(hud.calls.setTutorial?.[0]).toEqual(['move']);
    for (let i = 0; i < 60; i++) w.update(1 / 30);
    expect(game.paused).toBe(false);
    expect(w.tutorial?.step).toBe('move');
  });

  it('takes the move hint away when the monk falls, and back up on a revive', () => {
    const { game, hud, w } = watch(true);
    w.update(1 / 30);
    game.engine.state.outcome = 'lost';
    w.update(1 / 30);
    expect(hud.calls.setTutorial?.at(-1)?.[0]).toBe('done');
    game.engine.state.outcome = 'playing';
    w.update(1 / 30);
    expect(hud.calls.setTutorial?.at(-1)?.[0]).toBe('move');
  });

  it('holds a desktop first run still while the keys cannot reach the game, and starts it once they can', () => {
    let reach = false;
    const start = vi.fn();
    const { game, net, w } = watch(true, undefined, undefined, undefined, false, { reach: () => reach, start: () => {
      start();
      game.paused = false;
    } });
    expect(w.held).toBe(true);
    expect(game.paused).toBe(true);
    for (let i = 0; i < 30 * 10; i++) w.update(1 / 30);
    expect(start).not.toHaveBeenCalled();
    reach = true;
    w.update(1 / 30);
    expect([w.held, game.paused, start.mock.calls.length]).toEqual([false, false, 1]);
    // the held seconds are not the run's
    expect(vi.mocked(net.track).mock.calls.filter(([e]) => e === 'tutorial')).toEqual([['tutorial', { step: 'move', secs: 0 }]]);
  });

  it('lets a Resume start a held run, and holds neither a desktop whose keys reach nor a run that teaches nothing', () => {
    const start = vi.fn();
    const held = watch(true, undefined, undefined, undefined, false, { reach: () => false, start });
    held.game.paused = false;
    held.w.update(1 / 30);
    expect([held.w.held, start.mock.calls.length]).toEqual([false, 0]);
    expect(watch(true, undefined, undefined, undefined, false, { reach: () => true, start }).w.held).toBe(false);
    const replay = watch(false, undefined, undefined, undefined, false, { reach: () => false, start });
    expect([replay.w.held, replay.game.paused]).toEqual([false, false]);
  });

  it('moves the tutorial on once the hero has walked, and reports each step as it is reached', () => {
    const { game, net, w } = watch(true);
    const told = () => vi.mocked(net.track).mock.calls.filter(([e]) => e === 'tutorial').map(([, p]) => p);
    w.update(1 / 30);
    expect(told()).toEqual([{ step: 'move', secs: 0 }]);
    // standing still for a while, the pause panel left out of the run's seconds
    for (let i = 0; i < 30 * 4; i++) w.update(1 / 30);
    game.paused = true;
    w.update(20);
    game.paused = false;
    game.engine.state.players[0].moving = true;
    const frames = Math.ceil((TUTORIAL_MOVE * 30) + 1);
    for (let i = 0; i < frames; i++) w.update(1 / 30);
    expect(w.tutorial?.step).toBe('auto');
    for (let i = 0; i < 30 * 8; i++) w.update(1 / 30);
    expect(w.tutorial?.step).toBe('done');
    expect(told()).toEqual([{ step: 'move', secs: 0 }, { step: 'auto', secs: 5 }, { step: 'gems', secs: 8 }, { step: 'done', secs: 12 }]);
  });

  it("takes the first run's opening cards (the first, the one it steers to), then deals them once the player moved", () => {
    const { game, hud, w } = watch(true);
    const p = game.engine.state.players[0];
    for (let i = 0; i < BALANCE.firstRun.autoPicks; i++) {
      p.offer = [{ kind: 'passive', id: 'rice' }, { kind: 'spell', id: 'palm' }, { kind: 'spell', id: 'bolt' }];
      w.update(1 / 30);
      expect(game.pick).toHaveBeenLastCalledWith(0);
    }
    expect(hud.calls.say).toHaveLength(BALANCE.firstRun.autoPicks);
    expect(hud.calls.say?.[0]).toEqual([t('card.gained', { name: cardText({ kind: 'passive', id: 'rice' }, p).name })]);
    expect(hud.calls.showOffer).toBeUndefined();
    // before the player moved the first card is still taken
    p.offer = [{ kind: 'passive', id: 'iron' }, { kind: 'passive', id: 'eye' }, { kind: 'passive', id: 'rice' }];
    w.update(1 / 30);
    expect(game.pick).toHaveBeenLastCalledWith(0);
    // a shrine's choice is the player's
    p.offer = [{ kind: 'shrine', id: 'heal' }, { kind: 'shrine', id: 'insight' }];
    w.update(1 / 30);
    expect(hud.calls.showOffer).toHaveLength(1);
    p.offer = [];
    w.update(1 / 30);
    p.moving = true;
    for (let i = 0; i < Math.ceil(TUTORIAL_MOVE * 30) + 1; i++) w.update(1 / 30);
    expect(w.tutorial?.step).toBe('auto');
    p.offer = [{ kind: 'spell', id: 'bolt' }, { kind: 'spell', id: 'incense' }, { kind: 'spell', id: 'bell' }];
    w.update(1 / 30);
    expect(hud.calls.showOffer).toHaveLength(2);
    expect(game.pick).toHaveBeenCalledTimes(BALANCE.firstRun.autoPicks + 1);
  });

  it("plays the hand pick's beat on the engine's pick event, also when the next offer came in the same tick", () => {
    const { game, hud, w } = watch(false);
    const p = game.engine.state.players[0];
    p.offer = [{ kind: 'spell', id: 'talisman' }, { kind: 'spell', id: 'bolt' }];
    p.hand = true;
    w.update(1 / 30);
    expect(hud.calls.showOffer?.[0][4]).toBe(true);
    // the pick levels up again at once: the engine deals the next offer in the pick's tick
    w.see([{ type: 'pick', owner: 0, kind: 'spell', id: 'bolt' }]);
    p.offer = [{ kind: 'spell', id: 'palm' }, { kind: 'spell', id: 'incense' }, { kind: 'spell', id: 'bell' }];
    p.hand = false;
    w.update(1 / 30);
    expect(game.slowMo).toHaveBeenCalledTimes(1);
    expect(hud.calls.say).toEqual([[t('card.gained', { name: cardText({ kind: 'spell', id: 'bolt' }, p).name })]]);
    expect(hud.calls.showOffer?.[1][4]).toBe(false);
    // its pick is an ordinary one
    w.see([{ type: 'pick', owner: 0, kind: 'spell', id: 'palm' }]);
    p.offer = [];
    w.update(1 / 30);
    expect(game.slowMo).toHaveBeenCalledTimes(1);
  });

  it('toasts a synergy tier the pick lights, with the bell, and nothing for a pick that lights none', () => {
    const gong = vi.fn();
    const { game, hud, w } = watch(false, undefined, undefined, undefined, false, undefined, 50, gong);
    const p = game.engine.state.players[0];
    p.spells.push({ id: 'incense', level: 1, cd: 0 } as (typeof p.spells)[number]);
    w.see([{ type: 'pick', owner: 0, kind: 'spell', id: 'incense' }]);
    expect([hud.calls.say, gong.mock.calls.length]).toEqual([undefined, 0]);
    p.passives.push({ id: 'oil', level: 1 });
    w.see([{ type: 'pick', owner: 0, kind: 'passive', id: 'oil' }]);
    expect(hud.calls.say).toHaveLength(1);
    expect(gong).toHaveBeenCalledTimes(1);
  });

  it('plays the beat for a hand-picked card that took itself, naming it once', () => {
    const { game, hud, w } = watch(true);
    const p = game.engine.state.players[0];
    p.level = FIRST_RUN_PICK.level;
    p.offer = [{ kind: 'spell', id: 'talisman' }, { kind: 'spell', id: 'bolt' }];
    p.hand = true;
    w.update(1 / 30);
    expect(game.pick).toHaveBeenLastCalledWith(0);
    expect(hud.calls.say).toBeUndefined();
    w.see([{ type: 'pick', owner: 0, kind: 'spell', id: 'talisman' }]);
    expect(game.slowMo).toHaveBeenCalledTimes(1);
    expect(hud.calls.say).toEqual([[t('card.gained', { name: cardText({ kind: 'spell', id: 'talisman' }, p).name })]]);
  });

  it("lands the first run's first elite down as a hit-stop on it, once, with a stamp", () => {
    const { game, hud, w } = watch(true, undefined, undefined, undefined, false, undefined, BALANCE.firstRun.waves);
    w.see([{ type: 'eliteDown', id: 1, x: 300 * FP, y: -120 * FP }]);
    expect(game.slowMo).toHaveBeenCalledWith('elite', 300, -120);
    expect(hud.calls.stamp).toEqual([[t('run.eliteDown')]]);
    w.see([{ type: 'eliteDown', id: 2, x: 0, y: 0 }]);
    expect(game.slowMo).toHaveBeenCalledTimes(1);
  });

  it('plays no elite beat on a later run', () => {
    const { game, w } = watch(false);
    w.see([{ type: 'eliteDown', id: 1, x: 0, y: 0 }]);
    expect(game.slowMo).not.toHaveBeenCalled();
  });

  it('titles a hand by what dealt it: a level gained, or a bonus pick', () => {
    const { game, hud, w } = watch(false);
    const p = game.engine.state.players[0];
    const deal = () => {
      p.offer = [{ kind: 'spell', id: 'palm' }, { kind: 'spell', id: 'bolt' }];
      w.update(1 / 30);
      return hud.calls.showOffer.at(-1)![0];
    };
    const pick: SimEvent = { type: 'pick', owner: 0, kind: 'spell', id: 'palm' };
    const level: SimEvent = { type: 'levelUp', owner: 0, level: 2 };
    // a hand already up when the watch begins (a resumed run)
    expect(deal()).toBe(t('card.levelUp'));
    // two levels at once: the second hand comes in the first one's tick
    w.see([pick, level]);
    expect(deal()).toBe(t('card.levelUp'));
    // rerolled, it stays that level's
    w.see([{ type: 'cards', owner: 0, action: 'reroll' }]);
    expect(deal()).toBe(t('card.levelUp'));
    // a yard's pick straight after it, picked or skipped, and one after a while without cards
    w.see([pick]);
    expect(deal()).toBe(t('card.bonus'));
    w.see([pick, level, { type: 'cards', owner: 0, action: 'skip' }]);
    expect(deal()).toBe(t('card.bonus'));
    p.offer = [];
    w.update(1 / 30);
    expect(deal()).toBe(t('card.bonus'));
    // another hero's level is not this one's
    w.see([{ ...level, owner: 1 }]);
    expect(deal()).toBe(t('card.bonus'));
  });

  it("says under the merchant's title what the wares are paid from, and marks the tea a whole hero has no use for", () => {
    const { game, hud, w } = watch(false);
    const p = game.engine.state.players[0];
    const wares = (): Card[] => [{ kind: 'wayside', id: 'tea' }, { kind: 'wayside', id: 'wine' }, { kind: 'wayside', id: 'walk' }];
    const notes = () => (hud.calls.showOffer.at(-1)![1] as { note?: string }[]).map((c) => c.note);
    p.offer = wares();
    w.update(1 / 30);
    expect(hud.calls.showOffer.at(-1)![0]).toBe(t('site.title.merchant'));
    expect(hud.calls.showOffer.at(-1)![6]).toBe(t('site.paid'));
    expect(notes()).toEqual([t('site.full'), undefined, undefined]);
    p.hp = p.maxHp - 1;
    p.offer = wares();
    w.update(1 / 30);
    expect(notes()).toEqual([undefined, undefined, undefined]);
    // the altar takes blood, not copper: the panel's own line
    p.offer = [{ kind: 'wayside', id: 'blood' }, { kind: 'wayside', id: 'walk' }];
    w.update(1 / 30);
    expect(hud.calls.showOffer.at(-1)![6]).toBeUndefined();
  });

  it('deals every card on a later run', () => {
    const { game, hud, w } = watch(false);
    game.engine.state.players[0].offer = [{ kind: 'spell', id: 'palm' }, { kind: 'spell', id: 'bolt' }, { kind: 'spell', id: 'incense' }];
    w.update(1 / 30);
    expect(game.pick).not.toHaveBeenCalled();
    expect(hud.calls.showOffer).toHaveLength(1);
  });

  it("suggests the healing incense to a new player, the bot's card to anyone else", () => {
    const offer = () => [{ kind: 'spell', id: 'palm' }, { kind: 'spell', id: 'bomb' }, { kind: 'spell', id: 'incense' }];
    // the bot's card: the kicker's own Thunder Fire (engine MONK_LEAN) over the palm and the incense
    for (const [steer, card] of [[true, 2], [false, 1]] as const) {
      const { game, hud, w } = watch(false, undefined, undefined, undefined, steer);
      const p = game.engine.state.players[0];
      p.spells.push({ id: 'incense', level: 1, cd: 0, evolved: false }, { id: 'bomb', level: 1, cd: 0, evolved: false });
      p.offer = offer() as typeof p.offer;
      w.update(1 / 30);
      expect(hud.calls.showOffer[0][2]).toBe(card);
    }
  });

  it('teaches nothing on a later run', () => {
    const { game, hud, w } = watch(false);
    w.update(1 / 30);
    expect(w.tutorial).toBeNull();
    expect(hud.calls.setTutorial).toBeUndefined();
    expect(game.paused).toBe(false);
  });

  it('shows the kick hint at the first charge until the hero kicks, and only while the device is due one', () => {
    const { game, hud } = watch(false);
    const told = { due: true, done: 0 };
    const kickHint = { due: () => told.due, done: () => void (told.done++, (told.due = false)), key: 'KeyK' };
    const d: RunWatchDeps = { chapter: 1, portal: { gameplayStart: vi.fn(), gameplayStop: vi.fn() }, ads: { rewardedAvailable: vi.fn() },
      net: { track: vi.fn() }, freeRevives: () => 0, kills: () => 0, keepRun: vi.fn(), end: vi.fn(), kickHint };
    const w = new RunWatch(game, hud, d, false);
    expect(hud.kickKey).toBe('KeyK');
    w.update(1 / 30);
    expect(hud.calls.setTutorial).toBeUndefined();
    w.see([{ type: 'kickReady', owner: 1 }]);
    w.update(1 / 30);
    expect(hud.calls.setTutorial).toBeUndefined();
    w.see([{ type: 'kickReady', owner: 0 }]);
    w.update(1 / 30);
    expect(hud.calls.setTutorial?.at(-1)?.[0]).toBe('kick');
    w.see([{ type: 'kickRing', owner: 0, x: 0, y: 0, radius: 1, n: 2 }]);
    w.update(1 / 30);
    expect(hud.calls.setTutorial?.at(-1)?.[0]).toBe('done');
    expect(told.done).toBe(1);
    // a device that has kicked is never shown it again
    const again = new RunWatch(game, fakeHud(), d, false);
    again.see([{ type: 'kickReady', owner: 0 }]);
    again.update(1 / 30);
    expect(told.done).toBe(1);
  });

  it('in the kickhint spot arm, slows the game as the hint first shows, keeps it up and ends the beat on the kick', () => {
    const { hud } = watch(false);
    const game: WatchedGame = { engine: new Engine(DEFAULT_RUN), paused: false, barUp: false, barsCovered: false, downCamBusy: () => false,
      pick: vi.fn(), slowMo: vi.fn(), endSlowMo: vi.fn() };
    const kickHint = { due: () => true, done: vi.fn(), key: 'Space', spot: true };
    const w = new RunWatch(game, hud, { chapter: 1, portal: { gameplayStart: vi.fn(), gameplayStop: vi.fn() },
      ads: { rewardedAvailable: vi.fn() }, net: { track: vi.fn() }, freeRevives: () => 0, kills: () => 0, keepRun: vi.fn(), end: vi.fn(),
      kickHint }, false);
    w.see([{ type: 'kickReady', owner: 0 }]);
    w.update(1 / 30);
    expect(game.slowMo).toHaveBeenCalledWith('kick');
    for (let i = 0; i < 30; i++) w.update(1);
    expect(game.slowMo).toHaveBeenCalledTimes(1);
    expect(hud.calls.setTutorial?.at(-1)?.[0]).toBe('kick');
    w.see([{ type: 'holyKick', owner: 0, id: 1, x: 0, y: 0, dx: 0, dy: 0 }]);
    expect(game.endSlowMo).toHaveBeenCalledWith('kick');
    expect(w.kicks).toBe(1);
    w.update(1 / 30);
    expect(hud.calls.setTutorial?.at(-1)?.[0]).toBe('done');
  });

  /** Fells the hero on `wave` at `level`, with no revive left unless `revives` says so. */
  function fell(game: WatchedGame, wave: number, level = 1, revives = 0): void {
    const s = game.engine.state;
    s.wave = wave;
    s.outcome = 'lost';
    s.players[0].dead = true;
    s.players[0].revives = revives;
    s.players[0].level = level;
  }

  const blow = (src: 'bullet' | 'slam', owner = 0, value = 5): SimEvent => ({ type: 'hurt', owner, value, src, x: 0, y: 0 });

  it('goes straight to the results with no revive left, knowing what dealt the last blow', () => {
    const { game, hud, w, end } = watch(false);
    w.see([blow('slam'), blow('bullet')]);
    // blows to another hero, or ones that dealt nothing, do not count
    w.see([blow('slam', 1), blow('slam', 0, 0)]);
    fell(game, 1);
    w.update(1 / 30);
    expect(w.fall?.cause).toBe('bullet');
    expect(end).toHaveBeenCalledTimes(1);
    expect(hud.calls.showDown).toBeUndefined();
  });

  it('offers a free revive from training on the death panel, with the cause', () => {
    const { game, hud, w, end } = watch(false, undefined, undefined, { free: 1, ad: false });
    fell(game, 1, 1, 1);
    w.update(1 / 30);
    expect(hud.calls.showDown).toEqual([['free', expect.objectContaining({ cause: 'crowd' })]]);
    expect(end).not.toHaveBeenCalled();
  });

  it('spins while the host is asked, then offers the ad revive only when it can play one, else ends the run', async () => {
    const a = watch(false, undefined, undefined, { free: 0, ad: true });
    fell(a.game, 1, 1, 1);
    a.w.update(1 / 30);
    expect(a.hud.calls.showDown?.[0][0]).toBe('checking');
    await Promise.resolve();
    expect(a.hud.calls.showDown?.[1][0]).toBe('ad');
    const b = watch(false, undefined, undefined, { free: 0, ad: false });
    fell(b.game, 1, 1, 1);
    b.w.update(1 / 30);
    await Promise.resolve();
    expect(b.hud.calls.showDown?.map((c) => c[0])).toEqual(['checking']);
    expect(b.end).toHaveBeenCalledTimes(1);
  });

  it('holds a run back from the revive on the click hint while the keys stayed with the portal page', () => {
    let reach = false;
    const start = vi.fn();
    const { game, hud, w } = watch(false, undefined, undefined, { free: 0, ad: true }, false, { reach: () => reach, start: () => {
      start();
      game.paused = false;
    } });
    expect(w.held).toBe(false);
    fell(game, 3, 1, 1);
    w.update(1 / 30);
    // the ad paid: the engine stands the hero up
    game.engine.state.outcome = 'playing';
    w.update(1 / 30);
    w.update(1 / 30);
    expect([w.held, game.paused]).toEqual([true, true]);
    expect(hud.calls.setTutorial?.at(-1)).toEqual(['move', 2]);
    reach = true;
    w.update(1 / 30);
    expect([w.held, game.paused, start.mock.calls.length]).toEqual([false, false, 1]);
    expect(hud.calls.setTutorial?.at(-1)?.[0]).toBe('done');
  });

  it('blames the horde when no blow was seen, and too few levels whatever the blow', () => {
    const a = watch(false);
    fell(a.game, 1);
    a.w.update(1 / 30);
    expect(a.w.fall?.cause).toBe('crowd');
    const b = watch(false);
    b.w.see([blow('bullet')]);
    fell(b.game, 30, 1);
    b.w.update(1 / 30);
    expect(b.w.fall?.cause).toBe('level');
  });

  it('holds the end of the run back while the kill cam runs', () => {
    const cam = { busy: true };
    const { game, w, end } = watch(false, undefined, cam);
    fell(game, 1);
    w.update(1 / 30);
    expect(end).not.toHaveBeenCalled();
    expect(w.downShown).toBe(false);
    cam.busy = false;
    w.update(1 / 30);
    expect(end).toHaveBeenCalledTimes(1);
  });

  it('measures the fall against the chapter past: the nearest goal', () => {
    const { game, w } = watch(false, { best: 0, chests: 0, fell: 0 });
    fell(game, 49);
    w.update(1 / 30);
    expect(w.fall).toEqual(expect.objectContaining({ goal: { kind: 'clear', wave: 50, n: 2 } }));
  });

  it('marks the last fall until the run gets past it, and cheers that wave', () => {
    const { game, hud, w } = watch(false, { best: 0, chests: 0, fell: 3 });
    const s = game.engine.state;
    for (const wave of [1, 2, 3, 4, 5]) {
      s.wave = wave;
      w.update(1 / 30);
    }
    expect(hud.calls.setLastFall?.map((c) => c[0])).toEqual([3, 3, 3, 0, 0]);
    expect(hud.calls.announce?.map((c) => c[3])).toEqual([null, null, null, t('run.brokeThrough'), null]);
  });

  it('cheers a new record, louder than a broken-through fall, once the run clears more than the best', () => {
    const { game, hud, w } = watch(false, { best: 3, chests: 0, fell: 2 });
    const s = game.engine.state;
    for (const wave of [1, 2, 3, 4, 5, 6]) {
      s.wave = wave;
      w.update(1 / 30);
    }
    expect(hud.calls.announce?.map((c) => [c[3], c[4]])).toEqual([
      [null, false],
      [null, false],
      [t('run.brokeThrough'), false],
      [null, false],
      [t('run.newRecord'), true],
      [null, false],
    ]);
  });

  it('marks nothing on a run with no past fall', () => {
    const { game, hud, w } = watch(false);
    game.engine.state.wave = 1;
    w.update(1 / 30);
    expect(hud.calls.setLastFall).toEqual([[0]]);
  });
});

describe('the goal line of a first run', () => {
  const at = BALANCE.firstRun.chestWave;

  it('meets the first hand pick and an elite wave', () => {
    expect(BALANCE.firstRun.autoPicks + 2).toBe(FIRST_RUN_PICK.level);
    expect(isEliteWave(at, BALANCE.firstRun.waves)).toBe(true);
  });

  it('counts down to the elite, then to the chest its wave pays, then gives way', () => {
    expect(nextChest(1, 0, true)).toBe(at);
    expect(nextChest(1, 0)).toBe(BALANCE.chests[0].wave);
    expect(nextChest(at + 1, 1, true)).toBe(BALANCE.chests[1].wave);
    const last = BALANCE.firstRun.waves;
    expect(firstGoal(1, 0, at, last)).toBe(t('run.eliteIn', { n: ((at - 1) * WAVES.ticks) / TICK_RATE }));
    expect(firstGoal(at - 1, WAVES.ticks - 1, at, last)).toBe(t('run.eliteIn', { n: 1 }));
    expect(firstGoal(at, 0, at, last)).toBe(t('run.chestIn', { n: WAVES.ticks / TICK_RATE }));
    expect(firstGoal(at, WAVES.ticks + 30, at, last)).toBe(t('run.chestIn', { n: 0 }));
    // past the first chest: the next elite, then the boss that ends the run
    const chest = nextChest(at + 1, 1, true);
    const elite = at + WAVES.eliteEvery;
    expect(isEliteWave(elite, last)).toBe(true);
    expect(firstGoal(at + 1, 0, chest, last)).toBe(t('run.eliteIn', { n: ((elite - at - 1) * WAVES.ticks) / TICK_RATE }));
    expect(firstGoal(elite, 0, chest, last)).toBe(t('run.eliteIn', { n: (WAVES.eliteEvery * WAVES.ticks) / TICK_RATE }));
    expect(firstGoal(last - 1, WAVES.ticks / 2, chest, last)).toBe(t('run.bossIn', { n: Math.ceil(WAVES.ticks / 2 / TICK_RATE) }));
    expect(firstGoal(last, 0, chest, last)).toBeNull();
  });
});
