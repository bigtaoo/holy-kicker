import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, type CardRules, type RunConfig } from '../config';
import { OFFER_SIZE, xpToNext, type Card } from '../content';
import { Engine } from '../Engine';
import { hashState } from '../hash';
import type { PlayerCommand } from '../input';
import { actionable, actionsLeft, cardRules } from './cardActions';
import { cardPool, openShrine } from './build';

const RULES: CardRules = { rerolls: 2, adRerolls: 1, bans: 2, skips: 1, skipHeal: 10 };
const CHAPTER: RunConfig = { ...DEFAULT_RUN, waves: 50, cards: RULES };

function cmd(e: Engine, extra: Partial<PlayerCommand> = {}): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0, ...extra };
}

/** A quiet chapter (no horde, the hero untouchable) with a level-up hand open at `level`. */
function handAt(level = 6, config: RunConfig = CHAPTER): Engine {
  const e = new Engine(config);
  e.state.mobs.length = 0;
  const p = e.state.players[0];
  p.hurtCd = 1e6;
  p.level = level - 1;
  p.xp = xpToNext(level - 1);
  e.step([cmd(e)]);
  expect(p.offer.length).toBe(OFFER_SIZE);
  return e;
}

const key = (c: Card) => `${c.kind}:${c.id}`;

describe('card actions', () => {
  it('allows none on a first run or without rules', () => {
    expect(cardRules({ ...CHAPTER, firstRun: true }).rerolls).toBe(0);
    expect(cardRules(DEFAULT_RUN)).toEqual({ rerolls: 0, adRerolls: 0, bans: 0, skips: 0, skipHeal: 0 });
    const e = handAt(6, { ...CHAPTER, cards: undefined });
    const before = e.state.players[0].offer.map(key);
    e.step([cmd(e, { reroll: true })]);
    e.step([cmd(e, { skip: true })]);
    e.step([cmd(e, { ban: 0 })]);
    expect(e.state.players[0].offer.map(key)).toEqual(before);
  });

  it('rerolls the free ones, then only by ad, then not at all', () => {
    const e = handAt();
    const p = e.state.players[0];
    // an ad reroll waits for the free ones to run out
    e.step([cmd(e, { reroll: true, ad: true })]);
    expect(p.adRerolls).toBe(0);
    expect(e.step([cmd(e, { reroll: true })])).toContainEqual({ type: 'cards', owner: 0, action: 'reroll' });
    e.step([cmd(e, { reroll: true })]);
    expect(p.rerolls).toBe(2);
    e.step([cmd(e, { reroll: true })]);
    expect(p.rerolls).toBe(2);
    expect(e.step([cmd(e, { reroll: true, ad: true })])).toContainEqual({ type: 'cards', owner: 0, action: 'reroll', ad: true });
    expect(p.adRerolls).toBe(1);
    e.step([cmd(e, { reroll: true, ad: true })]);
    expect(p.adRerolls).toBe(1);
    expect(actionsLeft(e.state, p)).toEqual({ rerolls: 0, adRerolls: 0, bans: 2, skips: 1 });
    // the hand is still a whole one of distinct cards
    expect(new Set(p.offer.map(key)).size).toBe(OFFER_SIZE);
  });

  it('bans a spell or passive card for the run and deals another in its place', () => {
    const e = handAt();
    const p = e.state.players[0];
    const i = p.offer.findIndex((c) => c.kind === 'spell' || c.kind === 'passive');
    const card = p.offer[i];
    expect(e.step([cmd(e, { ban: i })])).toContainEqual({ type: 'cards', owner: 0, action: 'ban', id: card.id });
    expect(p.banned).toEqual([card.id]);
    expect(p.offer).toHaveLength(OFFER_SIZE);
    expect(p.offer.map(key)).not.toContain(key(card));
    expect(new Set(p.offer.map(key)).size).toBe(OFFER_SIZE);
    expect(cardPool(p).map(key)).not.toContain(key(card));
    // never dealt again, however often the hand is dealt
    for (let n = 0; n < 2; n++) {
      e.step([cmd(e, { reroll: true })]);
      expect(p.offer.map(key)).not.toContain(key(card));
    }
  });

  it("does not ban the relic card, and stops at the run's bans", () => {
    const e = handAt();
    const p = e.state.players[0];
    p.offer = [{ kind: 'relic', id: p.relicId }, ...p.offer.slice(1)];
    e.step([cmd(e, { ban: 0 })]);
    expect(p.bans).toBe(0);
    e.step([cmd(e, { ban: 1 })]);
    e.step([cmd(e, { ban: 1 })]);
    e.step([cmd(e, { ban: 1 })]);
    expect(p.bans).toBe(2);
    expect(p.banned).toHaveLength(2);
  });

  it('skips a hand for a little health and goes on', () => {
    const e = handAt();
    const p = e.state.players[0];
    p.hp = 50;
    expect(e.step([cmd(e, { skip: true })])).toContainEqual({ type: 'cards', owner: 0, action: 'skip' });
    expect(p.offer).toEqual([]);
    expect(p.hp).toBe(50 + Math.trunc((p.maxHp * RULES.skipHeal) / 100));
    expect(p.skips).toBe(1);
    // no skips left: the next hand cannot be skipped
    p.xp = xpToNext(p.level);
    e.step([cmd(e)]);
    expect(p.offer.length).toBe(OFFER_SIZE);
    e.step([cmd(e, { skip: true })]);
    expect(p.offer.length).toBe(OFFER_SIZE);
  });

  it("leaves a shrine's hand alone", () => {
    const e = handAt();
    const p = e.state.players[0];
    e.step([cmd(e, { pick: 0 })]);
    openShrine(e.state);
    expect(actionable(p)).toBe(false);
    const before = p.offer.map(key);
    e.step([cmd(e, { reroll: true })]);
    e.step([cmd(e, { skip: true })]);
    expect(p.offer.map(key)).toEqual(before);
  });

  it('plays the same actions to the same state', () => {
    const a = handAt();
    const b = handAt();
    for (const e of [a, b]) {
      e.step([cmd(e, { reroll: true })]);
      e.step([cmd(e, { ban: 1 })]);
      e.step([cmd(e, { pick: 0 })]);
    }
    expect(hashState(b.state)).toBe(hashState(a.state));
  });
});
