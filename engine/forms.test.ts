import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, type RunConfig } from './config';
import { BEADS_LEVELS, BOWL, BOWL_AWAKENED, BOWL_LEVELS, FISH_LEVELS, MAX_LEVEL, RELIC_AWAKENED, RELIC_LEVELS, STAFF_LEVELS,
  type RelicId } from './content';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { BALL_FORMS, BEADS_FORMS, BOWL_FORMS, FISH_FORMS, FORM, formFlag, STAFF_FORMS } from './forms';
import { hashState } from './hash';
import type { PlayerCommand } from './input';
import { dist } from './math/fixed';
import { newMob } from './state';
import { beadsRings, relicLevel } from './systems/build';

// The relics' forms (docs/mastery.md Part 2): each changes a few numbers of its relic's table
// and at most one behaviour, and a run without a form plays exactly as before.

function run(relic: RelicId, form?: 1 | 2): RunConfig {
  return { ...DEFAULT_RUN, waves: 50, relic, ...(form ? { form } : {}) };
}

function cmd(e: Engine): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0 };
}

/** A chapter run with the horde gone and the hero untouchable. */
function quiet(relic: RelicId, form?: 1 | 2): Engine {
  const e = new Engine(run(relic, form));
  e.state.mobs.length = 0;
  e.state.elites.length = 0;
  e.state.players[0].hurtCd = 1e6;
  return e;
}

function steps(e: Engine, n: number): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < n; i++) all.push(...e.step([cmd(e)]));
  return all;
}

function hits(events: SimEvent[]): number[] {
  return events.flatMap((v) => (v.type === 'hit' ? [v.index] : []));
}

describe('relic forms', () => {
  it('without a form plays the base relic, and a form only adds fields the base run lacks', () => {
    const base = new Engine(run('ball'));
    expect(base.state.players[0].form).toBeUndefined();
    expect(hashState(new Engine(run('ball')).state)).toBe(hashState(base.state));
    expect(new Engine(run('ball', 2)).state.players[0].form).toBe(2);
    expect(new Engine(run('beads', 2)).state.players[0].fling).toBe(FORM.flingEvery);
    expect(new Engine(run('beads', 1)).state.players[0].fling).toBeUndefined();
    expect(formFlag('staff', undefined)).toBeNull();
    expect(formFlag('staff', 2)).toBe('thrust');
    expect(formFlag('fish', 1)).toBeNull();
  });

  it("change their relic's numbers, the awakened row too", () => {
    // the directions each form trades in (the exact numbers are tuned with the balance bot)
    expect(BALL_FORMS[0].levels[0].hits).toBe(RELIC_LEVELS[0].hits + 3);
    expect(BALL_FORMS[0].levels[0].damage).toBeLessThan(RELIC_LEVELS[0].damage);
    expect(BALL_FORMS[1].awakened.hits).toBe(1);
    expect(BALL_FORMS[1].awakened.damage).toBeGreaterThan(RELIC_AWAKENED.damage);
    expect(STAFF_FORMS[0].levels[0].reach).toBeLessThan(STAFF_LEVELS[0].reach);
    expect(STAFF_FORMS[1].levels[0].reach).toBeGreaterThan(STAFF_LEVELS[0].reach);
    expect(FISH_FORMS[0].levels[0].cooldown).toBeLessThan(FISH_LEVELS[0].cooldown);
    expect(FISH_FORMS[1].levels[0].cooldown).toBeGreaterThan(FISH_LEVELS[0].cooldown);
    expect(FISH_FORMS[1].levels[0].reach).toBeGreaterThan(FISH_LEVELS[0].reach);
    expect(BEADS_FORMS[0].levels[0][0]).toMatchObject({ count: BEADS_LEVELS[0].count - 1, orbit: 230_000 });
    expect(BEADS_FORMS[0].awakened.length).toBe(2);
    expect(BOWL_FORMS[0].levels[0].damage).toBeLessThan(BOWL_LEVELS[0].damage);
    expect(BOWL_FORMS[0].awakened.carry).toBeLessThan(BOWL_AWAKENED.carry);
    const e = quiet('ball', 1);
    const p = e.state.players[0];
    expect(relicLevel(p)).toBe(BALL_FORMS[0].levels[0]);
    p.relic = MAX_LEVEL;
    p.awakened = true;
    expect(relicLevel(p)).toBe(BALL_FORMS[0].awakened);
  });

  it('Skimming Kick: one kick bounces between six targets', () => {
    const e = quiet('ball', 1);
    const s = e.state;
    const p = s.players[0];
    for (let k = 0; k < 8; k++) s.mobs.push(newMob(p.x + 250_000 + k * 90_000, p.y + (k % 2) * 90_000, 1e9));
    const events: SimEvent[] = [];
    for (let i = 0; i < 30 && s.balls.length === 0; i++) events.push(...steps(e, 1));
    // one kick only
    p.kickCd = 1e6;
    events.push(...steps(e, 60));
    expect(hits(events).length).toBe(6);
  });

  it('Heavy Kick: one hit, no bounce, the target knocked back', () => {
    const e = quiet('ball', 2);
    const s = e.state;
    const p = s.players[0];
    s.mobs.push(newMob(p.x + 300_000, p.y, 1e9), newMob(p.x + 420_000, p.y, 1e9));
    let hit: SimEvent | undefined;
    for (let i = 0; i < 60 && !hit; i++) hit = e.step([cmd(e)]).find((v) => v.type === 'hit');
    expect(hit).toMatchObject({ index: 0 });
    if (hit?.type !== 'hit') return;
    expect(dist(s.mobs[0].x - hit.x, s.mobs[0].y - hit.y)).toBeGreaterThan(FORM.heavyKnock - 10_000);
    expect(s.balls.length).toBe(0);
  });

  it('Whirl: the full circle from level 1, at a shorter reach', () => {
    const e = quiet('staff', 1);
    const s = e.state;
    const p = s.players[0];
    const reach = STAFF_FORMS[0].levels[0].reach;
    s.mobs.push(newMob(p.x + 150_000, p.y, 1e9), newMob(p.x - reach + 30_000, p.y, 1e9), newMob(p.x - reach - 60_000, p.y, 1e9));
    const events = steps(e, 15);
    expect(events.find((v) => v.type === 'sweep')).toMatchObject({ full: true, reach });
    expect(hits(events).sort()).toEqual([0, 1]);
  });

  it('Thrust: a narrow jab far out that pierces the line', () => {
    const e = quiet('staff', 2);
    const s = e.state;
    const p = s.players[0];
    const reach = STAFF_FORMS[1].levels[0].reach;
    // the aim and the line behind it, one beside the hero (out of the jab) and one past its reach
    s.mobs.push(newMob(p.x + 200_000, p.y, 1e9), newMob(p.x + reach - 30_000, p.y + 40_000, 1e9));
    s.mobs.push(newMob(p.x + 150_000, p.y + 240_000, 1e9), newMob(p.x + reach + 80_000, p.y, 1e9));
    const events = steps(e, 15);
    expect(events.find((v) => v.type === 'sweep')).toMatchObject({ full: false, reach, half: FORM.thrustHalf });
    expect(hits(events).sort()).toEqual([0, 1]);
  });

  it('Thrust stays a jab awakened', () => {
    const e = quiet('staff', 2);
    const p = e.state.players[0];
    p.relic = MAX_LEVEL;
    p.awakened = true;
    e.state.mobs.push(newMob(p.x + 200_000, p.y, 1e9), newMob(p.x - 200_000, p.y, 1e9));
    const events = steps(e, 15);
    expect(events.find((v) => v.type === 'sweep')).toMatchObject({ full: false });
    expect(hits(events)).toEqual([0]);
  });

  it('Quick Taps rings more often and shorter; the Great Bell seldom, wide, pushing mobs back', () => {
    const quick = quiet('fish', 1);
    const bell = quiet('fish', 2);
    const taps = (e: Engine) => {
      const p = e.state.players[0];
      e.state.mobs.push(newMob(p.x + 150_000, p.y, 1e9));
      return steps(e, 150).filter((v) => v.type === 'ring');
    };
    const q = taps(quick);
    const b = taps(bell);
    expect(q.length).toBeGreaterThan(b.length * 2);
    expect(q[0]).toMatchObject({ reach: FISH_FORMS[0].levels[0].reach });
    expect(b[0]).toMatchObject({ reach: FISH_FORMS[1].levels[0].reach, push: true });
    expect(q[0]).not.toHaveProperty('push');
    // the bell's ring pushed its mob out past where the hero taps again
    const e = quiet('fish', 2);
    const p = e.state.players[0];
    e.state.mobs.push(newMob(p.x + 150_000, p.y, 1e9));
    let hit: SimEvent | undefined;
    for (let i = 0; i < 60 && !hit; i++) hit = e.step([cmd(e)]).find((v) => v.type === 'hit');
    if (hit?.type !== 'hit') throw new Error('no hit');
    expect(dist(e.state.mobs[0].x - hit.x, e.state.mobs[0].y - hit.y)).toBeGreaterThan(FORM.bellPush - 10_000);
  });

  it('Wide Ring: one bead fewer, further out', () => {
    const e = quiet('beads', 1);
    const s = e.state;
    const p = s.players[0];
    steps(e, 1);
    expect(s.beads.length).toBe(BEADS_LEVELS[0].count - 1);
    expect(dist(s.beads[0].x - p.x, s.beads[0].y - p.y)).toBeGreaterThan(225_000);
    expect(beadsRings(p)[0].orbit).toBe(230_000);
  });

  it('Flung Bead: the lead bead flies at a foe, hits it and comes back to the ring', () => {
    const e = quiet('beads', 2);
    const s = e.state;
    const p = s.players[0];
    s.mobs.push(newMob(p.x + 500_000, p.y, 1e9));
    // nothing flies before the timer runs out
    const early = steps(e, FORM.flingEvery - 2);
    expect(s.beads.some((b) => b.fly)).toBe(false);
    expect(hits(early)).toEqual([]);
    let far = 0;
    const later: SimEvent[] = [];
    for (let i = 0; i < 40; i++) {
      later.push(...steps(e, 1));
      for (const b of s.beads) far = Math.max(far, dist(b.x - p.x, b.y - p.y));
    }
    expect(far).toBeGreaterThan(BEADS_LEVELS[0].orbit + 100_000);
    expect(hits(later)).toContain(0);
    expect(s.beads.every((b) => !b.fly)).toBe(true);
    expect(p.fling).toBeGreaterThan(0);
  });

  it('Twin Bowls: two bowls at two targets, the next throw after both are caught', () => {
    const e = quiet('bowl', 1);
    const s = e.state;
    const p = s.players[0];
    s.mobs.push(newMob(p.x + 300_000, p.y, 1e9), newMob(p.x, p.y + 350_000, 1e9));
    let most = 0;
    let dirs: number[][] = [];
    for (let i = 0; i < 60; i++) {
      steps(e, 1);
      if (s.bowls.length > most) {
        most = s.bowls.length;
        dirs = s.bowls.map((b) => [b.vx, b.vy]);
      }
    }
    expect(most).toBe(2);
    expect(dirs[0][0]).toBeGreaterThan(0);
    expect(dirs[1][1]).toBeGreaterThan(0);
  });

  it('Twin Bowls: with one target the second flies off at an angle', () => {
    const e = quiet('bowl', 1);
    const s = e.state;
    const p = s.players[0];
    s.mobs.push(newMob(p.x + 300_000, p.y, 1e9));
    for (let i = 0; i < 30 && s.bowls.length < 2; i++) steps(e, 1);
    expect(s.bowls.length).toBe(2);
    expect(s.bowls[1].vy).not.toBe(0);
  });

  it('Spinning Bowl: stops on its target, pulsing, drags none, then comes back', () => {
    const e = quiet('bowl', 2);
    const s = e.state;
    const p = s.players[0];
    const reach = BOWL_LEVELS[0].reach;
    // the aim, and one past it, near the far end the base bowl would reach
    s.mobs.push(newMob(p.x + 400_000, p.y, 1e9), newMob(p.x + reach - 20_000, p.y, 1e9));
    let still = 0;
    let dragged = 0;
    let stopX = 0;
    const events: SimEvent[] = [];
    for (let i = 0; i < 120; i++) {
      events.push(...steps(e, 1));
      const b = s.bowls[0];
      if (b && b.x === b.px && b.y === b.py) {
        still++;
        stopX = b.x - p.x;
      }
      if (b) dragged = Math.max(dragged, b.carried.length);
    }
    expect(still).toBeGreaterThanOrEqual(FORM.spinTicks - 1);
    // on the aim, which walked in while the first throw waited: short of the reach
    expect(stopX).toBeGreaterThan(0);
    expect(stopX).toBeLessThan(400_000 + BOWL.speed);
    expect(dragged).toBe(0);
    expect(hits(events).filter((i) => i === 0).length).toBeGreaterThanOrEqual(3);
  });

  it('Spinning Bowl: a foe close in is not where it stops, so the pull does not bring the crowd onto the hero', () => {
    const e = quiet('bowl', 2);
    const s = e.state;
    const p = s.players[0];
    const near = Math.trunc((BOWL_LEVELS[0].reach * FORM.spinNear) / 100);
    s.mobs.push(newMob(p.x + 120_000, p.y, 1e9));
    let stopX = 0;
    for (let i = 0; i < 60 && !stopX; i++) {
      steps(e, 1);
      const b = s.bowls[0];
      if (b && b.x === b.px && b.y === b.py) stopX = b.x - p.x;
    }
    expect(stopX).toBeGreaterThanOrEqual(near - BOWL.speed);
  });

  it('Spinning Bowl: its pulses draw the mobs nearby in', () => {
    const draw = FORM.spinDraw;
    // how far a mob beside the aim ends up from the spinning bowl, drawn in or not
    const gap = (d: number): number => {
      FORM.spinDraw = d;
      const e = quiet('bowl', 2);
      const s = e.state;
      const p = s.players[0];
      s.mobs.push(newMob(p.x + 400_000, p.y, 1e9), newMob(p.x + 400_000, p.y + 220_000, 1e9));
      let far = 0;
      for (let i = 0; i < 120; i++) {
        steps(e, 1);
        const b = s.bowls[0];
        if (b && b.x === b.px && b.y === b.py) far = dist(s.mobs[1].x - b.x, s.mobs[1].y - b.y);
      }
      return far;
    };
    try {
      expect(gap(draw)).toBeLessThan(gap(0) / 2);
    } finally {
      FORM.spinDraw = draw;
    }
  });
});
