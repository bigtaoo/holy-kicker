import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, DROPS, type RunConfig } from './config';
import { SPELL_CAST, xpToNext, type SpellId } from './content';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { hashState } from './hash';
import type { PlayerCommand } from './input';
import { INSCRIPTION, INSCRIPTION_IDS, inscribed, inscriptionOf, validInscriptions, type InscriptionId } from './inscriptions';
import { toFp } from './math/fixed';
import { newMob, type Player, type SimState } from './state';
import { slotStats } from './systems/build';
import { damage } from './systems/combat';
import { throwCymbals } from './systems/cymbals';
import { dropGem } from './systems/drops';

// Inscriptions (inscriptions.ts, docs/mastery.md Part 3): each changes its spell or passive once
// the run takes it, and nothing else.

const CHAPTER: RunConfig = { ...DEFAULT_RUN, waves: 50 };

function quiet(inscriptions: InscriptionId[] = []): Engine {
  const e = new Engine({ ...CHAPTER, inscriptions });
  e.state.mobs.length = 0;
  const p = e.state.players[0];
  p.hurtCd = 1e6;
  p.kickCd = 1e6;
  return e;
}

function steps(e: Engine, n: number, pick?: number): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    const c: PlayerCommand = { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0, ...(pick === undefined ? {} : { pick }) };
    all.push(...e.step([c]));
  }
  return all;
}

function learn(p: Player, id: SpellId, ins: boolean, level = 1): void {
  p.spells = [{ id, level, cd: 1, evolved: false, ...(ins ? { ins: true as const } : {}) }];
}

/** Steps until the player's offer holds card `id`, then takes it. */
function take(e: Engine, id: string): void {
  const p = e.state.players[0];
  p.offer = [{ kind: INSCRIPTION_IDS.includes(id as InscriptionId) && (id === 'karma' || id === 'wrath') ? 'passive' : 'spell', id } as Player['offer'][number]];
  steps(e, 1, 0);
}

describe('inscriptions', () => {
  it('names one spell or passive each and validates a config list', () => {
    expect(INSCRIPTION_IDS).toHaveLength(10);
    expect(inscriptionOf('bolt')).toBe('bolt');
    expect(inscriptionOf('karma')).toBe('karma');
    expect(inscriptionOf('lotus')).toBeNull();
    expect(validInscriptions(['bolt', 'wrath'])).toEqual(['bolt', 'wrath']);
    expect(validInscriptions([])).toEqual([]);
    expect(validInscriptions(['bolt', 'bolt'])).toBeNull();
    expect(validInscriptions(['bolt', 'lotus'])).toBeNull();
    expect(validInscriptions(['cymbal', 'incense', 'bolt', 'karma', 'bell', 'palm'])).toBeNull();
    expect(validInscriptions('bolt')).toBeNull();
  });

  it('marks the slot a pick opens only when the config carries its inscription', () => {
    const e = quiet(['bolt', 'karma']);
    const p = e.state.players[0];
    take(e, 'bolt');
    take(e, 'incense');
    take(e, 'karma');
    take(e, 'wrath');
    expect(p.spells.map((sp) => [sp.id, sp.ins])).toEqual([['bolt', true], ['incense', undefined]]);
    expect(p.passives.map((ps) => [ps.id, ps.ins])).toEqual([['karma', true], ['wrath', undefined]]);
    // a slot without its mark carries no key at all, so the hash is the uninscribed run's
    expect('ins' in p.spells[1]).toBe(false);
    expect(inscribed(p, 'bolt')).toBe(true);
    expect(inscribed(p, 'incense')).toBe(false);
    expect(inscribed(p, 'palm')).toBe(false);
    take(e, 'bolt');
    expect(p.spells[0]).toMatchObject({ level: 2, ins: true });
  });

  it('changes nothing while the run has not taken the spell', () => {
    const a = quiet();
    const b = quiet([...INSCRIPTION_IDS.slice(0, 5)]);
    for (const e of [a, b]) {
      const p = e.state.players[0];
      learn(p, 'bolt', false, 3);
      for (let i = 0; i < 12; i++) e.state.mobs.push(newMob(p.x + toFp(150 + i * 60), p.y + toFp(i * 20), 1e6));
      steps(e, 300);
    }
    expect(hashState(b.state)).toBe(hashState(a.state));
  });

  it('grows the rows of the bolt, incense, talisman, knives and bell', () => {
    const row = (id: SpellId, ins: boolean) => slotStats({ id, level: 2, cd: 0, evolved: false, ...(ins ? { ins: true as const } : {}) });
    expect(row('bolt', true).count).toBe(row('bolt', false).count + INSCRIPTION.boltJumps);
    expect(row('incense', true).radius).toBe(Math.trunc((row('incense', false).radius * INSCRIPTION.incenseRadiusPercent) / 100));
    expect(row('talisman', true).count).toBe(row('talisman', false).count + INSCRIPTION.talismans);
    expect(row('knives', true).count).toBe(row('knives', false).count + INSCRIPTION.knives);
    expect(row('bell', true).cooldown).toBe(Math.trunc((row('bell', false).cooldown * INSCRIPTION.bellCooldownPercent) / 100));
    expect(row('palm', true)).toEqual(row('palm', false));
    // the evolved row too
    expect(slotStats({ id: 'bolt', level: 5, cd: 0, evolved: true, ins: true }).count).toBe(slotStats({ id: 'bolt', level: 5, cd: 0, evolved: true }).count + INSCRIPTION.boltJumps);
  });

  it('lets the cymbals ricochet once more', () => {
    for (const ins of [false, true]) {
      const e = quiet();
      const s = e.state;
      const p = s.players[0];
      learn(p, 'cymbal', ins);
      s.mobs.push(newMob(p.x + toFp(300), p.y, 1e6));
      throwCymbals(s, p, 2, toFp(70), 30, 80);
      expect(s.cymbals.every((c) => c.bounces === SPELL_CAST.cymbalBounces + (ins ? INSCRIPTION.cymbalBounces : 0))).toBe(true);
    }
  });

  it("pulls the gems within Karma's reach at every level-up", () => {
    for (const ins of [false, true]) {
      const e = quiet(ins ? ['karma'] : []);
      const s = e.state;
      const p = s.players[0];
      take(e, 'karma');
      const near = toFp(500);
      expect(near).toBeGreaterThan(DROPS.magnet * 2);
      dropGem(s, p.x + near, p.y, 1);
      dropGem(s, p.x - toFp(700), p.y, 1);
      p.xp = xpToNext(p.level);
      steps(e, 1);
      expect(s.gems.map((g) => g.flying)).toEqual([ins, false]);
    }
  });

  it('slams every Buddha Palm again a moment later with a share of its damage', () => {
    for (const ins of [false, true]) {
      const e = quiet();
      const s = e.state;
      const p = s.players[0];
      learn(p, 'palm', ins);
      s.mobs.push(newMob(p.x + toFp(300), p.y, 1e9));
      const palms = steps(e, 1).filter((ev) => ev.type === 'palm');
      expect(palms).toHaveLength(ins ? 2 : 1);
      if (!ins) continue;
      expect(s.palms[1].t - s.palms[0].t).toBe(INSCRIPTION.palmEcho);
      expect(s.palms[1].damage).toBe(Math.trunc((s.palms[0].damage * INSCRIPTION.palmEchoPercent) / 100));
      const hits = steps(e, SPELL_CAST.palmFall + INSCRIPTION.palmEcho + 2).filter((ev) => ev.type === 'hit');
      expect(hits).toHaveLength(2);
    }
  });

  it("leaves Thunder Fire's blast burning for a second", () => {
    for (const ins of [false, true]) {
      const e = quiet();
      const s = e.state;
      const p = s.players[0];
      learn(p, 'bomb', ins);
      s.mobs.push(newMob(p.x + toFp(400), p.y, 1e9));
      steps(e, 1);
      p.spells[0].cd = 1e6;
      steps(e, 29);
      const fire = s.fields.filter((f) => f.fire);
      expect(fire).toHaveLength(ins ? 1 : 0);
      if (ins) expect(fire[0].life).toBe(INSCRIPTION.bombFire);
      steps(e, INSCRIPTION.bombFire);
      expect(s.fields.filter((f) => f.fire)).toHaveLength(0);
    }
  });

  it('lets a Wrath crit push the mob it leaves standing', () => {
    const moved = (ins: boolean) => {
      const e = quiet();
      const s: SimState = e.state;
      const p = s.players[0];
      p.bonus = { crit: 1000 };
      p.passives = [{ id: 'wrath', level: 1, ...(ins ? { ins: true as const } : {}) }];
      s.mobs.push(newMob(p.x + toFp(200), p.y, 1e9));
      const x0 = s.mobs[0].x;
      damage(s, [], 0, p, null);
      return s.mobs[0].x - x0;
    };
    expect(moved(false)).toBe(0);
    expect(moved(true)).toBe(INSCRIPTION.wrathPush);
  });
});
