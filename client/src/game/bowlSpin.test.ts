import { FORM } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { pulseRing, SPIN_RADIUS, spinPhase } from './bowlSpin';

describe('spinning bowl', () => {
  it('pulses only while it stands at its far end', () => {
    expect(spinPhase({ travel: 100, back: false, spin: 30 }, 0)).toBeNull();
    expect(spinPhase({ travel: 0, back: true, spin: 0 }, 0)).toBeNull();
    expect(spinPhase({ travel: 0, back: false }, 0)).toBeNull();
    expect(spinPhase({ travel: -5, back: false, spin: 0 }, 0)).toBeNull();
    // a pulse lands when the count reaches a multiple of the gap: the next starts there
    const every = FORM.spinEvery;
    expect(spinPhase({ travel: 0, back: false, spin: every * 2 }, 0)).toBe(0);
    expect(spinPhase({ travel: 0, back: false, spin: every * 2 - 1 }, 0.5)).toBeCloseTo(1.5 / every);
    expect(spinPhase({ travel: 0, back: false, spin: every + 1 }, 1)).toBe(1);
  });

  it('grows each ring from the bowl to the pulse reach, fading', () => {
    expect(pulseRing(0, 60)).toEqual({ r: 60, alpha: 1 });
    expect(pulseRing(1, 60).r).toBeCloseTo(SPIN_RADIUS);
    expect(pulseRing(1, 60).alpha).toBe(0);
    expect(pulseRing(0.5, 60).r).toBeGreaterThan(60 + (SPIN_RADIUS - 60) / 2);
  });
});
