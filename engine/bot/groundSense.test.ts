import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, LATE, MAP_RULES } from '../config';
import { Engine } from '../Engine';
import { circle } from '../hazard';
import { TRIG_ONE } from '../math/trig';
import { newMob } from '../state';
import { playChapter } from './balance';
import { groundDanger, groundGoal } from './groundSense';

// What the balance bot reads off the late ground (docs/content.md "Map mechanics", "Late mobs").

/** A late chapter's state with nothing on its ground and no mobs. */
function bare(chapter = 16) {
  const s = new Engine({ ...DEFAULT_RUN, waves: 50, chapter }).state;
  const g = s.ground!;
  g.hazards = [];
  g.props = [];
  g.altar = null;
  s.mobs = [];
  return s;
}

describe('ground sense', () => {
  it('reads nothing off the early ground', () => {
    const s = new Engine({ ...DEFAULT_RUN, waves: 50, chapter: 1 }).state;
    expect(s.ground).toBeUndefined();
    expect(groundDanger(s, 0, 0, true)).toBe(0);
    expect(groundGoal(s, s.players[0])).toBeNull();
  });

  it('fears a circle hazard near and a column ahead of its tail, not beside it', () => {
    const s = bare();
    s.ground!.hazards.push(circle('gas', 0, 0, 100_000, 0, 1, 1, 1, 1));
    expect(groundDanger(s, 50_000, 0, false)).toBeGreaterThan(0);
    expect(groundDanger(s, 500_000, 0, false)).toBe(0);
    s.ground!.hazards = [{ ...circle('soldiers', 0, 0, 100_000, 0, 1, 1, 1, 1), dx: TRIG_ONE, dy: 0, len: 400_000 }];
    expect(groundDanger(s, 2_000_000, 0, false)).toBeGreaterThan(0);
    expect(groundDanger(s, -1_000_000, 0, false)).toBe(0);
    expect(groundDanger(s, 0, 600_000, false)).toBe(0);
  });

  it("fears a lit fuse ghost's blast and dash, and a crossing serpent's way", () => {
    const s = bare();
    s.mobs.push(newMob(0, 0, 10, 'fuse', -20));
    const near = LATE.fuse.radius;
    expect(groundDanger(s, near, 0, false)).toBeGreaterThan(0);
    // dashing east: its way ahead is feared, behind it is not
    s.mobs[0].vx = 20_000;
    expect(groundDanger(s, 300_000, 0, false)).toBeGreaterThan(0);
    expect(groundDanger(s, -3 * near, 0, false)).toBe(0);
    s.mobs = [newMob(0, 0, 10, 'serpent', -30)];
    s.mobs[0].vy = 20_000;
    expect(groundDanger(s, 0, 400_000, false)).toBeGreaterThan(0);
    // calm late mobs and fallen ones mean nothing
    s.mobs = [newMob(0, 0, 10, 'serpent', 5), newMob(0, 0, 0, 'fuse', -5), newMob(0, 0, 10, 'mask', 0)];
    expect(groundDanger(s, 0, 0, false)).toBe(0);
  });

  it('pulls a seeking bot into a lit altar near, and has it stand once inside', () => {
    const s = bare(11);
    const p = s.players[0];
    p.x = p.y = 0;
    s.ground!.altar = { x: 600_000, y: 0, t: 0, life: 100 };
    expect(groundDanger(s, 0, 0, true)).toBeGreaterThan(groundDanger(s, 500_000, 0, true));
    expect(groundDanger(s, 0, 0, false)).toBe(0);
    expect(groundGoal(s, p)).toEqual([600_000, 0]);
    p.x = 600_000 - MAP_RULES.altar.radius / 4;
    expect(groundGoal(s, p)).toEqual([0, 0]);
  });

  it('steps into the nearest breakable prop, never a vent', () => {
    const s = bare(12);
    const p = s.players[0];
    p.x = p.y = 0;
    const prop = (kind: 'bubble' | 'pillar' | 'vent', x: number) => ({ kind, x, y: 0, radius: 60_000, hp: 3, solid: false, t: 0 });
    s.ground!.props.push(prop('vent', 50_000), prop('pillar', 250_000), prop('bubble', 150_000));
    expect(groundGoal(s, p)).toEqual([150_000, 0]);
    s.ground!.props = [prop('vent', 50_000), prop('bubble', 900_000)];
    expect(groundGoal(s, p)).toBeNull();
  });

  // a minute of a late chapter: the bot reads its ground, the report counts its running and late hurt
  it('plays a late chapter and counts the late ground', { timeout: 30_000 }, () => {
    const r = playChapter(5, 'casual', 50, 1.5, 'ball', [], 16);
    expect(r.outcome).not.toBe('won');
    expect(r.running).toBeGreaterThanOrEqual(0);
    expect(Object.keys(r.late)).toEqual(['mask', 'serpent', 'fuse', 'map']);
  });
});
