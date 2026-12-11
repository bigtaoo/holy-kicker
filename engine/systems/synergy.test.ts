import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, ZEN } from '../config';
import type { PassiveId, SpellId } from '../content';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import { KICK, kickFull } from '../kick';
import { TICK_RATE } from '../math/fixed';
import { newElite, newMob, type Player } from '../state';
import { BIG_SHARE, countWith, litTags, SYNERGY, tagCount, tierOf } from '../synergy';
import { credit, SRC_KICK, spellSource } from '../tally';
import { newBoss } from './boss';
import { damage } from './combat';
import { bigShare, guardHeal, hitBonus, vowHaste, zenStep } from './synergyHits';

// Tags and synergies (docs/cards.md, engine 65): the counts, the tiers, and what each tier does to a hit.

/** A chapter with the horde gone and the hero untouchable, so only the hits a test deals land. */
function quiet(): Engine {
  const e = new Engine({ ...DEFAULT_RUN, waves: 50 });
  e.state.mobs.length = 0;
  e.state.elites.length = 0;
  const p = e.state.players[0];
  p.hurtCd = 1e6;
  p.kickCd = 1e6;
  return e;
}

/** p holds these spells and passives at level 1 (and nothing else). */
function hold(p: Player, spells: readonly SpellId[], passives: readonly PassiveId[] = []): void {
  p.spells = spells.map((id) => ({ id, level: 1, cd: 1e6, evolved: false }));
  p.passives = passives.map((id) => ({ id, level: 1 }));
}

describe('tag counts', () => {
  it('counts each held card once and lights II at 2, IV at 4', () => {
    const p = quiet().state.players[0];
    hold(p, ['bolt']);
    expect(tierOf(p, 'thunder')).toBe(0);
    hold(p, ['bolt', 'roar']);
    expect([tagCount(p, 'thunder'), tierOf(p, 'thunder'), tierOf(p, 'kungfu')]).toEqual([2, 1, 0]);
    hold(p, ['bolt', 'roar', 'bomb'], ['quell']);
    expect([tagCount(p, 'thunder'), tierOf(p, 'thunder')]).toEqual([4, 2]);
    p.spells[0].level = 5;
    expect(tagCount(p, 'thunder')).toBe(4);
    expect(litTags(p)).toBe('thunder4');
    hold(p, ['bomb', 'incense', 'roar']);
    // fire 2 and thunder 2 tie: TAG_IDS order breaks it
    expect(litTags(p)).toBe('fire2,thunder2');
  });

  it('counts what a card would add, and a held card adds nothing', () => {
    const p = quiet().state.players[0];
    hold(p, ['bolt']);
    expect(countWith(p, 'thunder', 'bomb')).toBe(2);
    expect(countWith(p, 'thunder', 'bolt')).toBe(1);
    expect(countWith(p, 'fire', 'bolt')).toBe(0);
  });
});

describe('tier II', () => {
  it('raises a spell by tagPercent for each of its lit tags, Lamp Oil for every spell', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    hold(p, ['bomb', 'bolt', 'incense']);
    credit(s, spellSource('bomb'));
    expect(hitBonus(s, p)).toBe(2 * SYNERGY.tagPercent);
    credit(s, spellSource('bolt'));
    expect(hitBonus(s, p)).toBe(SYNERGY.tagPercent);
    credit(s, spellSource('palm'));
    expect(hitBonus(s, p)).toBe(0);
    hold(p, ['palm'], ['oil']);
    expect(hitBonus(s, p)).toBeGreaterThan(0);
  });

  it('raises the summons by Temple Vow and Guardians IV, and the kick by Kung Fu IV', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    hold(p, ['lions', 'wooden'], ['karma', 'vow']);
    credit(s, spellSource('lions'));
    const withVow = hitBonus(s, p);
    expect(withVow).toBeGreaterThanOrEqual(SYNERGY.tagPercent + SYNERGY.guardPercent);
    expect(vowHaste(p)).toBeGreaterThan(0);
    credit(s, SRC_KICK);
    expect(hitBonus(s, p)).toBe(0);
    hold(p, ['bell', 'roar'], ['iron', 'legs']);
    expect(hitBonus(s, p)).toBe(SYNERGY.kungfuKickPercent);
    expect(kickFull(p)).toBe(SYNERGY.kungfuFull);
    hold(p, ['bell']);
    expect(kickFull(p)).toBe(KICK.full);
  });
});

describe('Thunder IV', () => {
  it('stuns a standing mob a thunder spell hits, at most once every thunderStunEvery', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    hold(p, ['bolt', 'roar', 'bomb'], ['quell']);
    s.mobs.push(newMob(p.x + 300_000, p.y, 1e9));
    const ev: SimEvent[] = [];
    credit(s, spellSource('bolt'));
    damage(s, ev, 0, p, null, 100, false);
    expect(s.mobs[0].stun).toBe(SYNERGY.thunderStun);
    s.mobs[0].stun = 0;
    damage(s, ev, 0, p, null, 100, false);
    expect(s.mobs[0].stun).toBe(0);
    s.tick += SYNERGY.thunderStunEvery;
    damage(s, ev, 0, p, null, 100, false);
    expect(s.mobs[0].stun).toBe(SYNERGY.thunderStun);
  });

  it('never stuns an elite or the boss, and needs the tier and a thunder spell', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    hold(p, ['bolt', 'roar', 'bomb'], ['quell']);
    s.elites.push(newElite(p.x + 300_000, p.y, 0, 1e9));
    s.boss = newBoss(p.x - 300_000, p.y, 1e9);
    const ev: SimEvent[] = [];
    credit(s, spellSource('bolt'));
    damage(s, ev, 0, p, null, 100, false);
    damage(s, ev, 1, p, null, 100, false);
    expect(s.elites[0].stun).toBe(0);
    expect(s.elites[0].hp).toBeLessThan(1e9);
    expect(s.boss.hp).toBeLessThan(1e9);
    expect('stun' in s.boss && (s.boss as { stun?: number }).stun).toBeFalsy();
    s.mobs.push(newMob(p.x + 300_000, p.y + 300_000, 1e9));
    // a non-thunder spell, then thunder below IV
    credit(s, spellSource('palm'));
    damage(s, ev, 0, p, null, 100, false);
    expect(s.mobs[0].stun).toBe(0);
    hold(p, ['bolt', 'roar']);
    credit(s, spellSource('bolt'));
    damage(s, ev, 0, p, null, 100, false);
    expect(s.mobs[0].stun).toBe(0);
  });
});

describe('Fire IV', () => {
  it('bursts where a fire spell fells a mob, and what the burst fells does not burst again', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    hold(p, ['incense', 'lanterns'], ['rice', 'oil']);
    const x = p.x + 400_000;
    // a chain of mobs a burst radius apart: only the first ring is in the burst
    for (let k = 0; k < 4; k++) s.mobs.push(newMob(x + k * (SYNERGY.fireBurstRadius - 10_000), p.y, 1));
    const ev: SimEvent[] = [];
    credit(s, spellSource('incense'));
    damage(s, ev, 0, p, null, 100, false);
    const bursts = ev.filter((v) => v.type === 'cast' && v.kind === 'nova');
    expect(bursts).toHaveLength(1);
    expect(s.mobs[2].hp).toBe(1);
  });

  it('does not burst for a spell without fire', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    hold(p, ['incense', 'lanterns', 'bolt'], ['rice', 'oil']);
    s.mobs.push(newMob(p.x + 400_000, p.y, 1));
    const ev: SimEvent[] = [];
    credit(s, spellSource('bolt'));
    damage(s, ev, 0, p, null, 100, false);
    expect(ev.some((v) => v.type === 'cast' && v.kind === 'nova')).toBe(false);
  });
});

describe('Guardians IV', () => {
  it('heals for a summon kill, at most guardHealCap per mille a second', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    hold(p, ['lions', 'wooden'], ['karma', 'vow']);
    p.maxHp = 10_000;
    p.hp = 5_000;
    credit(s, spellSource('lions'));
    s.tick = 10 * TICK_RATE;
    for (let k = 0; k < 20; k++) guardHeal(s, p);
    expect(p.hp).toBe(5_000 + (p.maxHp * SYNERGY.guardHealCap) / 1000);
    s.tick += TICK_RATE;
    guardHeal(s, p);
    expect(p.hp).toBe(5_000 + (p.maxHp * (SYNERGY.guardHealCap + SYNERGY.guardHeal)) / 1000);
    // a spell kill heals nothing
    credit(s, spellSource('bolt'));
    s.tick += TICK_RATE;
    const was = p.hp;
    guardHeal(s, p);
    expect(p.hp).toBe(was);
  });
});

describe('the elite and boss share', () => {
  it('is BIG_SHARE.base, raised by Demon-Quelling, and whole for arms spells at Arms IV', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    s.mobs.push(newMob(p.x, p.y, 1e9));
    hold(p, ['knives', 'bolt']);
    credit(s, spellSource('knives'));
    expect(bigShare(s, p, 0, 100)).toBe(100);
    expect(bigShare(s, p, 1, 100)).toBe(BIG_SHARE.base);
    hold(p, ['knives', 'bolt'], ['quell']);
    expect(bigShare(s, p, 1, 100)).toBeGreaterThan(BIG_SHARE.base);
    hold(p, ['knives', 'cymbal', 'talisman'], ['focus']);
    expect(bigShare(s, p, 1, 100)).toBe(BIG_SHARE.armsFull);
    credit(s, spellSource('bolt'));
    expect(bigShare(s, p, 1, 100)).toBe(BIG_SHARE.base);
  });
});

describe('Light IV', () => {
  it('steps a light spell one extra tick in lightZenPercent of the ticks, only in Zen', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    hold(p, ['palm', 'lotus', 'halo'], ['calm']);
    let extra = 0;
    for (let k = 0; k < 100; k++) {
      s.tick = k;
      extra += zenStep(s, p, true);
    }
    // not in Zen yet
    expect(extra).toBe(0);
    p.still = ZEN.enter;
    for (let k = 0; k < 100; k++) {
      s.tick = k;
      extra += zenStep(s, p, true);
    }
    expect(extra).toBe(SYNERGY.lightZenPercent);
    expect(zenStep(s, p, false)).toBe(0);
    hold(p, ['palm', 'lotus']);
    expect(zenStep(s, p, true)).toBe(0);
  });
});
