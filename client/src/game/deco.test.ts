import { describe, expect, it } from 'vitest';
import { DECO, scatterDeco, type DecoKind } from './deco';

const KINDS: DecoKind[] = [
  { name: 'tuft', weight: 3, size: 90 },
  { name: 'rock', weight: 1, size: 110 },
];

describe('scatterDeco', () => {
  const items = scatterDeco(KINDS);
  const props = items.filter((d) => d.kind >= 0);
  const patches = items.filter((d) => d.kind < 0);

  it('is the same field for the same seed', () => {
    expect(scatterDeco(KINDS)).toEqual(items);
    expect(scatterDeco(KINDS, DECO, 8)).not.toEqual(items);
  });

  it('puts patches below the props', () => {
    expect(items.findIndex((d) => d.kind >= 0)).toBe(patches.length);
  });

  it('fills about the asked share of cells, by weight, and stays in the field', () => {
    const cells = (2 * DECO.field / DECO.cell) ** 2;
    expect(props.length / cells).toBeGreaterThan(DECO.fill - 0.08);
    expect(props.length / cells).toBeLessThan(DECO.fill + 0.08);
    const tufts = props.filter((d) => d.kind === 0).length / props.length;
    expect(tufts).toBeGreaterThan(0.65);
    expect(tufts).toBeLessThan(0.85);
    for (const d of items) {
      expect(Math.abs(d.x)).toBeLessThanOrEqual(DECO.field + DECO.patchCell);
      expect(Math.abs(d.y)).toBeLessThanOrEqual(DECO.field + DECO.patchCell);
    }
  });

  it('keeps the start clear of props', () => {
    expect(props.every((d) => Math.hypot(d.x, d.y) >= 250)).toBe(true);
  });

  it('scales sizes around the kind size', () => {
    for (const d of props) {
      expect(d.size / KINDS[d.kind].size).toBeGreaterThanOrEqual(0.8);
      expect(d.size / KINDS[d.kind].size).toBeLessThanOrEqual(1.2);
    }
  });

  it('gives only patches without kinds', () => {
    expect(scatterDeco([]).every((d) => d.kind < 0)).toBe(true);
  });
});

describe('scatterDeco landmarks', () => {
  const WITH: DecoKind[] = [...KINDS, { name: 'shrine', weight: 1, size: 340, landmark: true }];
  const items = scatterDeco(WITH);
  const marks = items.filter((d) => d.kind === 2);
  const props = items.filter((d) => d.kind === 0 || d.kind === 1);
  const period = DECO.field * 2;
  const gap = (a: number, b: number) => {
    const d = Math.abs(a - b) % period;
    return Math.min(d, period - d);
  };

  it('places a few, on their own coarse grid, apart from each other and the start', () => {
    const cells = (period / DECO.landmarkCell) ** 2;
    expect(marks.length).toBeGreaterThan(cells * DECO.landmarkFill * 0.4);
    expect(marks.length).toBeLessThanOrEqual(cells);
    for (const a of marks) {
      expect(Math.hypot(a.x, a.y)).toBeGreaterThanOrEqual(250 + a.size);
      for (const b of marks) {
        if (a !== b) expect(Math.hypot(gap(a.x, b.x), gap(a.y, b.y))).toBeGreaterThanOrEqual(DECO.landmarkCell / 2);
      }
    }
  });

  it('never picks a landmark for a small prop cell, and draws landmarks last', () => {
    expect(items.slice(items.length - marks.length).every((d) => d.kind === 2)).toBe(true);
    for (const d of marks) expect(d.size / 340).toBeGreaterThanOrEqual(0.9);
  });

  it('clears the small props round each landmark, across the wrap too', () => {
    for (const l of marks) {
      for (const d of props) expect(Math.hypot(gap(d.x, l.x), gap(d.y, l.y))).toBeGreaterThanOrEqual((l.size + d.size) / 2);
    }
  });

  it('leaves the rest of the field where it was without landmarks', () => {
    const plain = scatterDeco(KINDS);
    const key = (d: { x: number; y: number }) => `${d.x},${d.y}`;
    const before = new Set(plain.map(key));
    expect(items.filter((d) => d.kind !== 2).every((d) => before.has(key(d)))).toBe(true);
    expect(props.length).toBeGreaterThan(plain.filter((d) => d.kind >= 0).length * 0.85);
  });
});
