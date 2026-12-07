import { describe, expect, it } from 'vitest';
import { adjusterOf, covers, dirOf, largest, navAdjust, nearest, nextFocus, onScreen, type Box } from './focusGeom';

const box = (x: number, y: number, w = 100, h = 50): Box => ({ x, y, w, h });

describe('dirOf', () => {
  it('reads the arrows only', () => {
    expect(dirOf('ArrowUp')).toBe('up');
    expect(dirOf('ArrowRight')).toBe('right');
    expect(dirOf('KeyW')).toBeNull();
    expect(dirOf('Enter')).toBeNull();
  });
});

describe('nextFocus', () => {
  // a 2 by 2 grid and a wide button under it
  const grid = [box(0, 0), box(200, 0), box(0, 100), box(200, 100), box(0, 300, 300, 80)];

  it('steps along the row or column', () => {
    expect(nextFocus(grid[0], grid, 'right')).toBe(1);
    expect(nextFocus(grid[0], grid, 'down')).toBe(2);
    expect(nextFocus(grid[3], grid, 'left')).toBe(2);
    expect(nextFocus(grid[3], grid, 'up')).toBe(1);
  });

  it('reaches a wide button below from either column, and stays at the edge', () => {
    expect(nextFocus(grid[2], grid, 'down')).toBe(4);
    expect(nextFocus(grid[3], grid, 'down')).toBe(4);
    expect(nextFocus(grid[4], grid, 'down')).toBe(-1);
    expect(nextFocus(grid[1], grid, 'right')).toBe(-1);
  });

  it('keeps to its row before a nearer box off it', () => {
    const row = [box(0, 0), box(400, 0), box(150, 200)];
    expect(nextFocus(row[0], row, 'right')).toBe(1);
  });

  it('skips a box level with it when going up or down', () => {
    expect(nextFocus(box(0, 0), [box(300, 0)], 'down')).toBe(-1);
  });
});

describe('largest and nearest', () => {
  it('pick the biggest box (first of equals) and the nearest middle', () => {
    expect(largest([box(0, 0), box(0, 0, 300, 100), box(0, 0, 100, 300)])).toBe(1);
    expect(largest([])).toBe(-1);
    expect(nearest(210, 10, [box(0, 0), box(200, 0)])).toBe(1);
    expect(nearest(0, 0, [])).toBe(-1);
  });
});

describe('covers and onScreen', () => {
  it('tell a backdrop from a panel and what is off screen', () => {
    expect(covers(box(-100, -500, 1300, 3000), 1080, 1920)).toBe(true);
    expect(covers(box(0, 0, 1080, 1000), 1080, 1920)).toBe(false);
    expect(onScreen(box(1100, 0), 1080, 1920)).toBe(false);
    expect(onScreen(box(1000, 0), 1080, 1920)).toBe(true);
    expect(onScreen(box(0, 0, 0, 10), 1080, 1920)).toBe(false);
  });
});

describe('navAdjust', () => {
  it('lets a control take left and right', () => {
    const bar = {};
    const steps: number[] = [];
    expect(adjusterOf(bar)).toBeUndefined();
    navAdjust(bar, (s) => steps.push(s));
    adjusterOf(bar)!(-1);
    adjusterOf(bar)!(1);
    expect(steps).toEqual([-1, 1]);
  });
});
