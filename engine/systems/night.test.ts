import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, WAVES } from '../config';
import { Engine } from '../Engine';
import type { HurtFn, SimEvent } from '../events';
import { dist, toFp } from '../math/fixed';
import { newGround, type Prop } from '../hazard';
import { MAP_RULES } from '../maps';
import { TRIG_ONE } from '../math/trig';
import { BELL, inGale, inLee, inToll, isNight, NIGHT_FROM, NIGHT_KINDS, NIGHT_SLOTS, nightSlot, OGRE, PUPPETEER, segmentDistance, TURTLE,
  type NightKind } from '../night';
import { newMob, type SimState } from '../state';
import { bossSystem, newBoss } from './boss';
import { downMob } from './combat';
import { leashed, nightImmune, nightStruck, nightTakes, puppetsUp } from './bossHurt';
import { sheltered } from './ogre';
import { puppets } from './puppeteer';
import { beginWave } from './waveStep';
import { chapterBoss, isMidBoss, midBossOf } from './waves';

// The night bosses (night.ts; docs/enemies.md "Night bosses"): which wave brings which, the
// geometry of their blows, and each one's turn from walking to its attack and the opening after.

/** A chapter 7 field with the hero at the origin, no mobs, and night boss `kind` at (x, y), about to attack. */
function field(kind: NightKind, x: number, y: number, shots = 0): SimState {
  const s = new Engine({ ...DEFAULT_RUN, waves: 50, chapter: 7 }).state;
  s.mobs = [];
  s.ground = undefined;
  const p = s.players[0];
  p.x = 0;
  p.y = 0;
  const b = newBoss(x, y, 5000, false, kind);
  b.cooldown = 1;
  b.shots = shots;
  s.boss = b;
  return s;
}

/** Steps the boss `n` ticks; returns the hurt sources and the events. */
function run(s: SimState, n: number, hits: string[] = [], events: SimEvent[] = []): { hits: string[]; events: SimEvent[] } {
  const hurt: HurtFn = (_o, _v, src) => hits.push(src);
  for (let i = 0; i < n; i++) bossSystem(s, events, hurt);
  return { hits, events };
}

/** Steps until `done` (at most `cap` ticks). */
function until(s: SimState, done: () => boolean, cap = 600, hits: string[] = [],
  events: SimEvent[] = []): { hits: string[]; events: SimEvent[] } {
  const hurt: HurtFn = (_o, _v, src) => hits.push(src);
  for (let i = 0; i < cap && !done(); i++) bossSystem(s, events, hurt);
  expect(done()).toBe(true);
  return { hits, events };
}

const moves = (events: SimEvent[]) => events.flatMap((e) => (e.type === 'night' ? [e.move] : []));

describe('night boss slots', () => {
  it('puts a night boss on the mid-boss waves of chapters 6 to 20 only, as NIGHT_SLOTS says', () => {
    const [w20, w35] = WAVES.midBosses;
    for (let c = 1; c <= 20; c++) {
      for (const w of [w20, w35]) {
        const slot = c >= NIGHT_FROM ? NIGHT_SLOTS[c - NIGHT_FROM][WAVES.midBosses.indexOf(w)] : null;
        expect(nightSlot(c, w, WAVES.midBosses), `ch${c} w${w}`).toBe(slot);
        expect(midBossOf(c, w), `ch${c} w${w}`).toBe(slot ?? chapterBoss(c - 1));
      }
      // never on another wave
      expect(nightSlot(c, 30, WAVES.midBosses)).toBeNull();
    }
    expect(nightSlot(21, w35, WAVES.midBosses)).toBeNull();
    expect(isMidBoss(w35, 50)).toBe(true);
  });

  it('lets every act from 2 on meet every night boss; acts 2 and 4 keep the old mid-boss on one wave', () => {
    for (let act = 2; act <= 4; act++) {
      const rows = NIGHT_SLOTS.slice((act - 2) * 5, (act - 1) * 5).flat();
      for (const k of NIGHT_KINDS) expect(rows, `act ${act} ${k}`).toContain(k);
      expect(rows.includes(null)).toBe(act !== 3);
    }
    expect(NIGHT_SLOTS).toHaveLength(15);
    expect(NIGHT_KINDS.every(isNight)).toBe(true);
    expect(isNight('abbot')).toBe(false);
  });
});

describe('night geometry', () => {
  it('tolls a ring: safe right under the bell and far off', () => {
    expect(inToll(0, 0, toFp(100), 0)).toBe(false);
    expect(inToll(0, 0, toFp(500), 0)).toBe(true);
    expect(inToll(0, 0, 0, -toFp(1050))).toBe(true);
    expect(inToll(0, 0, toFp(1200), 0)).toBe(false);
  });

  it('blows a gale down a band, with a lee behind each pillar', () => {
    // a wind along +x from the origin
    expect(inGale(0, 0, TRIG_ONE, 0, toFp(800), toFp(300))).toBe(true);
    expect(inGale(0, 0, TRIG_ONE, 0, toFp(800), toFp(500))).toBe(false);
    expect(inGale(0, 0, TRIG_ONE, 0, -toFp(10), 0)).toBe(false);
    expect(inGale(0, 0, TRIG_ONE, 0, OGRE.length + toFp(10), 0)).toBe(false);
    const r = OGRE.radius;
    expect(inLee(toFp(500), 0, r, TRIG_ONE, 0, toFp(700), toFp(50))).toBe(true);
    // not in front of it, nor beside it
    expect(inLee(toFp(500), 0, r, TRIG_ONE, 0, toFp(400), 0)).toBe(false);
    expect(inLee(toFp(500), 0, r, TRIG_ONE, 0, toFp(700), toFp(200))).toBe(false);
  });

  it('measures the distance to a lane, ends included', () => {
    expect(segmentDistance(0, 0, toFp(1000), 0, toFp(500), toFp(100))).toBe(toFp(100));
    expect(segmentDistance(0, 0, toFp(1000), 0, toFp(1300), toFp(400))).toBe(toFp(500));
    expect(segmentDistance(0, 0, 0, 0, toFp(30), toFp(40))).toBe(toFp(50));
  });
});

describe('the Soul-Eating Bell', () => {
  it('tolls first: hurts a hero in its ring, not one under it', () => {
    const near = field('bell', toFp(100), 0);
    const ring = field('bell', toFp(600), 0);
    const a = run(near, BELL.toll + 2);
    const b = run(ring, BELL.toll + 2);
    expect(a.hits).toEqual([]);
    expect(b.hits).toEqual(['toll']);
    expect(moves(b.events)).toEqual(['toll']);
    expect(b.events.some((e) => e.type === 'bossWindup')).toBe(true);
    // a toll leaves no opening
    expect(ring.boss!.night!.weak).toBe(0);
  });

  it('then drops on where the hero stood and sticks there, open to blows', () => {
    const s = field('bell', toFp(600), 0, 1);
    const { hits, events } = run(s, BELL.lift + 2);
    const b = s.boss!;
    expect([b.x, b.y]).toEqual([0, 0]);
    expect(hits).toEqual(['drop']);
    expect(moves(events)).toEqual(['drop']);
    expect(events.some((e) => e.type === 'bossSlam')).toBe(true);
    expect(b.night!.weak).toBeGreaterThan(0);
    expect(nightTakes(b, 100)).toBe(BELL.weakPct);
    // it rests out the stuck time, then walks again
    run(s, BELL.stuck + BELL.recover + 2);
    expect(b.phase).toBe('walk');
    expect(nightTakes(b, 100)).toBe(100);
  });
});

describe('the Old Softshell', () => {
  it('spins in its shell, untouchable, along lanes aimed at the hero, then lies flipped', () => {
    const s = field('turtle', toFp(600), 0, 1);
    const b = s.boss!;
    expect(nightImmune(b)).toBe(false);
    run(s, 2);
    expect(b.night!.move).toBe('spin');
    expect(nightImmune(b)).toBe(true);
    const { hits, events } = until(s, () => b.phase === 'recover');
    // the first leg rolls through the hero at the origin
    expect(hits).toContain('shell');
    expect(moves(events)).toEqual(new Array(TURTLE.legs).fill('spin'));
    expect(nightImmune(b)).toBe(false);
    expect(nightTakes(b, 100)).toBe(TURTLE.weakPct);
  });

  it('throws the horde in its way aside, off its lane', () => {
    const s = field('turtle', toFp(600), 0, 1);
    const m = newMob(toFp(300), toFp(10), 1_000_000);
    s.mobs = [m];
    until(s, () => s.boss!.phase === 'recover');
    expect(m.hp).toBeLessThan(1_000_000);
    expect(Math.abs(m.y)).toBeGreaterThanOrEqual(TURTLE.radius);
  });

  it('leaves a mob that holds its ground where it stands', () => {
    const s = field('turtle', toFp(600), 0, 1);
    const m = newMob(toFp(300), toFp(10), 1_000_000, 'fuse');
    m.t = 5; // lit: the fuse counts down where it stands (late.ts)
    s.mobs = [m];
    until(s, () => s.boss!.phase === 'recover');
    expect(m.hp).toBeLessThan(1_000_000);
    expect([m.x, m.y]).toEqual([toFp(300), toFp(10)]);
  });

  it('breathes a fan of bubbles on its other turn', () => {
    const s = field('turtle', toFp(600), 0);
    const { events } = until(s, () => s.boss!.phase === 'recover');
    expect(moves(events)).toEqual(['breath']);
    expect(s.bullets).toHaveLength(TURTLE.breath);
    expect(s.boss!.night!.weak).toBe(0);
  });
});

describe('the Snow Ogre', () => {
  it('raises ice pillars around the hero that stand solid after their warning', () => {
    const s = field('ogre', toFp(900), 0);
    const b = s.boss!;
    const { events } = until(s, () => b.phase === 'recover');
    expect(moves(events)).toEqual(['ice']);
    expect(b.night!.pillars).toHaveLength(OGRE.pillars);
    expect(b.night!.pillars.every((q) => !q.solid)).toBe(true);
    run(s, OGRE.warn);
    expect(b.night!.pillars.every((q) => q.solid)).toBe(true);
  });

  it('hurts a hero standing where a pillar rises as ice, not a generic zone', () => {
    const s = field('ogre', toFp(900), 0);
    s.boss!.night!.pillars.push({ kind: 'pillar', x: 0, y: 0, radius: OGRE.radius, hp: 1, solid: false, t: OGRE.warn - 1 });
    expect(run(s, 2).hits).toContain('ice');
  });

  it('blows a gale that only the lee of a standing pillar is safe from, then stands winded', () => {
    const open = field('ogre', toFp(900), 0, 1);
    const lee = field('ogre', toFp(900), 0, 1);
    // a solid pillar between the ogre and the hero
    lee.boss!.night!.pillars.push({ kind: 'pillar', x: toFp(300), y: 0, radius: OGRE.radius, hp: 1, solid: true, t: OGRE.warn });
    const a = until(open, () => open.boss!.phase === 'recover');
    const b = until(lee, () => lee.boss!.phase === 'recover');
    expect(a.hits).toEqual(['gale']);
    expect(b.hits).toEqual([]);
    expect(sheltered(lee, lee.boss!, 0, 0)).toBe(true);
    expect(sheltered(open, open.boss!, 0, 0)).toBe(false);
    expect(nightTakes(open.boss!, 100)).toBe(OGRE.weakPct);
  });

  it('blows the horde in its band down the wind, hurt', () => {
    const s = field('ogre', toFp(900), 0, 1);
    s.mobs = [newMob(toFp(450), 0, 1_000_000), newMob(toFp(450), toFp(1500), 1_000_000)];
    until(s, () => s.boss!.phase === 'recover');
    const [inBand, aside] = s.mobs;
    // the wind blows from the ogre toward the hero, along -x
    expect(inBand.x).toBeLessThan(toFp(450));
    expect(inBand.hp).toBeLessThan(1_000_000);
    expect([aside.x, aside.hp]).toEqual([toFp(450), 1_000_000]);
  });
});

describe('the Shadow Puppeteer', () => {
  it('plays: puppets of himself stand up and shuffle, and while they stand the relic does not lock on', () => {
    const s = field('puppeteer', toFp(400), 0);
    const b = s.boss!;
    const { events } = until(s, () => b.phase === 'act');
    expect(moves(events)).toEqual(['play']);
    expect(puppets(s)).toHaveLength(PUPPETEER.puppets);
    expect(puppetsUp(s)).toBe(true);
    until(s, () => b.phase === 'recover');
    const fans = s.bullets.filter((x) => x.puppet).length;
    expect(fans).toBe(PUPPETEER.puppets * PUPPETEER.puppetFan);
    expect(s.bullets).toHaveLength(fans + PUPPETEER.fan);
    // he goes down: the puppets tear
    b.phase = 'down';
    b.t = 0;
    run(s, 1);
    expect(puppetsUp(s)).toBe(false);
  });

  it('leashes the hero to him until enough hits cut it', () => {
    const s = field('puppeteer', toFp(400), 0, 1);
    const b = s.boss!;
    until(s, () => leashed(b));
    const p = s.players[0];
    p.x = b.x - toFp(1500);
    p.y = b.y;
    run(s, 1);
    expect(b.x - p.x).toBeLessThanOrEqual(PUPPETEER.leashDist);
    const events: SimEvent[] = [];
    for (let k = 0; k < PUPPETEER.cuts; k++, b.t++) nightStruck(b, events);
    expect(leashed(b)).toBe(false);
    expect(moves(events)).toEqual(['leash']);
  });

  it('counts one cut a tick, so a single area blow cannot break the leash', () => {
    const s = field('puppeteer', toFp(400), 0, 1);
    const b = s.boss!;
    until(s, () => leashed(b));
    const events: SimEvent[] = [];
    for (let k = 0; k < PUPPETEER.cuts * 3; k++) nightStruck(b, events);
    expect([leashed(b), b.night!.cuts]).toEqual([true, 1]);
  });

  it('never pulls the hero into a solid prop', () => {
    const s = field('puppeteer', toFp(400), 0, 1);
    const b = s.boss!;
    until(s, () => leashed(b));
    s.ground = newGround(1);
    const pillar: Prop = { kind: 'pillar', x: b.x - PUPPETEER.leashDist, y: b.y, radius: toFp(80), hp: 1, solid: true, t: 0 };
    s.ground.props.push(pillar);
    const p = s.players[0];
    p.x = b.x - toFp(1500);
    p.y = b.y;
    run(s, 1);
    expect(dist(p.x - pillar.x, p.y - pillar.y)).toBeGreaterThanOrEqual(pillar.radius + MAP_RULES.body - 1);
  });

  it('pays nothing for a torn puppet: no kill, no gem, no kick charge', () => {
    const s = field('puppeteer', toFp(400), 0);
    until(s, () => s.boss!.phase === 'act');
    const p = s.players[0];
    p.charge = 0;
    const kills = [...p.kills];
    const i = s.mobs.findIndex((m) => m.kind === 'puppet');
    const events: SimEvent[] = [];
    downMob(s, events, i, p, true);
    expect([s.mobs[i].hp, s.gems.length, p.kills, p.charge]).toEqual([0, 0, kills, 0]);
    expect(events.map((e) => e.type)).toEqual(['mobDown']);
  });

  it('takes his puppets with him when a new boss comes in before he falls', () => {
    const s = field('puppeteer', toFp(400), 0);
    until(s, () => s.boss!.phase === 'act');
    expect(puppetsUp(s)).toBe(true);
    beginWave(s, WAVES.midBosses[1]);
    expect(s.boss!.kind).toBe(midBossOf(7, WAVES.midBosses[1]));
    expect(s.mobs.filter((m) => m.kind === 'puppet' && m.hp > 0)).toHaveLength(0);
  });

  it('lets the leash run out on its own', () => {
    const s = field('puppeteer', toFp(400), 0, 1);
    const b = s.boss!;
    until(s, () => leashed(b));
    run(s, PUPPETEER.leash + 1);
    expect(leashed(b)).toBe(false);
  });
});
