import { describe, expect, it } from 'vitest';
import { along, LIGHT, partOf, trainLight, walkAt } from './trainPath';

describe('the road', () => {
  it('cuts a polyline by length', () => {
    const line = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 30 }];
    expect(along(line, 0)).toEqual({ x: 0, y: 0 });
    expect(along(line, 0.5)).toEqual({ x: 10, y: 10 });
    expect(along(line, 1)).toEqual({ x: 10, y: 30 });
    expect(partOf(line, 0.2)).toEqual([{ x: 0, y: 0 }, { x: 8, y: 0 }]);
    expect(along(line, 2)).toEqual({ x: 10, y: 30 });
  });
});

describe('the moment a node is trained', () => {
  it('bursts, sends the light on, then pops the next node and settles', () => {
    const start = trainLight(0);
    expect(start.burst).toBe(0);
    expect(start.scale).toBeCloseTo(0.7);
    expect(start.light).toBeNull();
    expect(start.road).toBe(0);
    const mid = trainLight((LIGHT.leave + LIGHT.arrive) / 2);
    expect(mid.light).toBeGreaterThan(0);
    expect(mid.light).toBeLessThan(1);
    expect(mid.nextScale).toBeCloseTo(0.82);
    const there = trainLight(LIGHT.arrive + 0.01);
    expect(there.light).toBeNull();
    expect(there.road).toBe(1);
    expect(there.arrival).not.toBeNull();
    const end = trainLight(LIGHT.end);
    expect(end.burst).toBeNull();
    expect(end.arrival).toBeNull();
    expect(end.scale).toBeCloseTo(1);
    expect(end.nextScale).toBeCloseTo(1);
  });

  it('walks the spark now and then, never on an empty road', () => {
    expect(walkAt(0.1, 0)).toBeNull();
    const w = walkAt(0.2, 10)!;
    expect(w.u).toBeGreaterThan(0);
    expect(w.alpha).toBeGreaterThan(0);
    expect(walkAt(4, 10)).toBeNull();
    expect(walkAt(4.5 + 0.2, 10)).toEqual(w);
    // the run stays short of the period on the longest page
    expect(walkAt(2.3, 99)).toBeNull();
  });
});
