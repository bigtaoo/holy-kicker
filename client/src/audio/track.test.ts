import { describe, expect, it } from 'vitest';
import { runTrack } from './track';

describe('runTrack', () => {
  const run = (chapter: number) => ({ chapter, waves: 60 });

  it('plays the battle music on maps 1 and 2 and each later map its own', () => {
    expect([1, 2, 3, 4, 5].map((c) => runTrack(run(c), 1))).toEqual(['battle', 'battle', 'snow', 'market', 'peak']);
  });

  it('follows the map when the chapters wrap round in a later act', () => {
    expect(runTrack(run(8), 1)).toBe('snow');
    expect(runTrack(run(15), 1)).toBe('peak');
  });

  it('plays the boss music on a boss wave on any map', () => {
    expect(runTrack(run(4), 60)).toBe('boss');
    expect(runTrack(run(1), 60)).toBe('boss');
  });

  it('keeps the battle music in the sandbox, which has no waves', () => {
    expect(runTrack({ chapter: 1, waves: 0 }, 0)).toBe('battle');
  });
});
