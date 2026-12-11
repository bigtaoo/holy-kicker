import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, HURT, THREATS, YAKSHA } from '../config';
import { Engine } from '../Engine';
import type { HurtFn, SimEvent } from '../events';
import { dist, toFp } from '../math/fixed';
import { GOLEM, NIGHT_HURT, nightSlot } from '../night';
import { newElite, type SimState } from '../state';
import { bossSystem, newBoss } from './boss';
import { nightTakes } from './bossHurt';
import { eliteSystem } from './elite';
import { crackAt } from './golem';
import { zoneSystem } from './threats';
import { eliteKinds } from './waves';
import { WAVES } from '../config';

// Map 5's own foes (engine 66): the Stone Fiend, its night boss (systems/golem.ts), and the rock
// yaksha, its elite (systems/yaksha.ts).

/** A chapter 10 field with the hero at the origin and nothing else. */
function field(): SimState {
  const s = new Engine({ ...DEFAULT_RUN, waves: 50, chapter: 10 }).state;
  s.mobs = [];
  s.ground = undefined;
  s.players[0].x = 0;
  s.players[0].y = 0;
  return s;
}

/** Steps the boss, the elites and the zones `n` ticks; returns the hurts and the events. */
function step(s: SimState, n: number): { hurts: number[]; events: SimEvent[] } {
  const hurts: number[] = [];
  const events: SimEvent[] = [];
  const hurt: HurtFn = (_o, v) => hurts.push(v);
  for (let i = 0; i < n; i++) {
    s.tick++;
    bossSystem(s, events, hurt);
    eliteSystem(s, events, hurt);
    zoneSystem(s, events, hurt);
  }
  return { hurts, events };
}

describe('the Stone Fiend (map 5 night boss)', () => {
  it("comes on map 5's mid-boss waves from act 2 on", () => {
    const [w20, w35] = WAVES.midBosses;
    expect(nightSlot(10, w35, WAVES.midBosses)).toBe('golem');
    expect(nightSlot(15, w35, WAVES.midBosses)).toBe('golem');
    expect(nightSlot(20, w20, WAVES.midBosses)).toBe('golem');
    expect(nightSlot(5, w35, WAVES.midBosses)).toBeNull();
  });

  it('stamps a crack from its feet through the hero that goes off one circle after another, then stands stuck', () => {
    const s = field();
    const b = newBoss(toFp(500), 0, GOLEM.hp, false, 'golem');
    b.cooldown = 1;
    s.boss = b;
    step(s, 1);
    expect(b.phase).toBe('windup');
    expect(b.night!.move).toBe('quake');
    // the way points at the hero (to the left), fixed from now on
    expect(crackAt(b, 0).x).toBeLessThan(b.x);
    s.players[0].y = toFp(400);
    const { events } = step(s, GOLEM.quakeWindup);
    expect(events.some((e) => e.type === 'night' && e.move === 'quake')).toBe(true);
    expect(s.zones).toHaveLength(GOLEM.quakes);
    expect(s.zones.every((z) => z.y === 0 && z.hurt === NIGHT_HURT.quake)).toBe(true);
    // stuck: it takes more
    expect(b.phase).toBe('recover');
    expect(nightTakes(b, 100)).toBe(GOLEM.weakPct);
    // the circles go off in order, the last (k - 1) * stagger after the first
    const blasts: number[] = [];
    for (let t = 0; t < THREATS.warn + GOLEM.quakes * GOLEM.stagger; t++) {
      const { events: ev } = step(s, 1);
      for (const e of ev) if (e.type === 'blast') blasts.push(e.x);
    }
    expect(blasts).toHaveLength(GOLEM.quakes);
    for (let k = 1; k < blasts.length; k++) expect(blasts[k]).toBeLessThan(blasts[k - 1]);
  });

  it('hurts a hero standing in the crack and throws rocks every other time', () => {
    const s = field();
    const b = newBoss(toFp(500), 0, GOLEM.hp, false, 'golem');
    b.cooldown = 1;
    s.boss = b;
    const { hurts } = step(s, 1 + GOLEM.quakeWindup + THREATS.warn + GOLEM.quakes * GOLEM.stagger);
    expect(hurts.length).toBeGreaterThan(0);
    // second attack: rocks
    s.zones = [];
    b.phase = 'walk';
    b.night!.weak = 0;
    b.cooldown = 1;
    const before = s.bullets.length;
    step(s, 1);
    expect(b.night!.move).toBe('rocks');
    const { events } = step(s, GOLEM.rockWindup);
    expect(events.some((e) => e.type === 'night' && e.move === 'rocks')).toBe(true);
    expect(s.bullets.length - before).toBe(GOLEM.rocks);
  });
});

describe('the rock yaksha (map 5 elite)', () => {
  it("is map 5's elite, alone first, then paired", () => {
    expect(eliteKinds(5, 5, 50)).toEqual(['yaksha']);
    expect(eliteKinds(5, 15, 50)).toContain('yaksha');
    expect(eliteKinds(5, 10, 50)).toEqual(['yaksha', 'toadKing']);
  });

  it('heaves a boulder, throws it at where the hero stands, and the landing bursts into shards', () => {
    const s = field();
    const y = newElite(toFp(600), 0, 1, YAKSHA.hp, 1, 'yaksha');
    s.elites = [y];
    step(s, 1);
    expect(y.phase).toBe('aim');
    expect(s.zones).toHaveLength(0);
    const { events } = step(s, YAKSHA.lift);
    expect(events.some((e) => e.type === 'boulder')).toBe(true);
    expect(s.zones).toHaveLength(1);
    expect(dist(s.zones[0].x, s.zones[0].y)).toBe(0);
    expect(y.phase).toBe('rest');
    // the hero steps out; the boulder lands and bursts
    s.players[0].x = toFp(400);
    const bullets = s.bullets.length;
    const { hurts } = step(s, THREATS.warn);
    expect(hurts).not.toContain(HURT.boulder);
    expect(s.zones).toHaveLength(0);
    expect(s.bullets.length - bullets).toBe(YAKSHA.shards);
  });
});
