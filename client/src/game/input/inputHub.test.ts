import { describe, expect, it } from 'vitest';
import { padSnap as pad } from '../../testkit/pad';
import { InputHub, type Captured } from './inputHub';

function hub() {
  const h = new InputHub();
  const keys: string[] = [];
  h.onKey((code, repeat) => keys.push(repeat ? `${code}*` : code));
  return { h, keys };
}

describe('InputHub', () => {
  it('passes keys through with the bindings and says which ones the game keeps', () => {
    const { h, keys } = hub();
    expect(h.keyDown('KeyW', false)).toBe(true);
    expect(h.keyDown('Space', false)).toBe(true);
    expect(h.keyDown('Enter', false)).toBe(false);
    expect(h.keyDown('Digit2', true)).toBe(false);
    expect(keys).toEqual(['KeyW', 'Space', 'Enter', 'Digit2*']);
    h.bind({ pause: ['KeyQ'] }, undefined);
    h.keyDown('KeyQ', false);
    h.keyDown('KeyP', false);
    expect(keys.slice(4)).toEqual(['KeyP']);
  });

  it('moves by the held keys and the pad, at most unit length', () => {
    const { h } = hub();
    h.keyDown('KeyD', false);
    expect(h.move()).toEqual({ x: 1, y: 0 });
    h.padFrame(pad([], 1, 0), 0);
    expect(h.move()).toEqual({ x: 1, y: 0 });
    h.padFrame(pad([], 0, 1), 16);
    expect(Math.hypot(h.move().x, h.move().y)).toBeCloseTo(1);
    h.keyUp('KeyD');
    h.blur();
    expect(h.move()).toEqual({ x: 0, y: 0 });
  });

  it('sends the pad buttons to the listeners as keys', () => {
    const { h, keys } = hub();
    h.padFrame(pad([0]), 0);
    h.padFrame(pad([9]), 16);
    expect(keys).toEqual(['Enter', 'KeyP']);
    expect(h.padUsed).toBe(true);
    expect(h.padId).toContain('STANDARD');
  });

  it('gives the next key or button to a capture alone, once', () => {
    const { h, keys } = hub();
    const got: Captured[] = [];
    h.capture((c) => got.push(c));
    expect(h.waiting).toBe(true);
    expect(h.keyDown('KeyK', true)).toBe(true); // a held key repeating is not a choice
    h.keyDown('KeyK', false);
    expect(h.waiting).toBe(false);
    h.capture((c) => got.push(c));
    h.padFrame(pad([3]), 0);
    h.keyDown('KeyJ', false);
    expect(got).toEqual([{ key: 'KeyK' }, { button: 3 }]);
    expect(keys).toEqual(['KeyJ']);
  });

  it('stops waiting when the capture is given up, and listeners can leave', () => {
    const h = new InputHub();
    const got: Captured[] = [];
    const cancel = h.capture((c) => got.push(c));
    cancel();
    const keys: string[] = [];
    const off = h.onKey((c) => keys.push(c));
    h.keyDown('KeyK', false);
    off();
    h.keyDown('KeyL', false);
    expect(got).toEqual([]);
    expect(keys).toEqual(['KeyK']);
    expect(h.keyBinds.pause).toEqual(['KeyP']);
    expect(h.padBinds.ok).toEqual([0]);
  });
});
