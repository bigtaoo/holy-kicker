import { describe, expect, it } from 'vitest';
import { DEFAULT_KEYS, DEFAULT_PAD, changedOnly, keyBinds, keyMove, padBinds, rebind, remapKey } from './bindings';

describe('keyBinds and padBinds', () => {
  it('fill in the defaults around the changes, as copies', () => {
    const k = keyBinds({ pause: ['KeyQ'] });
    expect(k.pause).toEqual(['KeyQ']);
    expect(k.up).toEqual(DEFAULT_KEYS.up);
    k.up.push('KeyI');
    expect(DEFAULT_KEYS.up).toEqual(['KeyW', 'ArrowUp']);
    expect(padBinds(undefined)).toEqual(DEFAULT_PAD);
  });

  it('keep only what differs from the defaults', () => {
    expect(changedOnly(keyBinds(undefined), DEFAULT_KEYS)).toEqual({});
    expect(changedOnly(keyBinds({ back: ['KeyX'] }), DEFAULT_KEYS)).toEqual({ back: ['KeyX'] });
  });
});

describe('rebind', () => {
  it('sets a slot, or adds a second key', () => {
    expect(rebind(keyBinds(undefined), 'pause', 0, 'KeyQ').pause).toEqual(['KeyQ']);
    expect(rebind(keyBinds(undefined), 'pause', 1, 'KeyQ').pause).toEqual(['KeyP', 'KeyQ']);
  });

  it('takes a key from another action, which gets the old key back', () => {
    const b = rebind(keyBinds(undefined), 'pause', 0, 'KeyW');
    expect(b.pause).toEqual(['KeyW']);
    expect(b.up).toEqual(['KeyP', 'ArrowUp']);
  });

  it('drops the key from the other action when there is nothing to give back', () => {
    const b = rebind(keyBinds(undefined), 'pause', 1, 'KeyW');
    expect(b.pause).toEqual(['KeyP', 'KeyW']);
    expect(b.up).toEqual(['ArrowUp']);
  });

  it('swaps the two slots when the key is already the other one', () => {
    expect(rebind(keyBinds(undefined), 'up', 0, 'ArrowUp').up).toEqual(['ArrowUp', 'KeyW']);
  });

  it('never holds more than two', () => {
    const b = rebind(keyBinds(undefined), 'pause', 5, 'KeyQ');
    expect(b.pause).toEqual(['KeyP', 'KeyQ']);
    expect(rebind(b, 'pause', 5, 'KeyZ').pause).toHaveLength(2);
  });

  it('works on pad buttons', () => {
    const b = rebind(padBinds(undefined), 'kick', 0, 0);
    expect(b.kick).toEqual([0]);
    expect(b.ok).toEqual([2]);
  });
});

describe('remapKey', () => {
  it('passes the default keys and the unnamed ones as they are', () => {
    const b = keyBinds(undefined);
    for (const k of ['KeyW', 'ArrowLeft', 'Enter', 'Space', 'Escape', 'KeyP', 'Digit1', 'Tab']) expect(remapKey(b, k)).toBe(k);
  });

  it('sends a rebound key as its action code, and a moved default key as nothing', () => {
    const b = keyBinds({ pause: ['KeyQ'], up: ['KeyI', 'ArrowUp'] });
    expect(remapKey(b, 'KeyQ')).toBe('KeyP');
    expect(remapKey(b, 'KeyI')).toBe('ArrowUp');
    expect(remapKey(b, 'KeyP')).toBeNull();
    expect(remapKey(b, 'KeyW')).toBeNull();
  });

  it('sends a default key bound to another action as that action', () => {
    const b = rebind(keyBinds(undefined), 'pause', 0, 'KeyW');
    expect(remapKey(b, 'KeyW')).toBe('KeyP');
    expect(remapKey(b, 'KeyP')).toBe('ArrowUp');
  });
});

describe('keyMove', () => {
  it('sums the held directions into a unit vector', () => {
    const b = keyBinds(undefined);
    expect(keyMove(b, [])).toEqual({ x: 0, y: 0 });
    expect(keyMove(b, ['KeyD'])).toEqual({ x: 1, y: 0 });
    const d = keyMove(b, ['KeyW', 'ArrowRight']);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
    expect(keyMove(b, ['KeyA', 'KeyD'])).toEqual({ x: 0, y: 0 });
  });

  it('follows the bindings', () => {
    const b = keyBinds({ up: ['KeyI'] });
    expect(keyMove(b, ['KeyW'])).toEqual({ x: 0, y: 0 });
    expect(keyMove(b, ['KeyI'])).toEqual({ x: 0, y: -1 });
  });
});
