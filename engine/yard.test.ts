import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, type RunConfig } from './config';
import { Engine } from './Engine';
import { hashState } from './hash';
import { YARD, yardCount, yardGates, yardHalf, yardProgress, yardRun, yardWarns } from './yard';

// The yard prototype: a first run inside a small walled field (yard.ts).

const FIVE: RunConfig = { ...DEFAULT_RUN, seed: 11, waves: 20, chapter: 1, revives: 0, firstRun: true, yard: 'five' };

describe('yard field', () => {
  it('is only the runs that ask for it, and leaves no trace on the others', () => {
    expect(yardRun(FIVE)).toBe(true);
    const { yard: _yard, ...open } = FIVE;
    expect(yardRun(open)).toBe(false);
    const s = new Engine(open).state;
    expect('yard' in s).toBe(false);
    expect(yardProgress(s)).toBe(0);
  });

  it('has three gates in every wall, clear of the corners', () => {
    for (const wide of [false, true]) {
      const { w, h } = yardHalf(wide);
      const gates = yardGates(wide);
      expect(gates).toHaveLength(12);
      for (const g of gates) {
        const side = g.side % 2 === 0;
        expect(Math.abs(side ? g.y : g.x)).toBe(side ? h : w);
        expect(Math.abs(side ? g.x : g.y) + YARD.gateHalf).toBeLessThan(side ? w : h);
      }
    }
  });

  it('counts the yards of its mode', () => {
    expect(yardCount(FIVE)).toBe(YARD.yards);
    expect(yardCount({ ...FIVE, yard: 'single' })).toBe(1);
  });
});

describe('yard state', () => {
  it('opens on two different sides, the same for the same seed', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const a = new Engine({ ...FIVE, seed }).state;
      expect(a.yard?.n).toBe(1);
      expect(a.yard?.side).not.toBe(a.yard?.next);
      expect(hashState(new Engine({ ...FIVE, seed }).state)).toBe(hashState(a));
    }
  });

  it('warns only for the last moments of a side, and never while the doors are open', () => {
    const y = new Engine(FIVE).state.yard!;
    y.sideT = YARD.warnTicks + 1;
    expect(yardWarns(y)).toBe(false);
    y.sideT = YARD.warnTicks;
    expect(yardWarns(y)).toBe(true);
    y.pause = 1;
    expect(yardWarns(y)).toBe(false);
  });

  it('tells how far through the yard the hero is', () => {
    const s = new Engine(FIVE).state;
    s.wave = 6;
    s.yard!.quota = 200;
    s.waveKills = 100;
    expect(yardProgress(s)).toBe(37);
    s.yard!.pause = 1;
    expect(yardProgress(s)).toBe(100);
  });
});
