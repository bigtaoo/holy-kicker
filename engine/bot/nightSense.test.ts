import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN } from '../config';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import { toFp } from '../math/fixed';
import { BELL, type NightKind } from '../night';
import type { SimState } from '../state';
import { bossSystem, newBoss } from '../systems/boss';
import { nightDanger } from './nightSense';

// What the bot reads off a night boss: its marked zones while it winds up or strikes, and the
// way out of them (under the bell or past its ring, the lee of a pillar).

/** A chapter 7 field with the hero at the origin and night boss `kind` at (x, y), about to attack. */
function field(kind: NightKind, x: number, y: number, shots = 0): SimState {
  const s = new Engine({ ...DEFAULT_RUN, waves: 50, chapter: 7 }).state;
  s.mobs = [];
  s.ground = undefined;
  s.players[0].x = 0;
  s.players[0].y = 0;
  const b = newBoss(x, y, 5000, false, kind);
  b.cooldown = 1;
  b.shots = shots;
  s.boss = b;
  return s;
}

/** Steps the boss until `done`. */
function until(s: SimState, done: () => boolean): void {
  const events: SimEvent[] = [];
  for (let i = 0; i < 600 && !done(); i++) bossSystem(s, events, () => {});
  expect(done()).toBe(true);
}

const danger = (s: SimState, x: number, y: number) => nightDanger(s, s.boss!, toFp(x), toFp(y));

describe('nightDanger', () => {
  it('sees nothing while a night boss walks', () => {
    const s = field('bell', 600, 0);
    expect(danger(s, 0, 0)).toBe(0);
  });

  it('marks the toll ring, the least deep near its edges, and not under the bell', () => {
    const s = field('bell', 600, 0);
    until(s, () => s.boss!.phase === 'windup');
    expect(s.boss!.night!.move).toBe('toll');
    const b = s.boss!;
    expect(nightDanger(s, b, b.x, b.y)).toBe(0);
    expect(nightDanger(s, b, b.x - toFp(500), b.y)).toBeGreaterThan(0);
    // halfway across the ring is worse than just inside its outer edge
    const mid = (BELL.inner + BELL.outer) >> 1;
    expect(nightDanger(s, b, b.x - mid, b.y)).toBeGreaterThan(nightDanger(s, b, b.x - BELL.outer + toFp(20), b.y));
  });

  it('marks where the bell will drop', () => {
    const s = field('bell', 600, 0, 1);
    until(s, () => s.boss!.phase === 'windup');
    expect(s.boss!.night!.move).toBe('drop');
    expect(danger(s, 0, 0)).toBeGreaterThan(0);
    expect(danger(s, -1500, 0)).toBe(0);
  });

  it('marks the softshell itself as it winds up a spin, then its lane while it rolls', () => {
    const s = field('turtle', 600, 0, 1);
    until(s, () => s.boss!.phase === 'windup');
    const b = s.boss!;
    expect(nightDanger(s, b, b.x, b.y)).toBeGreaterThan(0);
    until(s, () => b.phase === 'act');
    expect(nightDanger(s, b, b.zoneX, b.zoneY)).toBeGreaterThan(0);
    expect(nightDanger(s, b, b.zoneX, b.zoneY + toFp(2000))).toBe(0);
  });

  it("marks the ogre's rising pillars and its gale, but not the lee of a standing pillar", () => {
    const ice = field('ogre', 900, 0);
    until(ice, () => ice.boss!.night!.pillars.length > 0);
    const q = ice.boss!.night!.pillars[0];
    expect(nightDanger(ice, ice.boss!, q.x, q.y)).toBeGreaterThan(0);

    const gale = field('ogre', 900, 0, 1);
    until(gale, () => gale.boss!.phase === 'windup');
    expect(gale.boss!.night!.move).toBe('gale');
    expect(danger(gale, 0, 0)).toBeGreaterThan(0);
    gale.boss!.night!.pillars.push({ kind: 'pillar', x: toFp(300), y: 0, radius: toFp(60), hp: 1, solid: true, t: 99 });
    expect(danger(gale, 0, 0)).toBe(0);
  });
});
