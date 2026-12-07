import { describe, expect, it } from 'vitest';
import { flowRows } from './resultsRows';

describe('flowRows', () => {
  it('centres one row of items that fit', () => {
    const f = flowRows([[100, 50], [200, 50]], 1000, 20, 10);
    expect(f.at).toEqual([[-110, 25], [60, 25]]);
    expect(f.height).toBe(50);
  });

  it('starts a new row when the next item would run past the width, each row as tall as its tallest', () => {
    const f = flowRows([[400, 60], [400, 80], [400, 50]], 900, 20, 10);
    expect(f.at[0][1]).toBe(40);
    expect(f.at[1][1]).toBe(40);
    expect(f.at[2]).toEqual([0, 80 + 10 + 25]);
    expect(f.height).toBe(80 + 10 + 50);
  });

  it('gives an item wider than the width a row of its own, and nothing no height', () => {
    const f = flowRows([[50, 40], [1200, 40], [50, 40]], 1000, 20, 10);
    expect(f.at.map(([, y]) => y)).toEqual([20, 70, 120]);
    expect(flowRows([], 1000, 20, 10)).toEqual({ at: [], height: 0 });
  });
});
