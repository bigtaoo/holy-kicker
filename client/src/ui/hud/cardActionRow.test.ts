import { describe, expect, it } from 'vitest';
import { rowWidths } from './cardActionRow';

describe('card action row widths', () => {
  it('keeps every button the same width while each label fits', () => {
    expect(rowWidths([200, 250, 300], 1200)).toEqual([400, 400, 400]);
    expect(rowWidths([200, 250, 300], 952)).toEqual([317, 317, 317]);
  });

  it('gives a long label the width it needs and shares out the rest', () => {
    const w = rowWidths([240, 180, 380], 952);
    expect(w[2]).toBeGreaterThanOrEqual(380);
    expect(w.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(952);
    expect(w[0]).toBeGreaterThan(240);
  });

  it('shrinks every button in step when even the needs overrun the room', () => {
    const w = rowWidths([400, 400, 400], 600);
    expect(w).toEqual([200, 200, 200]);
  });
});
