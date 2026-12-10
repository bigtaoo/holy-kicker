import { beforeAll, describe, expect, it } from 'vitest';
import { PAPER_CARDS } from '../cards/cardDress';
import { installHeadless } from '../../testkit/headless';
import { COLORS, contrast } from './colors';
import { TEMPLE } from './palette';
import { SLIP_INK, SLIP_SHADES, paperSlip } from './paperSlip';

beforeAll(installHeadless);

describe('paper slip', () => {
  it('keeps ink and muted ink readable (WCAG AA) on every shade of every tone', () => {
    for (const shades of Object.values(SLIP_SHADES)) {
      for (const paper of shades) {
        expect(contrast(TEMPLE.ink, paper)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(TEMPLE.inkMuted, paper)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('darkens an unlit slip below a plain one, and lights a lit one above it', () => {
    const foot = (tone: keyof typeof SLIP_SHADES) => SLIP_SHADES[tone][SLIP_SHADES[tone].length - 1];
    expect(contrast(TEMPLE.ink, foot('unlit'))).toBeLessThan(contrast(TEMPLE.ink, foot('plain')));
    expect(contrast(TEMPLE.ink, foot('lit'))).toBeGreaterThan(contrast(TEMPLE.ink, foot('plain')));
  });

  it('writes ink on the monk paper and keeps the corgi cream', () => {
    expect(SLIP_INK.text).toBe(PAPER_CARDS ? TEMPLE.ink : COLORS.text);
  });

  it('draws a slip of each tone the size asked, its shadow taking no taps', () => {
    for (const tone of ['plain', 'lit', 'unlit'] as const) {
      const s = paperSlip(900, 146, tone);
      if (!PAPER_CARDS) {
        expect(s.children).toHaveLength(0);
        continue;
      }
      expect(s.children[0].eventMode).toBe('none');
      expect(s.children[1].width).toBeCloseTo(906, 0);
      s.destroy({ children: true });
    }
    // drawn again after a destroy, the shared gradient is made anew
    expect(paperSlip(200, 180, 'lit').children.length).toBe(PAPER_CARDS ? 2 : 0);
  });
});
