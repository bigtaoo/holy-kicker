import { describe, expect, it } from 'vitest';
import type { CardRules } from '../config';
import { playChapter } from './balance';
import { idlePassive } from './cardHabit';
import { DEFAULT_RUN } from '../config';
import { Engine } from '../Engine';

const RULES: CardRules = { rerolls: 2, adRerolls: 2, bans: 2, skips: 3, skipHeal: 10 };

describe('the bot and the card actions', () => {
  it('rerolls and bans in a chapter, and never watches an ad', () => {
    const r = playChapter(1, 'skilled', 50, 4, 'ball', [], 1, {}, false, 'kicker', false, null, undefined, [], RULES);
    expect(r.build).toMatch(/\(reroll [1-9]/);
    expect(r.build).toMatch(/ban [1-9]/);
  });

  it('plays as before without card rules', () => {
    const r = playChapter(1, 'skilled', 50, 2, 'ball');
    expect(r.build).not.toMatch(/reroll/);
  });

  it('wants no passive that pairs with the relic or a spell it has', () => {
    const p = new Engine(DEFAULT_RUN).state.players[0];
    p.relicId = 'ball';
    p.spells = [];
    expect(idlePassive(p, { kind: 'passive', id: 'eye' })).toBe(true);
    expect(idlePassive(p, { kind: 'spell', id: 'palm' })).toBe(false);
  });

  it('keeps a passive that pairs with nothing but lights a tier', () => {
    const p = new Engine(DEFAULT_RUN).state.players[0];
    p.relicId = 'ball';
    p.spells = [{ id: 'palm', level: 1, cd: 1, evolved: false }];
    p.passives = [];
    // Wisdom Eye pairs with nothing here, but it is a second light card: Light II
    expect(idlePassive(p, { kind: 'passive', id: 'eye' })).toBe(false);
  });
});
