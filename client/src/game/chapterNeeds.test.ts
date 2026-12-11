import { describe, expect, it } from 'vitest';
import { piecesFor, piecesKept } from './chapterNeeds';

const sorted = (s: Set<string>) => [...s].sort();

describe('piecesFor', () => {
  it("draws each chapter's horde from its chapter on, and a boss in its chapter and the next", () => {
    expect(sorted(piecesFor(0))).toEqual([]);
    expect(sorted(piecesFor(1))).toEqual(['temple']);
    expect(sorted(piecesFor(2))).toEqual(['carp', 'marsh']);
    expect(sorted(piecesFor(3))).toEqual(['carp', 'marsh', 'snow', 'witch']);
    expect(sorted(piecesFor(4))).toEqual(['ghost', 'judge', 'marsh', 'snow', 'witch']);
    expect(sorted(piecesFor(5))).toEqual(['ghost', 'judge', 'marsh', 'peak', 'snow']);
  });

  it("draws the temple's own mobs on the temple map and, from act 2, on the map before it", () => {
    expect(piecesFor(5).has('temple')).toBe(false);
    expect(piecesFor(10).has('temple')).toBe(true);
    expect(piecesFor(0).has('temple')).toBe(false);
  });

  it("draws a later chapter by its map, with the Inner Demon as the temple map's mid-boss", () => {
    expect(sorted(piecesFor(6))).toEqual(['bell', 'late', 'marsh', 'peak', 'temple']);
    expect(sorted(piecesFor(7))).toEqual(['carp', 'late', 'marsh', 'snow', 'turtle']);
  });

  it('draws each night boss from its own sheet in the chapters it walks', () => {
    expect(sorted(piecesFor(8))).toEqual(['carp', 'ghost', 'late', 'marsh', 'ogre', 'snow', 'witch']);
    expect(sorted(piecesFor(9))).toEqual(['ghost', 'judge', 'late', 'marsh', 'peak', 'puppeteer', 'snow', 'witch']);
    // map 5's own night boss, the stone fiend (engine 66)
    expect(piecesFor(10).has('golem')).toBe(true);
    expect(piecesFor(15).has('golem')).toBe(true);
    expect(piecesFor(5).has('golem')).toBe(false);
  });

  it("adds the next map's horde from act 2, the shards from act 3 and the rush's bosses in act 4", () => {
    expect(sorted(piecesFor(11))).toEqual(['bell', 'late', 'marsh', 'peak', 'snow', 'temple', 'turtle']);
    expect(sorted(piecesFor(16))).toEqual(['bell', 'carp', 'late', 'marsh', 'peak', 'snow', 'temple']);
    expect(sorted(piecesFor(20))).toEqual(['carp', 'ghost', 'golem', 'judge', 'late', 'marsh', 'peak', 'snow', 'temple', 'witch']);
  });
});

describe('piecesKept', () => {
  it("keeps the next chapter's too, so the lobby's fetch ahead is not thrown away", () => {
    expect(sorted(piecesKept(1))).toEqual(['carp', 'marsh', 'temple']);
    expect(sorted(piecesKept(5))).toEqual(['bell', 'ghost', 'judge', 'late', 'marsh', 'peak', 'snow', 'temple']);
    expect(sorted(piecesKept(20))).toEqual(sorted(piecesFor(20)));
  });
});
