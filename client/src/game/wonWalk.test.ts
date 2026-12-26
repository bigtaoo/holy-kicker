import { DEFAULT_RUN, DOORS, Engine, FP, HERO, TICK_RATE, yardGates, yardHalf, type SimState } from '@hk/engine';
import { stageConfig } from '@hk/engine/stage';
import { describe, expect, it, vi } from 'vitest';
import { WonWalk } from './wonWalk';

const DT = 1 / 60;
const NORTH = { x: 0, y: -1 };
const STILL = { x: 0, y: 0 };

/** Stage 1-1's walled yard with the run over and the hero at (x, y) world units. */
function won(x: number, y: number, wide = false): SimState {
  const s = new Engine({ ...DEFAULT_RUN, seed: 9, wide, ...stageConfig(1, 1) }).state;
  s.outcome = 'won';
  if (s.yard) delete s.yard.plot;
  Object.assign(s.players[0], { x: x * FP, px: x * FP, y: y * FP, py: y * FP });
  return s;
}

function walk(w: WonWalk, seconds: number, move: { x: number; y: number }): void {
  for (let t = 0; t < seconds; t += DT) w.update(DT, move);
}

describe("the walk out of a won stage's hall", () => {
  it.each([[false], [true]])('goes through the north door once, and leaves the run as it ended (wide: %s)', (wide) => {
    const s = won(0, 0, wide);
    const before = JSON.stringify(s);
    const through = vi.fn();
    const w = new WonWalk(s, 1, through);
    walk(w, 1, STILL);
    expect(w.at).toEqual({ x: 0, y: 0 });
    walk(w, 8, NORTH);
    expect(through).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(s)).toBe(before);
  });

  it("stands while the rewards come in, then walks at the hero's speed", () => {
    const w = new WonWalk(won(0, 0), 1, () => {});
    walk(w, 0.1, STILL);
    walk(w, 1, NORTH);
    expect(w.at.y).toBe(0);
    walk(w, 1, NORTH);
    expect(w.moving).toBe(true);
    expect(w.step.y).toBeCloseTo(-HERO.speed / FP, 0);
    const y = w.at.y;
    walk(w, 0.5, NORTH);
    expect(y - w.at.y).toBeCloseTo((HERO.speed / FP) * TICK_RATE * 0.5, -1.5);
  });

  it('is not taken through by what the fight left held, until it lets go or turns', () => {
    const through = vi.fn();
    const w = new WonWalk(won(0, 0), 1, through);
    walk(w, 6, NORTH);
    expect(w.at.y).toBe(0);
    walk(w, 0.1, STILL);
    walk(w, 6, NORTH);
    expect(through).toHaveBeenCalledTimes(1);
    const turned = new WonWalk(won(0, 0), 1, () => {});
    walk(turned, 3, NORTH);
    walk(turned, 1, { x: -1, y: 0 });
    expect(turned.at.x).toBeLessThan(0);
    expect(turned.facing).toBe(-1);
  });

  it('is drawn without the spells the fight left out, the gems still there', () => {
    const s = won(0, 0);
    s.knives.push({} as SimState['knives'][number]);
    s.gems.push({} as SimState['gems'][number]);
    const w = new WonWalk(s, 1, () => {});
    expect(w.drawn.knives).toEqual([]);
    expect(w.drawn.gems).toBe(s.gems);
    expect(s.knives).toHaveLength(1);
  });

  it('stays inside the walls beside the door', () => {
    const through = vi.fn();
    const side = Math.round((yardGates(false)[DOORS.single].x + DOORS.halfW) / FP) + 150;
    const w = new WonWalk(won(side, 0), 1, through);
    walk(w, 0.1, STILL);
    walk(w, 8, NORTH);
    expect(through).not.toHaveBeenCalled();
    expect(w.at.y).toBeGreaterThan(-yardHalf(false).h / FP);
  });
});
