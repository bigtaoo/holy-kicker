import { describe, expect, it } from 'vitest';
import { Kit, VOICES } from './synth';
import { CUES, type Cue } from './cues';

// A stand-in AudioContext that only counts what a voice builds and checks the values it is fed.
function fakeContext() {
  const made = { osc: 0, noise: 0 };
  const values: number[] = [];
  const param = () => ({
    value: 0,
    setValueAtTime: (v: number, t: number) => values.push(v, t),
    linearRampToValueAtTime: (v: number, t: number) => values.push(v, t),
    exponentialRampToValueAtTime: (v: number, t: number) => {
      if (v <= 0) throw new Error('exponential ramp to 0');
      values.push(v, t);
    },
  });
  const node = () => ({ connect: (n: unknown) => n });
  const ctx = {
    createOscillator: () => (made.osc++, { ...node(), type: 'sine', frequency: param(), start() {}, stop() {} }),
    createBufferSource: () => (made.noise++, { ...node(), buffer: null, start() {} }),
    createBiquadFilter: () => ({ ...node(), type: 'lowpass', frequency: param(), Q: param() }),
    createGain: () => ({ ...node(), gain: param() }),
  };
  return { ctx: ctx as unknown as AudioContext, made, values };
}

/** Seconds until the last part of `cue`'s voice ends. */
function length(cue: Cue): number {
  const kit = new Kit(fakeContext().ctx, {} as AudioNode, { duration: 2 } as AudioBuffer, 0);
  VOICES[cue](kit);
  return kit.end;
}

/** Seconds until the last noise in `cue`'s voice ends. */
function noiseEnd(cue: Cue): number {
  let end = 0;
  const kit = new Kit(fakeContext().ctx, {} as AudioNode, { duration: 2 } as AudioBuffer, 0);
  const noise = kit.noise.bind(kit);
  kit.noise = (dur, gain, o = {}) => {
    end = Math.max(end, (o.at ?? 0) + dur);
    noise(dur, gain, o);
  };
  VOICES[cue](kit);
  return end;
}

describe('procedural voices', () => {
  it('every cue builds a short voice from finite values', () => {
    for (const cue of Object.keys(CUES) as Cue[]) {
      const { ctx, made, values } = fakeContext();
      const kit = new Kit(ctx, {} as AudioNode, { duration: 2 } as AudioBuffer, 10);
      VOICES[cue](kit);
      expect(made.osc + made.noise, cue).toBeGreaterThan(0);
      expect(values.every(Number.isFinite), cue).toBe(true);
      expect(kit.end, cue).toBeGreaterThan(0);
      expect(kit.end, cue).toBeLessThan(4);
    }
  });

  it('keeps the UI cues brief, the chest the longest of them', () => {
    for (const cue of ['uiOpen', 'uiClose', 'uiTab', 'deal', 'coin'] as const) expect(length(cue), cue).toBeLessThan(0.4);
    expect(length('chest')).toBeGreaterThan(length('stamp'));
  });

  it("keeps a yard's sounds dry: done in half a second or so, their noise only at a stroke", () => {
    for (const cue of ['gateOpen', 'gateShut', 'hallFoe'] as const) expect(length(cue), cue).toBeLessThan(0.6);
    expect(length('jar')).toBeLessThan(0.15);
    // the drum's and the doors' last stroke falls at 0.2 s or so
    for (const cue of ['gateOpen', 'hallFoe'] as const) expect(noiseEnd(cue), cue).toBeLessThan(0.26);
    for (const cue of ['gateShut', 'jar'] as const) expect(noiseEnd(cue), cue).toBeLessThan(0.1);
  });
});
