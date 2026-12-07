import { DEFAULT_RUN, Engine, xpToNext } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { Autoplay, RUSH_SPEED } from './autoplay';

describe('Autoplay', () => {
  it('holds an offer on screen before the bot answers it, at once while rushing', () => {
    const e = new Engine({ ...DEFAULT_RUN, seed: 5, waves: 50 });
    const s = e.state;
    const bot = new Autoplay(0, 5);
    // a level-up hand at once: the hero one gem short of level 6
    const p = s.players[0];
    p.level = 5;
    p.xp = xpToNext(5);
    e.step([{ owner: 0, tick: e.nextTick, ...bot.move(s) }]);
    expect(s.players[0].offer.length).toBeGreaterThan(0);
    expect(bot.pick(s, 500)).toBeUndefined();
    const answer = bot.pick(s, 1000);
    // a card or a card action, never nothing once the wait is over
    expect(answer).toBeDefined();
    expect(answer!.pick !== undefined || !!answer!.reroll || !!answer!.ban || !!answer!.skip).toBe(true);
    const rush = new Autoplay(0, 5, 99);
    expect(rush.rushing(s)).toBe(true);
    expect(rush.pick(s, 0)).toBeDefined();
    expect(RUSH_SPEED).toBeGreaterThan(1);
  });
});
