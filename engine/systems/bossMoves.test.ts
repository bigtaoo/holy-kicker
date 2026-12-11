import { describe, expect, it } from 'vitest';
import { ABBOT_LEAP, BOSS, CARP, CARP_GEYSER, DEFAULT_RUN, HURT, THREATS, WITCH, WITCH_GRAVES, type BossKind } from '../config';
import { Engine } from '../Engine';
import type { HurtFn, SimEvent } from '../events';
import { dist, toFp } from '../math/fixed';
import type { SimState } from '../state';
import { bossSystem, newBoss } from './boss';
import { zoneSystem } from './threats';

// The map bosses' act moves (systems/bossMoves.ts, foes.ts ABBOT_LEAP, CARP_GEYSER, WITCH_GRAVES):
// each comes only from its act, marks its ground first and lands where it marked.

/**
 * A field of chapter `chapter` with the hero at the origin, no mobs, and boss `kind` at (x, 0) at `pct`
 * percent health, about to attack.
 */
function field(kind: BossKind, chapter: number, x: number, pct = 100, shots = 0): SimState {
  const s = new Engine({ ...DEFAULT_RUN, waves: 50, chapter }).state;
  s.mobs = [];
  s.ground = undefined;
  s.players[0].x = 0;
  s.players[0].y = 0;
  const b = newBoss(x, 0, 4000, false, kind);
  b.hp = Math.trunc((b.maxHp * pct) / 100);
  b.cooldown = 1;
  b.shots = shots;
  s.boss = b;
  return s;
}

/** Steps the boss and the zones `n` ticks; returns the hurts and the events. */
function step(s: SimState, n: number): { hurts: number[]; events: SimEvent[] } {
  const hurts: number[] = [];
  const events: SimEvent[] = [];
  const hurt: HurtFn = (_o, v) => hurts.push(v);
  for (let i = 0; i < n; i++) {
    s.tick++;
    bossSystem(s, events, hurt);
    zoneSystem(s, events, hurt);
  }
  return { hurts, events };
}

const moves = (events: SimEvent[]) => events.flatMap((e) => (e.type === 'bossMove' ? [e.move] : []));

describe('the abbot leap (act 2)', () => {
  it('leaps on a far hero once hurt, from chapter 6 only', () => {
    expect(moves(step(field('abbot', 1, toFp(900), 40), 2).events)).toEqual([]);
    expect(moves(step(field('abbot', 6, toFp(900), 80), 2).events)).toEqual([]);
    const s = field('abbot', 6, toFp(900), 40);
    const { events } = step(s, 2);
    expect(moves(events)).toEqual(['leap']);
    expect(s.boss!.phase).toBe('act');
    expect(s.zones).toHaveLength(1);
    expect(s.zones[0].radius).toBe(ABBOT_LEAP.radius);
  });

  it('comes down on the marked circle as it goes off, with a ring, and lies winded longer', () => {
    const s = field('abbot', 6, toFp(900), 40);
    step(s, 1);
    // the hero walks off; the landing stays where it was marked
    s.players[0].x = toFp(600);
    const { hurts, events } = step(s, THREATS.warn);
    const b = s.boss!;
    expect(dist(b.x, b.y)).toBe(0);
    expect(events.some((e) => e.type === 'bossSlam')).toBe(true);
    expect(s.bullets).toHaveLength(ABBOT_LEAP.ring);
    expect(hurts).toEqual([]);
    expect(b.phase).toBe('recover');
    step(s, ABBOT_LEAP.winded + BOSS.recover - 1);
    expect(b.phase).toBe('recover');
    step(s, 1);
    expect(b.phase).toBe('walk');
  });

  it('hurts a hero who stays in the circle', () => {
    const s = field('abbot', 6, toFp(900), 40);
    step(s, 2);
    expect(step(s, THREATS.warn).hurts).toEqual([HURT.leap]);
  });

  it('slams within reach every other attack', () => {
    const s = field('abbot', 6, toFp(200), 40, 0);
    step(s, 2);
    expect(s.boss!.phase).toBe('windup');
    const t = field('abbot', 6, toFp(200), 40, 1);
    step(t, 2);
    expect(t.boss!.phase).toBe('act');
  });
});

describe('the carp geysers (act 3)', () => {
  it('dives as ever before chapter 11 and every other attack after', () => {
    const early = field('carp', 7, toFp(160), 100, 1);
    step(early, 2);
    expect(early.boss!.phase).toBe('dive');
    const dive = field('carp', 12, toFp(160), 100, 0);
    step(dive, 2);
    expect(dive.boss!.phase).toBe('dive');
    const geyser = field('carp', 12, toFp(160), 100, 1);
    step(geyser, 2);
    expect(geyser.boss!.phase).toBe('act');
  });

  it('wells up CARP_GEYSER.count geysers on the hero one after another, then lies winded', () => {
    const s = field('carp', 12, toFp(160), 100, 1);
    step(s, 1);
    const spots: number[] = [];
    const events: SimEvent[] = [];
    for (let i = 0; i < CARP_GEYSER.rear + CARP_GEYSER.count * CARP_GEYSER.every; i++) {
      s.players[0].x = toFp(10 * i);
      const r = step(s, 1);
      for (const e of r.events) if (e.type === 'bossMove') spots.push(e.x);
      events.push(...r.events);
    }
    expect(spots).toHaveLength(CARP_GEYSER.count);
    // each on the hero where he stood then, so a moving hero leaves them behind
    expect(new Set(spots).size).toBe(CARP_GEYSER.count);
    expect(s.boss!.phase).toBe('recover');
    step(s, CARP.recover);
    expect(s.boss!.phase).toBe('walk');
  });
});

describe('the witch graves (act 4)', () => {
  it('opens graves on and round the hero once hurt, from chapter 16 only', () => {
    const early = field('witch', 13, toFp(300), 40);
    step(early, 2 + WITCH.windup);
    expect(early.zones).toHaveLength(0);
    const whole = field('witch', 17, toFp(300), 80);
    step(whole, 2 + WITCH.windup);
    expect(whole.zones).toHaveLength(0);
    const s = field('witch', 17, toFp(300), 40);
    const { events } = step(s, 2 + WITCH.windup);
    expect(moves(events)).toEqual(['grave']);
    expect(s.zones).toHaveLength(1 + WITCH_GRAVES.count);
    for (const z of s.zones.slice(1)) expect(Math.abs(dist(z.x, z.y) - WITCH_GRAVES.dist)).toBeLessThan(toFp(2));
  });

  it('lets out a skeleton from each grave with room, as it goes off', () => {
    const s = field('witch', 17, toFp(300), 40);
    step(s, 2 + WITCH.windup);
    expect(s.spawns).toHaveLength(0);
    const { hurts } = step(s, THREATS.warn);
    expect(s.spawns.filter((p) => p.kind === 'skeleton')).toHaveLength(Math.min(WITCH_GRAVES.count, WITCH.maxSkeletons));
    // the hero stood in the middle grave
    expect(hurts).toEqual([HURT.grave]);
  });
});
