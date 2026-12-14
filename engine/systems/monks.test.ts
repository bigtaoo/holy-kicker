import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, HERO, type RunConfig } from '../config';
import { OPENING_DEAL, type MonkId } from '../content';
import { Engine } from '../Engine';
import { maxHpOf, openingSpells, stat } from './build';
import { monkBonus } from './monks';

// The monks' stats (docs/content.md "Monks"), added to the gear's; their kicks are in kickMoves.test.ts.

function engine(monk: MonkId): Engine {
  const run: RunConfig = { ...DEFAULT_RUN, waves: 50, monk, bonus: { maxHp: 20 } };
  return new Engine(run);
}

describe('monks', () => {
  it('adds the monk stats to the gear', () => {
    expect(monkBonus({ maxHp: 20, attack: 5 }, 'fat')).toEqual({ maxHp: 40, attack: 5, speed: -15 });
    expect(monkBonus({ maxHp: 20 }, 'novice')).toEqual({ maxHp: 20, speed: 20, xp: 15 });
    expect(monkBonus({ maxHp: 20 }, 'kicker')).toEqual({ maxHp: 35, crit: 10, regen: 5 });
    const fat = engine('fat').state.players[0];
    expect(fat.hp).toBe(maxHpOf(fat));
    expect(fat.maxHp).toBe(Math.trunc((HERO.hp * 140) / 100));
    expect(stat(engine('novice').state.players[0], 'speed')).toBe(20);
  });

  it("opens with the fat monk's Golden Bell, never a sutra's spell", () => {
    expect(openingSpells(engine('fat').state.players[0])).toEqual([...OPENING_DEAL.spells, 'bell', 'wooden']);
    expect(openingSpells(engine('kicker').state.players[0])).toEqual(OPENING_DEAL.spells);
    expect(openingSpells(engine('novice').state.players[0])).toEqual(OPENING_DEAL.spells);
  });
});
