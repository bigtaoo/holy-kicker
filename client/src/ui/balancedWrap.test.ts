import { describe, expect, it } from 'vitest';
import { balancedWidth, SCRAP } from './balancedWrap';

/** Greedy wrapping by a fixed advance of 10 a character: words at spaces, a text without spaces character by character. */
function wrapper(text: string): (w: number) => string[] {
  const spaced = text.includes(' ');
  const parts = spaced ? text.split(' ') : [...text];
  const sep = spaced ? ' ' : '';
  return (w: number) => {
    const lines: string[] = [];
    let line = '';
    for (const p of parts) {
      const next = line ? line + sep + p : p;
      if (line && next.length * 10 > w) {
        lines.push(line);
        line = p;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
}
const widths = (text: string) => (w: number) => wrapper(text)(w).map((l) => l.length * 10);

describe('balanced wrap', () => {
  it('leaves a text alone that fits one line or ends on a long line', () => {
    expect(balancedWidth(400, widths('Rice bowl'))).toBe(400);
    expect(balancedWidth(200, widths('Heals a little every single wave'))).toBe(200);
  });

  it('pulls a word down onto a lone short last word without adding a line', () => {
    const text = 'Spins a ring of beads around you for 3s';
    const lone = wrapper(text)(380);
    expect(lone.at(-1)).toBe('3s');
    const w = balancedWidth(380, widths(text));
    const lines = wrapper(text)(w);
    expect(w).toBeLessThan(380);
    expect(lines).toHaveLength(lone.length);
    expect(lines.at(-1)!.length * 10).toBeGreaterThanOrEqual(SCRAP * 380);
    // just enough: a width a little wider would leave the scrap
    expect(wrapper(text)(w + 30).at(-1)!.length * 10).toBeLessThan(SCRAP * 380);
  });

  it('works character by character for a language without spaces', () => {
    const text = '每波开始时为你恢复少量生命值和护盾米';
    expect(wrapper(text)(170).at(-1)).toBe('米');
    const w = balancedWidth(170, widths(text));
    const lines = wrapper(text)(w);
    expect(lines).toHaveLength(2);
    expect(lines[1].length * 10).toBeGreaterThanOrEqual(SCRAP * 170);
  });

  it('keeps the line count when no narrower width can help, taking the longest last line it found', () => {
    // two words: narrowing past the first one would only add a line
    expect(balancedWidth(300, widths('Unbreakable ox'))).toBe(300);
    // a scrap that only an extra line would fix stays as it is
    const text = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa bb';
    expect(wrapper(text)(340)).toHaveLength(2);
    expect(balancedWidth(340, widths(text))).toBe(340);
  });
});
