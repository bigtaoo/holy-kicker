import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, HERO, type RunConfig } from '../config';
import { FIRST_RUN_DEALS, FIRST_RUN_PICK, LEVELING, MAX_LEVEL, MAX_PASSIVES, MONK_STATS, OFFER_SIZE, OPENING_DEAL, PASSIVES, RELIC_LEVELS,
  PAIR_DEAL, SPELL_CAST, SPELL_LEVELS, xpToNext, type Card } from '../content';
import type { SimEvent } from '../events';
import { Engine } from '../Engine';
import { hashState } from '../hash';
import type { PlayerCommand } from '../input';
import { TICK_RATE, toFp } from '../math/fixed';
import { newElite, newMob } from '../state';
import { cardPool, deal, dealPool, openShrine, stat } from './build';

const CHAPTER: RunConfig = { ...DEFAULT_RUN, waves: 50 };
/** The default monk's own health, in % (MONK_STATS). */
const KICKER_HP = MONK_STATS.kicker.maxHp ?? 0;

function cmd(e: Engine, extra: Partial<PlayerCommand> = {}): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0, ...extra };
}

/** A chapter with the horde far away and the hero untouchable, so only the build acts. */
function quiet(firstRun = false): Engine {
  const e = new Engine({ ...CHAPTER, firstRun });
  e.state.mobs.length = 0;
  e.state.players[0].hurtCd = 1e6;
  return e;
}

describe('levelling', () => {
  it('follows the experience curve', () => {
    expect(xpToNext(1)).toBe(LEVELING.first);
    // the floor spaces out the next few, then the curve takes over
    expect(xpToNext(2)).toBe(LEVELING.least);
    expect(xpToNext(3)).toBe(LEVELING.least);
    expect(xpToNext(10)).toBeGreaterThan(xpToNext(9));
  });

  it('opens an offer of distinct cards on a level-up and stands still until a pick', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    p.xp = xpToNext(1) + 2;
    expect(e.step([cmd(e)]).map((v) => v.type)).toContain('levelUp');
    expect(p).toMatchObject({ level: 2, xp: 2 });
    expect(p.offer.length).toBe(OFFER_SIZE);
    expect(new Set(p.offer.map((c) => `${c.kind}:${c.id}`)).size).toBe(OFFER_SIZE);

    const h = hashState({ ...s, tick: 0 });
    for (let i = 0; i < 10; i++) e.step([cmd(e)]);
    expect(hashState({ ...s, tick: 0 })).toBe(h);
    // a pick past the offer is ignored
    e.step([cmd(e, { pick: 7 })]);
    expect(p.offer.length).toBe(OFFER_SIZE);

    const card = p.offer[1];
    expect(e.step([cmd(e, { pick: 1 })])).toContainEqual({ type: 'pick', owner: 0, kind: card.kind, id: card.id });
    expect(p.offer).toEqual([]);
    const x = p.x;
    e.step([cmd(e, { moveMag: 255 })]);
    expect(p.x).not.toBe(x);
  });

  it('deals only the opening spells on the first level-ups', () => {
    const e = quiet();
    const p = e.state.players[0];
    for (let deal = 1; deal <= OPENING_DEAL.deals + 1; deal++) {
      p.xp = xpToNext(p.level);
      e.step([cmd(e)]);
      const opening = (cards: readonly Card[]) => cards.every((c) => c.kind === 'spell' && OPENING_DEAL.spells.includes(c.id as never));
      if (deal <= OPENING_DEAL.deals) expect(opening(p.offer)).toBe(true);
      expect(opening(dealPool(e.state, p))).toBe(deal <= OPENING_DEAL.deals);
      if (deal > OPENING_DEAL.deals) break;
      e.step([cmd(e, { pick: 0 })]);
    }
    expect(p.spells.length).toBe(OPENING_DEAL.deals);
  });

  it("deals a first run's steered card first, and the evolved incense once the list is taken", () => {
    const e = quiet(true);
    const p = e.state.players[0];
    for (const card of FIRST_RUN_DEALS) {
      p.xp = xpToNext(p.level);
      e.step([cmd(e)]);
      expect(p.offer[0]).toEqual(card);
      expect(p.offer.filter((c) => c.kind === card.kind && c.id === card.id)).toHaveLength(1);
      e.step([cmd(e, { pick: 0 })]);
    }
    expect(p.spells.find((sp) => sp.id === 'incense')?.level).toBe(MAX_LEVEL);
    p.xp = xpToNext(p.level);
    e.step([cmd(e)]);
    expect(p.offer[0]).toEqual({ kind: 'evolve', id: 'incense' });
  });

  it("deals a first run's first hand pick as two cards, the talismans first, and its pick blasts the mobs around", () => {
    const e = quiet(true);
    const p = e.state.players[0];
    while (p.level < FIRST_RUN_PICK.level) {
      p.xp = xpToNext(p.level);
      e.step([cmd(e)]);
      if (p.level < FIRST_RUN_PICK.level) e.step([cmd(e, { pick: 0 })]);
    }
    expect(p.offer).toHaveLength(FIRST_RUN_PICK.offer);
    expect(p.offer[0]).toEqual({ kind: 'spell', id: 'talisman' });
    const near = newMob(p.x + toFp(300), p.y, 50);
    const far = newMob(p.x + toFp(3000), p.y, 50);
    e.state.mobs.push(near, far);
    const events = e.step([cmd(e, { pick: 1 })]);
    const hits = events.filter((ev) => ev.type === 'hit');
    // the near one falls to the blast (and comes back on the ring), the far one is not touched
    expect(hits.map((h) => h.type === 'hit' && h.index)).toEqual([0]);
    expect(hits[0].type === 'hit' && hits[0].value).toBeGreaterThanOrEqual(50);
    expect(far.hp).toBe(50);
    expect(events.some((ev) => ev.type === 'cast' && ev.kind === 'nova')).toBe(true);
    // the next level-ups deal OFFER_SIZE again, and their picks set off nothing
    p.xp = xpToNext(p.level);
    e.step([cmd(e)]);
    expect(p.offer).toHaveLength(OFFER_SIZE);
  });

  it("blasts on a first run's hand pick only once, not again on a shrine's insight dealt at that level", () => {
    const e = quiet(true);
    const p = e.state.players[0];
    while (p.level < FIRST_RUN_PICK.level) {
      p.xp = xpToNext(p.level);
      e.step([cmd(e)]);
      if (p.level < FIRST_RUN_PICK.level) {
        expect(p.hand).toBe(false);
        e.step([cmd(e, { pick: 0 })]);
      }
    }
    expect(p.hand).toBe(true);
    const novas = (events: SimEvent[]) => events.filter((ev) => ev.type === 'cast' && ev.kind === 'nova').length;
    expect(novas(e.step([cmd(e, { pick: 0 })]))).toBe(1);
    expect(p.hand).toBe(false);
    // the wave-5 shrine opens while the hero is still on that level: insight deals an ordinary offer
    openShrine(e.state);
    e.step([cmd(e, { pick: 1 })]);
    expect(p.level).toBe(FIRST_RUN_PICK.level);
    expect(p.offer).toHaveLength(OFFER_SIZE);
    expect(p.hand).toBe(false);
    expect(novas(e.step([cmd(e, { pick: 0 })]))).toBe(0);
  });

  it('does not hand-pick or blast outside a first run', () => {
    const e = quiet();
    const p = e.state.players[0];
    while (p.level < FIRST_RUN_PICK.level) {
      p.xp = xpToNext(p.level);
      e.step([cmd(e)]);
      if (p.level < FIRST_RUN_PICK.level) e.step([cmd(e, { pick: 0 })]);
    }
    expect(p.hand).toBe(false);
    expect(p.offer).toHaveLength(OFFER_SIZE);
  });

  it("skips a first run's card that can no longer be taken", () => {
    const e = quiet(true);
    const p = e.state.players[0];
    p.spells.push({ id: 'bomb', level: MAX_LEVEL, cd: 0, evolved: false });
    p.xp = xpToNext(p.level);
    e.step([cmd(e)]);
    expect(p.offer.some((c) => c.id === 'bomb')).toBe(false);
  });

  it('offers the next level right after a pick when the experience covers it', () => {
    const e = quiet();
    const p = e.state.players[0];
    p.xp = xpToNext(1) + xpToNext(2);
    e.step([cmd(e)]);
    expect(p.level).toBe(2);
    e.step([cmd(e, { pick: 0 })]);
    expect(p.level).toBe(3);
    expect(p.offer.length).toBe(OFFER_SIZE);
  });

  it('keeps the hero untouchable a moment after the last card of a chain of offers', () => {
    const e = new Engine(CHAPTER);
    e.state.mobs.length = 0;
    const p = e.state.players[0];
    p.xp = xpToNext(1) + xpToNext(2);
    e.step([cmd(e)]);
    // a pick that opens the next offer gives no guard yet
    e.step([cmd(e, { pick: 0 })]);
    expect(p.offer.length).toBe(OFFER_SIZE);
    expect(p.hurtCd).toBe(0);
    // the last pick does; the same tick already counts one down
    e.step([cmd(e, { pick: 0 })]);
    expect(p.offer).toEqual([]);
    expect(p.hurtCd).toBe(HERO.pickGuard - 1);
    // a longer guard is never cut short
    p.hurtCd = 100;
    p.xp = xpToNext(p.level);
    e.step([cmd(e)]);
    e.step([cmd(e, { pick: 0 })]);
    expect(p.hurtCd).toBe(98);
  });

  it('does not level up in the sandbox', () => {
    const e = new Engine({ ...DEFAULT_RUN, waves: 0 });
    const p = e.state.players[0];
    p.xp = 1000;
    e.step([cmd(e)]);
    expect(p).toMatchObject({ level: 1, offer: [] });
  });
});

describe('card pool', () => {
  it('drops maxed items and new ones once the slots are full', () => {
    const e = quiet();
    const p = e.state.players[0];
    // the 10 passives every monk is dealt and the kicker's own One-Inch Strike
    expect(cardPool(p).length).toBe(1 + 11 + 11);
    // a first run never deals engine 65's cards
    expect(cardPool(p, [], true).length).toBe(1 + 8 + 7);
    p.relic = MAX_LEVEL;
    p.passives = (['calm', 'iron', 'legs', 'eye'] as const).slice(0, MAX_PASSIVES).map((id) => ({ id, level: MAX_LEVEL }));
    p.passives[0].level = 2;
    p.spells = [{ id: 'palm', level: MAX_LEVEL, cd: 1, evolved: false }];
    expect(cardPool(p)).toEqual([
      { kind: 'spell', id: 'bolt' },
      { kind: 'spell', id: 'incense' },
      { kind: 'spell', id: 'bell' },
      { kind: 'spell', id: 'cymbal' },
      { kind: 'spell', id: 'talisman' },
      { kind: 'spell', id: 'bomb' },
      { kind: 'spell', id: 'knives' },
      { kind: 'spell', id: 'lions' },
      { kind: 'spell', id: 'wooden' },
      { kind: 'spell', id: 'lanterns' },
      { kind: 'passive', id: 'calm' },
      // his own card takes no slot (monkCards.ts), so it is still dealt
      { kind: 'passive', id: 'inch' },
    ]);
  });

  it('deals the passive that would evolve a held spell more often (PAIR_DEAL), never twice in a hand', () => {
    const shown = (firstRun: boolean) => {
      const e = quiet(firstRun);
      const p = e.state.players[0];
      p.level = 10;
      p.spells = [{ id: 'palm', level: 2, cd: 1, evolved: false }];
      const n = { eye: 0, wrath: 0 };
      for (let i = 0; i < 3000; i++) {
        const hand = deal(e.state, p).map((c) => c.id);
        expect(new Set(hand).size).toBe(hand.length);
        if (hand.includes('eye')) n.eye++;
        if (hand.includes('wrath')) n.wrath++;
      }
      return n.eye / n.wrath;
    };
    // Wisdom Eye evolves the Buddha Palm; Wrath pairs with nothing held
    expect(shown(false)).toBeGreaterThan(1 + (PAIR_DEAL - 1) / 2);
    // a first run deals as engine 64 did
    expect(shown(true)).toBeLessThan(1.25);
  });
});

describe('build effects', () => {
  it('stacks passives into stats, and more max health comes filled', () => {
    const e = quiet();
    const p = e.state.players[0];
    p.passives = [{ id: 'legs', level: 2 }];
    expect(stat(p, 'speed')).toBe(PASSIVES.legs.perLevel * 2);
    expect(stat(p, 'crit')).toBe(MONK_STATS.kicker.crit);
    p.hp = 50;
    p.offer = [{ kind: 'passive', id: 'iron' }];
    const before = p.maxHp;
    e.step([cmd(e, { pick: 0 })]);
    // the kicker's own +15 % (MONK_STATS) adds under the passive
    const max = Math.trunc((HERO.hp * (100 + KICKER_HP + PASSIVES.iron.perLevel)) / 100);
    expect(p).toMatchObject({ maxHp: max, hp: 50 + max - before });
  });

  it('regenerates with Alms Rice', () => {
    const e = quiet();
    const p = e.state.players[0];
    p.passives = [{ id: 'rice', level: 5 }];
    p.bonus = { ...p.bonus, regen: 0 }; // the rice alone, not the kicker's own regen
    p.maxHp = HERO.hp; // nor his own health
    p.hp = 50;
    for (let i = 0; i < TICK_RATE * 5; i++) e.step([cmd(e)]);
    // 0.4 % of 100 per level per second: 2 health a second at level 5
    expect(p.hp).toBe(60);
  });

  it('kicks harder and bounces more at higher relic levels', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    p.relic = MAX_LEVEL;
    for (let i = 0; i < 6; i++) s.mobs.push(newMob(p.x + 300_000, p.y + i * 300_000));
    let hits = 0;
    for (let i = 0; i < 90; i++) {
      const ev = e.step([cmd(e)]);
      // one kick only
      if (ev.some((v) => v.type === 'kick')) p.kickCd = 1e6;
      hits += ev.filter((v) => v.type === 'hit').length;
    }
    expect(hits).toBe(RELIC_LEVELS[MAX_LEVEL - 1].hits);
    expect(s.balls.length).toBe(0);
  });

  it('casts learned spells on their cooldowns', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    p.kickCd = 1e6;
    for (let i = 0; i < 8; i++) s.mobs.push(newMob(p.x + 400_000 + i * 20_000, p.y));
    p.spells = [{ id: 'bolt', level: 1, cd: 1, evolved: false }, { id: 'palm', level: 1, cd: 1, evolved: false }, { id: 'incense', level: 1,
      cd: 1, evolved: false }];
    const ev = e.step([cmd(e)]);
    const casts = ev.filter((v) => v.type === 'cast').map((v) => v.type === 'cast' && v.kind);
    expect(casts).toEqual(['field']);
    expect(ev.filter((v) => v.type === 'bolt').length).toBeGreaterThan(0);
    expect(ev.filter((v) => v.type === 'mobDown').length).toBeGreaterThan(0);
    // the palm falls first and lands its blast after SPELL_CAST.palmFall
    const palm = ev.find((v) => v.type === 'palm');
    expect(palm).toMatchObject({ fall: SPELL_CAST.palmFall, print: 0 });
    let landed: SimEvent[] = [];
    for (let i = 0; i < SPELL_CAST.palmFall; i++) landed = e.step([cmd(e)]);
    expect(landed.some((v) => v.type === 'cast' && v.kind === 'meteor')).toBe(true);
    expect(s.fields[0]).toMatchObject({ radius: SPELL_LEVELS.incense[0].radius, life: SPELL_LEVELS.incense[0].life });
    expect(p.spells[1].cd).toBe(SPELL_LEVELS.palm[0].cooldown - SPELL_CAST.palmFall);
  });

  it('shortens cooldowns with Calm Mind and waits briefly when nothing is in reach', () => {
    const e = quiet();
    const p = e.state.players[0];
    p.passives = [{ id: 'calm', level: 5 }];
    p.spells = [{ id: 'incense', level: 1, cd: 1, evolved: false }, { id: 'bolt', level: 1, cd: 1, evolved: false }];
    e.step([cmd(e)]);
    expect(p.spells[0].cd).toBe(Math.trunc((SPELL_LEVELS.incense[0].cooldown * 60) / 100));
    expect(p.spells[1].cd).toBeLessThan(SPELL_LEVELS.bolt[0].cooldown / 2);
  });

  it('raises the Golden Bell, which takes a blow and breaks in a blast', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    p.kickCd = 1e6;
    p.spells = [{ id: 'bell', level: 1, cd: 1, evolved: false }];
    expect(e.step([cmd(e)]).map((v) => v.type)).toContain('bellUp');
    expect(p.bell).toBe(true);
    // the bell holds its charge, its cooldown frozen, until something reaches the hero
    for (let i = 0; i < 30; i++) e.step([cmd(e)]);
    expect(p.spells[0].cd).toBe(SPELL_LEVELS.bell[0].cooldown);
    p.hurtCd = 0;
    s.mobs.push(newMob(p.x, p.y), newMob(p.x + 200_000, p.y));
    const types = e.step([cmd(e)]).map((v) => v.type);
    expect(types).toContain('bellBreak');
    expect(types).not.toContain('hurt');
    expect(types.filter((t) => t === 'mobDown').length).toBe(2);
    expect(p).toMatchObject({ bell: false, hp: p.maxHp });
    expect(p.hurtCd).toBeGreaterThan(0);
  });

  it('throws cymbals one after another that pierce the horde, each hitting a target once', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    p.kickCd = 1e6;
    for (let i = 0; i < 5; i++) s.mobs.push(newMob(p.x + 300_000 + i * 150_000, p.y));
    s.elites = [newElite(p.x + 1_200_000, p.y)];
    s.elites[0].hp = s.elites[0].maxHp = 1e6;
    p.spells = [{ id: 'cymbal', level: 1, cd: 1, evolved: false }];
    e.step([cmd(e)]);
    expect(s.cymbals.length).toBe(SPELL_LEVELS.cymbal[0].count);
    // the first is on its way, the second still in the hero's hand
    expect(s.cymbals[0].x).toBeGreaterThan(p.x);
    expect(s.cymbals[1].x).toBe(p.x);
    p.spells[0].cd = 1e6;
    let down = 0;
    let eliteHits = 0;
    const flight = (SPELL_LEVELS.cymbal[0].life + SPELL_CAST.cymbalStagger) * (SPELL_CAST.cymbalBounces + 1);
    for (let i = 0; i < flight + 2; i++) {
      for (const v of e.step([cmd(e)])) {
        if (v.type === 'mobDown') down++;
        if (v.type === 'hit' && v.kind === 'elite') eliteHits++;
      }
    }
    expect(down).toBeGreaterThanOrEqual(5);
    expect(eliteHits).toBeGreaterThanOrEqual(1);
    expect(eliteHits).toBeLessThanOrEqual(SPELL_LEVELS.cymbal[0].count);
    expect(s.cymbals.length).toBe(0);
  });

  it('ricochets a cymbal off the enemy it was thrown at to the nearest one it has not hit', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    p.kickCd = 1e6;
    s.mobs.push(newMob(p.x + 400_000, p.y, 1e9), newMob(p.x + 400_000, p.y + 300_000, 1e9));
    p.spells = [{ id: 'cymbal', level: 1, cd: 1, evolved: false }];
    e.step([cmd(e)]);
    p.spells[0].cd = 1e6;
    s.cymbals.length = 1;
    const hit = new Set<number>();
    let clangs = 0;
    for (let i = 0; i < 40; i++) {
      for (const v of e.step([cmd(e)])) {
        if (v.type === 'hit') hit.add(v.index);
        if (v.type === 'clang') clangs++;
      }
    }
    expect([...hit].sort()).toEqual([0, 1]);
    expect(clangs).toBeGreaterThanOrEqual(1);
  });
});

describe('stats from outside the run', () => {
  it('start the hero with the bonus health and add under the passives', () => {
    const e = new Engine({ ...CHAPTER, bonus: { maxHp: 20, crit: 3 } });
    const p = e.state.players[0];
    expect(p.maxHp).toBe(Math.trunc((HERO.hp * (120 + KICKER_HP)) / 100));
    expect(p.hp).toBe(p.maxHp);
    const kicker = MONK_STATS.kicker.crit ?? 0;
    expect(stat(p, 'crit')).toBe(3 + kicker);
    p.passives.push({ id: 'wrath', level: 2 });
    expect(stat(p, 'crit')).toBe(3 + kicker + 2 * PASSIVES.wrath.perLevel);
  });

  it('grow every hit by the attack bonus', () => {
    const hits = (attack: number) => {
      const e = new Engine({ ...DEFAULT_RUN, mobs: 30, bonus: { attack } });
      let sum = 0;
      for (let i = 0; i < 300; i++) for (const ev of e.step([cmd(e)])) if (ev.type === 'hit') sum += ev.value;
      return sum;
    };
    expect(hits(50)).toBeGreaterThan(hits(0) * 1.3);
  });
});
