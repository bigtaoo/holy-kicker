import { describe, expect, it } from 'vitest';
import { ARENA } from './arena';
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
  p.offer = [
    { kind: INSCRIPTION_IDS.includes(id as InscriptionId) && (id === 'karma' || id === 'wrath') ? 'passive' : 'spell',
      id } as Player['offer'][number],
  ];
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
    expect(slotStats({ id: 'bolt', level: 5, cd: 0, evolved: true, ins: true }).count).toBe(
      slotStats({ id: 'bolt', level: 5, cd: 0, evolved: true }).count + INSCRIPTION.boltJumps,
    );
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

  it('leaves a planted mob where it stands and keeps a pushed one inside the arena walls', () => {
    const e = quiet(['wrath']);
    const s: SimState = e.state;
    const p = s.players[0];
    p.bonus = { crit: 1000 };
    p.passives = [{ id: 'wrath', level: 1, ins: true }];
    const pillar = newMob(p.x + toFp(200), p.y, 1e9, 'eyepillar');
    pillar.t = 1;
    s.mobs.push(pillar);
    damage(s, [], 0, p, null);
    expect(pillar.x).toBe(p.x + toFp(200));

    const a = new Engine({ ...CHAPTER, arena: true, inscriptions: ['wrath'] });
    a.state.mobs.length = 0;
    const h = a.state.players[0];
    const lim = ARENA.half - ARENA.inset;
    h.x = lim - toFp(100);
    h.y = 0;
    h.hurtCd = 1e6;
    h.bonus = { crit: 1000 };
    h.passives = [{ id: 'wrath', level: 1, ins: true }];
    const m = newMob(lim - toFp(2), 0, 1e9);
    a.state.mobs.push(m);
    damage(a.state, [], 0, h, null);
    expect(m.x).toBeGreaterThan(lim);
    steps(a, 1);
    expect(m.x).toBeLessThanOrEqual(lim);
  });
});

describe('inscriptions with a technique and a form', () => {
  const ALL: RunConfig = { ...CHAPTER, relic: 'beads', form: 1, technique: 'bolt', inscriptions: ['bolt', 'wrath'] };

  it("inscribes the technique's spell from the start", () => {
    const p = new Engine(ALL).state.players[0];
    expect(p.form).toBe(1);
    expect(p.spells).toHaveLength(1);
    expect(inscribed(p, 'bolt')).toBe(true);
    expect(slotStats(p.spells[0]).count).toBe(slotStats({ ...p.spells[0], ins: undefined }).count + INSCRIPTION.boltJumps);
    expect(inscribed(new Engine({ ...ALL, inscriptions: ['wrath'] }).state.players[0], 'bolt')).toBe(false);
  });

  it('plays the same run twice over, and another than without the inscriptions', () => {
    const run = (c: RunConfig) => {
      const e = new Engine(c);
      steps(e, 600);
      return hashState(e.state);
    };
    expect(run(ALL)).toBe(run(ALL));
    expect(run(ALL)).not.toBe(run({ ...ALL, inscriptions: [] }));
  });
});
