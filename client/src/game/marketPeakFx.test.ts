import { Graphics } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { FP, MARKET, PEAK, newMob, type Mob } from '@hk/engine';
import type { FxPool } from './fx';
import { drumFx, escapeFx, hookedFx, marketPeakLines, pairFx, peddlerFx, rageFx } from './marketPeakFx';
import { double } from '../testkit/double';

/** A mob of `kind` at (x, y) world units with `extra` fields. */
function mob(kind: Mob['kind'], x: number, y: number, extra: Partial<Mob> = {}): Mob {
  return Object.assign(newMob(x * FP, y * FP, 50, kind), extra);
}

function lines(mobs: Mob[], hx = 0, hy = 0): { drew: boolean; width: number; height: number } {
  const g = new Graphics();
  const drew = marketPeakLines(g, mobs, 0.5, hx, hy);
  const b = g.getLocalBounds();
  return { drew, width: b.width, height: b.height };
}

describe('market and peak lines', () => {
  it('draws a Wuchang chain once, between the two, and none to a fallen partner', () => {
    const a = mob('wuchang', -200, 0, { vx: 1 });
    const b = mob('wuchang', 200, 0, { vx: 0, vy: 1 });
    const pair = lines([a, b]);
    expect(pair.drew).toBe(true);
    expect(pair.width).toBeGreaterThanOrEqual(400);
    expect(pair.width).toBeLessThan(400 + (MARKET.pair.width * 2) / FP + 20);
    b.hp = 0;
    expect(lines([a, b]).drew).toBe(false);
  });

  it("draws a planted pillar's beam as long as it hurts, none while it walks or is stunned", () => {
    const m = mob('eyepillar', 0, 0, { t: 1, vx: 0, vy: 1 });
    const beam = lines([m]);
    expect(beam.drew).toBe(true);
    expect(beam.width).toBeGreaterThanOrEqual(PEAK.eyepillar.length / FP);
    expect(lines([{ ...m, t: 0 }]).drew).toBe(false);
    expect(lines([{ ...m, stun: 5 }]).drew).toBe(false);
  });

  it("draws a hook's line while it stares and its chain to the hero while it pulls, nothing in between", () => {
    const staring = mob('hook', 0, 0, { t: Math.trunc(PEAK.hook.warn / 2), vx: 0, vy: 1000 });
    const line = lines([staring]);
    expect(line.drew).toBe(true);
    // the lane starts a little off the hook and runs to the end of its throw
    expect(line.height).toBeGreaterThanOrEqual((PEAK.hook.range - PEAK.hook.width) / FP);
    const pulling = lines([mob('hook', 0, 0, { t: -3 })], 300, 0);
    expect(pulling.drew).toBe(true);
    expect(pulling.width).toBeGreaterThanOrEqual(300);
    expect(lines([mob('hook', 0, 0, { t: PEAK.hook.warn + 5 })]).drew).toBe(false);
    // stunned, it holds its stare (the throw still comes); fallen, it shows nothing
    expect(lines([{ ...staring, stun: 5 }]).drew).toBe(true);
    expect(lines([{ ...staring, hp: 0 }]).drew).toBe(false);
  });

  it('draws nothing for other mobs', () => {
    expect(lines([mob('chaser', 0, 0), mob('drum', 10, 10), mob('umbrella', 20, 20)]).drew).toBe(false);
  });
});

describe('market and peak effects', () => {
  it('each emits from the pool around where it happened', () => {
    const shots: { x: number; y: number; size1: number }[] = [];
    const fx = double<FxPool>({ emit: (p) => (shots.push({ x: p.x, y: p.y, size1: p.size1 }), true) });
    for (const f of [pairFx, peddlerFx, escapeFx, rageFx, drumFx, hookedFx]) {
      shots.length = 0;
      f(fx, 500, 800);
      expect(shots.length).toBeGreaterThan(0);
      for (const s of shots) expect(Math.hypot(s.x - 500, s.y - 800)).toBeLessThan(100);
    }
  });
});
