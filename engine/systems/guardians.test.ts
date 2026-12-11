import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN } from '../config';
import { EVOLVE_PAIR, MAX_LEVEL, SPELL_EVOLVED, SPELL_LEVELS, type SpellId } from '../content';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import type { PlayerCommand } from '../input';
import { MAG_FULL } from '../input';
import { dist } from '../math/fixed';
import { newMob, newPlayer, type Player } from '../state';
import { LANTERNS, LIONS, WOODEN } from '../summons';
import { spellSource } from '../tally';
import { evolutions } from './build';
import { spellCooldown } from './spells';

// Engine 65's three spells (docs/cards.md "The new spells"): Stone Lions, Wooden Men, Sky Lanterns and their evolutions.

function cmd(e: Engine, walk = false): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: walk ? MAG_FULL : 0 };
}

/** A chapter with the horde gone and the hero untouchable and not kicking, so only spells act. */
function quiet(): Engine {
  const e = new Engine({ ...DEFAULT_RUN, waves: 50 });
  e.state.mobs.length = 0;
  e.state.elites.length = 0;
  const p = e.state.players[0];
  p.hurtCd = 1e6;
  p.kickCd = 1e6;
  p.level = 50;
  return e;
}

function steps(e: Engine, n: number, walk = false): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < n; i++) all.push(...e.step([cmd(e, walk)]));
  return all;
}

function learn(p: Player, id: SpellId, evolved = false, level = 1): void {
  p.spells = [{ id, level: evolved ? MAX_LEVEL : level, cd: 1, evolved }];
}

/** A mob that does not move or fall. */
function post(e: Engine, x: number, y: number, hp = 1e9): number {
  const s = e.state;
  s.mobs.push(newMob(x, y, hp));
  s.mobs[s.mobs.length - 1].stun = 1e6;
  return s.mobs.length - 1;
}

describe('evolution pairs', () => {
  it('pairs the lions with Demon-Quelling, the wooden men with Temple Vow, the lanterns with Lamp Oil', () => {
    expect([EVOLVE_PAIR.lions, EVOLVE_PAIR.wooden, EVOLVE_PAIR.lanterns]).toEqual(['quell', 'vow', 'oil']);
    const p = newPlayer(0, 0, 0);
    learn(p, 'lanterns', false, MAX_LEVEL);
    p.passives = [{ id: 'oil', level: 1 }];
    expect(evolutions(p)).toEqual([{ kind: 'evolve', id: 'lanterns' }]);
  });
});

describe('Stone Lions', () => {
  it('trot at the hero and pounce on a mob within reach, booked to the lions', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    learn(p, 'lions');
    const i = post(e, p.x + LIONS.reach - 100_000, p.y);
    const events = steps(e, 2 + LIONS.leap);
    expect(s.lions).toHaveLength(SPELL_LEVELS.lions[0].count);
    expect(events.some((v) => v.type === 'pounce')).toBe(true);
    expect(s.mobs[i].hp).toBeLessThan(1e9);
    expect(p.dealt[spellSource('lions')]).toBeGreaterThan(0);
  });

  it('wait at his side with nothing near, and come back when he runs far', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    learn(p, 'lions', false, 3);
    const events = steps(e, 10);
    expect(s.lions).toHaveLength(2);
    expect(events.some((v) => v.type === 'pounce')).toBe(false);
    for (const l of s.lions) expect(dist(l.x - p.x, l.y - p.y)).toBeLessThanOrEqual(LIONS.ring + 1);
    p.x += LIONS.leash * 2;
    steps(e, 1);
    for (const l of s.lions) expect(dist(l.x - p.x, l.y - p.y)).toBeLessThanOrEqual(LIONS.ring + 1);
  });

  it('as Golden Lions leap again at once after a pounce that fells', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    learn(p, 'lions', true);
    post(e, p.x + 300_000, p.y, 1);
    post(e, p.x + 300_000, p.y + 400_000);
    let again = false;
    for (let k = 0; k < 2 + LIONS.leap * 2 && !again; k++) {
      steps(e, 1);
      again = s.lions.some((l) => l.leap > 0 && l.chain < LIONS.chain);
    }
    expect(again).toBe(true);
  });

  it('pounce sooner with Temple Vow', () => {
    const p = newPlayer(0, 0, 0);
    learn(p, 'lions');
    const plain = spellCooldown(p, p.spells[0]);
    p.passives = [{ id: 'vow', level: 3 }];
    expect(spellCooldown(p, p.spells[0])).toBeLessThan(plain);
  });
});

describe('Wooden Men', () => {
  it('are planted toward the crowd, keep the mobs off their post, sweep, and sink in their time', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    learn(p, 'wooden');
    const i = post(e, p.x + WOODEN.plant, p.y);
    const events = steps(e, 2);
    expect(s.dummies).toHaveLength(SPELL_LEVELS.wooden[0].count);
    expect(events.filter((v) => v.type === 'summon' && 'spell' in v && v.spell === 'wooden')).toHaveLength(1);
    const d = s.dummies[0];
    expect(d.x).toBeGreaterThan(p.x);
    const m = s.mobs[i];
    expect(dist(m.x - d.x, m.y - d.y)).toBeGreaterThanOrEqual(WOODEN.body - 1);
    steps(e, WOODEN.spin);
    expect(m.hp).toBeLessThan(1e9);
    expect(p.dealt[spellSource('wooden')]).toBeGreaterThan(0);
    steps(e, d.life);
    expect(s.dummies.every((x) => x.id !== d.id)).toBe(true);
  });

  it('stand ahead of the hero with no crowd near', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    learn(p, 'wooden');
    p.facing = -1;
    steps(e, 2);
    expect(s.dummies[0].x).toBeLessThan(p.x);
  });

  it('as Wooden Lane stand three in a row, draw the mobs in, and burst as they sink', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    learn(p, 'wooden', true);
    steps(e, 2);
    expect(s.dummies).toHaveLength(SPELL_EVOLVED.wooden.count);
    const xs = s.dummies.map((d) => d.x);
    // a row across the way (to the right): one x, three y
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1000);
    const mid = s.dummies[1];
    s.mobs.push(newMob(mid.x + WOODEN.pull - 20_000, mid.y, 1e9));
    const m = s.mobs[s.mobs.length - 1];
    m.stun = 1e6;
    const was = dist(m.x - mid.x, m.y - mid.y);
    steps(e, 3);
    expect(dist(m.x - mid.x, m.y - mid.y)).toBeLessThan(was);
    const events = steps(e, mid.life);
    expect(events.filter((v) => v.type === 'cast' && v.kind === 'nova').length).toBeGreaterThanOrEqual(3);
  });
});

describe('Sky Lanterns', () => {
  it('drift to a crowd and leave fire there, booked to the lanterns; none rise with no one near', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    learn(p, 'lanterns');
    expect(steps(e, 2).some((v) => v.type === 'summon')).toBe(false);
    expect(s.lanterns).toHaveLength(0);
    const i = post(e, p.x + 500_000, p.y);
    p.spells[0].cd = 1;
    const events = steps(e, 1);
    expect(events.some((v) => v.type === 'summon' && 'spell' in v && v.spell === 'lanterns')).toBe(true);
    expect(s.lanterns).toHaveLength(1);
    steps(e, LANTERNS.drift + 30);
    expect(s.lanterns).toHaveLength(0);
    expect(s.fields.some((f) => f.spell === 'lanterns')).toBe(true);
    expect(s.mobs[i].hp).toBeLessThan(1e9);
    expect(p.dealt[spellSource('lanterns')]).toBeGreaterThan(0);
  });

  it('as Lantern Festival land with a blast', () => {
    const e = quiet();
    const s = e.state;
    const p = s.players[0];
    learn(p, 'lanterns', true);
    post(e, p.x + 500_000, p.y);
    const events = steps(e, 2 + LANTERNS.drift);
    expect(events.some((v) => v.type === 'cast' && v.kind === 'meteor')).toBe(true);
    expect(s.lanterns.length).toBe(0);
  });
});
