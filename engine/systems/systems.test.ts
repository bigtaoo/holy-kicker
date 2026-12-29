import { describe, expect, it } from 'vitest';
import { BALL, BOSS, DEFAULT_RUN, HURT, DROPS, FIRST_RUN, THREATS, VIEW, type RunConfig } from '../config';
import type { SimEvent } from '../events';
import { toFp } from '../math/fixed';
import { body, createState, newMob, newElite, newPlayer, type SimState } from '../state';
import { contactSystem } from './players';
import { bossSystem, newBoss } from './boss';
import { ballSystem, bigTarget, damage, kickTarget, launchBall, nearestTarget } from './combat';
import { attractAll, dropGem, sweepGems, tierOf } from './drops';
import { dropSystem } from './pickup';
import { stepHorde } from './horde';
import { bulletSystem, threatSystem, zoneSystem } from './threats';
import { mobHp } from './waves';

/** A state with one player at the origin and nothing else. */
function bare(over: Partial<RunConfig> = {}): SimState {
  const s = createState({ ...DEFAULT_RUN, mobs: 0, elite: false, boss: false, ...over });
  s.players.push(newPlayer(0, 0, 0));
  return s;
}

const u = toFp;

describe('horde', () => {
  const P = { speed: u(10), stopDist: u(50), sep: u(40), queue: false };

  it('walks a lone mob toward the player at its speed, and stops short', () => {
    const s = bare();
    const mobs = [body(u(1000), 0)];
    stepHorde(mobs, s.players, P);
    expect(mobs[0]).toMatchObject({ x: u(990), y: 0, px: u(1000) });
    const close = [body(u(30), 0)];
    stepHorde(close, s.players, P);
    expect(close[0].x).toBe(u(30));
  });

  it('keeps a big crowd pressing on the player from collapsing', () => {
    const s = bare();
    const mobs = Array.from({ length: 300 }, (_, i) => body(Math.trunc(Math.cos(i) * u(300 + i)), Math.trunc(Math.sin(i) * u(300 + i))));
    for (let t = 0; t < 150; t++) stepHorde(mobs, s.players, { ...P, speed: u(3) });
    let closest = Infinity;
    for (let i = 0; i < mobs.length; i++) {
      for (let j = i + 1; j < mobs.length; j++) closest = Math.min(closest, Math.hypot(mobs[i].x - mobs[j].x, mobs[i].y - mobs[j].y));
    }
    expect(closest).toBeGreaterThan(P.sep * 0.5);
  });

  it('queues behind a neighbour ahead, but walks when the way is clear', () => {
    const s = bare();
    const mobs = [body(u(100), 0), body(u(135), 0), body(0, u(400))];
    stepHorde(mobs, s.players, { ...P, stopDist: u(10), sep: u(50), queue: true });
    expect(mobs[1].x).toBeGreaterThanOrEqual(u(135));
    expect(mobs[2].y).toBe(u(390));
  });

  it('never queues on the way round a stone, or one file of mobs would pass its corner', () => {
    const s = bare();
    const step = (way?: () => ReturnType<typeof body>) => {
      const mobs = [body(u(100), 0), body(u(135), 0)];
      stepHorde(mobs, s.players, { ...P, stopDist: u(10), sep: u(50), queue: true, way });
      return mobs[1].x;
    };
    expect(step(() => body(0, 0))).toBeLessThan(step());
  });
});

describe('balls', () => {
  it('hits, ricochets to the next target and stops after its bounces', () => {
    const s = bare();
    s.mobs.push(newMob(u(300), 0), newMob(u(300), u(400)), newMob(u(300), u(800)), newMob(u(300), u(1200)));
    const events: SimEvent[] = [];
    launchBall(s, 0, 0, 0, u(300), 0, 3, 100);
    for (let t = 0; t < 120 && s.balls.length > 0; t++) ballSystem(s, events);
    const hits = events.filter((e) => e.type === 'hit');
    expect(hits.length).toBe(3);
    expect(events.filter((e) => e.type === 'mobDown').length).toBe(3);
    expect(s.gems.length).toBe(3);
  });

  it('drops dead after its travel without a hit', () => {
    const s = bare();
    launchBall(s, 0, 0, 0, u(100), 0, 3, 100);
    for (let t = 0; t < 30; t++) ballSystem(s, []);
    expect(s.balls.length).toBe(0);
  });

  it('numbers targets mobs, then the elite, then the boss', () => {
    const s = bare();
    s.mobs.push(newMob(u(500), 0));
    s.elites = [newElite(u(50), 0)];
    s.boss = newBoss(u(20), 0);
    expect(nearestTarget(s, 0, 0, u(1000))).toBe(2);
    s.boss.phase = 'down';
    expect(nearestTarget(s, 0, 0, u(1000))).toBe(1);
  });

  it('kicks at the boss, then the elite, before a nearer mob', () => {
    const s = bare();
    const p = s.players[0];
    s.mobs.push(newMob(u(50), 0));
    s.elites = [newElite(u(400), 0)];
    s.boss = newBoss(0, u(600));
    expect(kickTarget(s, p, u(650))).toBe(2);
    expect(kickTarget(s, p, u(500))).toBe(1);
    s.elites.length = 0;
    expect(kickTarget(s, p, u(500))).toBe(0);
  });

  it('locks onto a big one only on screen', () => {
    const s = bare();
    const p = s.players[0];
    s.elites = [newElite(VIEW.halfW + u(100), 0)];
    expect(bigTarget(s, p, BALL.lockRange)).toBe(-1);
    s.elites[0].x = VIEW.halfW - u(100);
    expect(bigTarget(s, p, BALL.lockRange)).toBe(0);
  });

  it('wears a mob down, and one that falls comes back with the wave health', () => {
    const s = bare({ waves: 50 });
    s.wave = 20;
    s.mobs.push(newMob(u(100), 0, 100));
    const events: SimEvent[] = [];
    damage(s, events, 0, s.players[0], null, 100);
    expect(s.mobs[0].hp).toBeLessThan(100);
    expect(s.mobs[0].hp).toBeGreaterThan(0);
    expect(events.map((e) => e.type)).toEqual(['hit']);
    while (!events.some((e) => e.type === 'mobDown')) damage(s, events, 0, s.players[0], null, 100);
    expect(s.mobs[0].hp).toBe(mobHp(20));
    expect(s.gems.length).toBe(1);
  });
});

describe('boss', () => {
  function run(s: SimState, ticks: number, hurt: number[] = []): string[] {
    const out: string[] = [];
    for (let t = 0; t < ticks; t++) {
      const ev: SimEvent[] = [];
      bossSystem(s, ev, (o) => hurt.push(o));
      out.push(...ev.map((e) => e.type));
    }
    return out;
  }

  it('walks up, then slams after its cooldown on a circle aimed at the player', () => {
    const s = bare();
    s.boss = newBoss(u(300), 0);
    expect(run(s, BOSS.cooldown - 1)).toEqual([]);
    expect(s.boss.x).toBe(BOSS.stopDist);
    const hurt: number[] = [];
    expect(run(s, BOSS.windup + 2, hurt)).toEqual(['bossWindup', 'bossSlam']);
    expect(hurt).toEqual([0]);
  });

  it('misses a player who stepped out of the circle', () => {
    const s = bare();
    s.boss = newBoss(u(300), 0);
    s.boss.cooldown = 0;
    run(s, 1);
    expect(s.boss.phase).toBe('windup');
    s.players[0].y = u(600);
    const hurt: number[] = [];
    expect(run(s, BOSS.windup + 1, hurt)).toContain('bossSlam');
    expect(hurt).toEqual([]);
  });

  it('comes back after lying down', () => {
    const s = bare();
    s.boss = newBoss(0, 0);
    s.boss.phase = 'down';
    expect(run(s, BOSS.respawnAfter)).toEqual(['bossBack']);
    expect(s.boss.hp).toBe(BOSS.hp);
    expect(Math.abs(Math.hypot(s.boss.x, s.boss.y) - BOSS.respawnDist)).toBeLessThan(u(3));
  });
});

describe('drops', () => {
  it('grows the look with the value', () => {
    expect([1, 9, 10, 49, 50, 500].map(tierOf)).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('merges drops on one cell, and past the cap moves the oldest gem to the new drop', () => {
    const s = bare();
    for (let i = 0; i < 12; i++) dropGem(s, u(1205 + i * 5), u(1000), 1);
    expect(s.gems.length).toBe(1);
    expect(s.gems[0]).toMatchObject({ value: 12, tier: 1 });
    for (let i = 0; i < DROPS.max + 1; i++) dropGem(s, u(100 * i), u(5000), 2);
    expect(s.resting).toBe(DROPS.max);
    expect(s.gems.length).toBe(DROPS.max);
    expect(s.gemCells.size).toBe(DROPS.max);
    expect(s.gems.reduce((n, g) => n + g.value, 0)).toBe(12 + (DROPS.max + 1) * 2);
    // the 12-gem went first, then the first 2-gem; both now lie on the newest drops
    expect(s.gems[s.gems.length - 2]).toMatchObject({ x: u(100 * (DROPS.max - 1)), value: 14 });
    expect(s.gems[s.gems.length - 1]).toMatchObject({ x: u(100 * DROPS.max), value: 4 });
    expect(s.gems[0].x).toBe(u(100));
  });

  it('pulls gems in the magnet radius to the player and collects them', () => {
    const s = bare();
    dropGem(s, u(150), 0, 3);
    dropGem(s, u(600), 0, 5);
    const events: SimEvent[] = [];
    for (let t = 0; t < 30; t++) dropSystem(s, events);
    expect(s.players[0].xp).toBe(3);
    expect(s.gems.length).toBe(1);
    expect(events.filter((e) => e.type === 'pickup').length).toBe(1);
  });

  it('pulls from FIRST_RUN.magnet away on a first run, through its first waves only', () => {
    const far = (wave: number, firstRun: boolean): number => {
      const s = bare({ firstRun });
      s.wave = wave;
      dropGem(s, u(600), 0, 5);
      for (let t = 0; t < 60; t++) dropSystem(s, []);
      return s.players[0].xp;
    };
    expect(far(1, true)).toBe(5);
    expect(far(FIRST_RUN.magnetWaves, true)).toBe(5);
    expect(far(FIRST_RUN.magnetWaves + 1, true)).toBe(0);
    expect(far(1, false)).toBe(0);
  });

  it('sweeps every resting gem to the nearest standing hero, none while all are down', () => {
    const s = bare();
    s.players.push(newPlayer(1, u(3000), 0));
    dropGem(s, u(1000), 0, 2);
    dropGem(s, u(2500), 0, 3);
    s.players[1].dead = true;
    sweepGems(s);
    s.players[1].dead = false;
    for (let t = 0; t < 150; t++) dropSystem(s, []);
    // launched while only the first stood, both are collected
    expect(s.players[0].xp + s.players[1].xp).toBe(5);
    expect(s.resting).toBe(0);
    const t = bare();
    t.players[0].dead = true;
    dropGem(t, u(1000), 0, 2);
    sweepGems(t);
    expect(t.resting).toBe(1);
  });

  it('vacuums the whole map, and the cells start over', () => {
    const s = bare();
    for (let i = 0; i < 6; i++) dropGem(s, u(1000 + i * 300), 0, 1);
    attractAll(s, s.players[0]);
    for (let t = 0; t < 120; t++) dropSystem(s, []);
    expect(s.players[0].xp).toBe(6);
    expect(s.gems.length + s.resting).toBe(0);
    dropGem(s, u(1000), 0, 1);
    dropGem(s, u(1000), 0, 1);
    expect(s.gems.length).toBe(1);
  });
});

describe('threats', () => {
  it('fires a fan from a mob in range; the middle bullet hits a standing player', () => {
    const s = bare({ threats: true });
    s.mobs.push(newMob(u(400), 0));
    s.zoneT = 1e6;
    const hurt: number[] = [];
    threatSystem(s);
    expect(s.bullets.length).toBe(THREATS.fan);
    s.volleyT = 1e6;
    for (let t = 0; t < 40; t++) {
      threatSystem(s);
      bulletSystem(s, (o) => hurt.push(o));
    }
    expect(hurt).toEqual([0]);
    expect(s.bullets.length).toBe(THREATS.fan - 1);
  });

  it('blasts a zone after the warning, hurting only players inside', () => {
    const s = bare({ threats: true });
    s.volleyT = 1e6;
    const hurt: number[] = [];
    const events: SimEvent[] = [];
    for (let t = 0; t < THREATS.warn + 1; t++) {
      threatSystem(s);
      zoneSystem(s, events, (o) => hurt.push(o));
    }
    expect(events.map((e) => e.type)).toEqual(['blast']);
    const inside = THREATS.zoneSpread <= THREATS.zoneRadius || events.some((e) => e.type === 'blast' && Math.hypot(e.x, e.y) < e.radius);
    expect(hurt.length).toBe(inside ? 1 : 0);
  });
});

describe('contact', () => {
  /** The hurt events contactSystem pushes for the player at the origin. */
  function hurts(s: SimState): SimEvent[] {
    const events: SimEvent[] = [];
    contactSystem(s, events);
    return events.filter((e) => e.type === 'hurt');
  }

  it('says a lone mob hit the hero, and from where', () => {
    const s = bare({ waves: 50 });
    s.mobs.push(newMob(u(40), u(10)));
    expect(hurts(s)).toEqual([expect.objectContaining({ owner: 0, src: 'mob', x: u(40), y: u(10) })]);
  });

  it('calls it the crowd once enough other mobs press in', () => {
    const s = bare({ waves: 50 });
    s.mobs.push(newMob(u(40), 0));
    for (let i = 0; i < HURT.crowdSource; i++) s.mobs.push(newMob(-u(60), u(30) * i));
    expect(hurts(s)).toEqual([expect.objectContaining({ src: 'crowd' })]);
  });

  it("names an elite's touch with the elite's position", () => {
    const s = bare({ waves: 50 });
    s.elites.push(newElite(u(50), -u(20)));
    expect(hurts(s)).toEqual([expect.objectContaining({ src: 'elite', x: u(50), y: -u(20) })]);
  });
});
