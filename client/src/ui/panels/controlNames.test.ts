import { describe, expect, it } from 'vitest';
import { buttonName, isPlayStation, keyName } from './controlNames';

describe('control names', () => {
  it('names keys as printed on them', () => {
    expect(keyName('KeyW')).toBe('W');
    expect(keyName('Digit2')).toBe('2');
    expect(keyName('ArrowLeft')).toBe('←');
    expect(keyName('Numpad4')).toBe('Num 4');
    expect(keyName('Space')).toBe('Space');
    expect(keyName('Escape')).toBe('Esc');
    expect(keyName('ShiftRight')).toBe('Shift');
    expect(keyName('Semicolon')).toBe(';');
    expect(keyName('F5')).toBe('F5');
  });

  it('names pad buttons by the face letters, or the shapes on a PlayStation pad', () => {
    expect(buttonName(0)).toBe('A');
    expect(buttonName(5)).toBe('RB');
    expect(buttonName(9)).toBe('Start');
    expect(buttonName(13)).toBe('↓');
    expect(buttonName(20)).toBe('#20');
    const ds = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
    expect(isPlayStation(ds)).toBe(true);
    expect(isPlayStation('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)')).toBe(false);
    expect(buttonName(0, ds)).toBe('✕');
    expect(buttonName(3, ds)).toBe('△');
    expect(buttonName(10, ds)).toBe('L3');
  });
});
