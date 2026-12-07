import { describe, expect, it } from 'vitest';
import { balancedWidth, SCRAP, splitsWord } from './balancedWrap';

/**
 * Greedy wrapping by a fixed advance of 10 a character: words at spaces, a text without spaces
 * character by character; a word wider than the width breaks into characters, as Pixi's breakWords does.
 */
function wrapper(text: string): (w: number) => string[] {
  const spaced = text.includes(' ');
  const parts = spaced ? text.split(' ') : [...text];
  const sep = spaced ? ' ' : '';
  return (w: number) => {
    const room = Math.max(1, Math.floor(w / 10));
    const lines: string[] = [];
    let line = '';
    for (const p of parts) {
      const next = line ? line + sep + p : p;
      if (next.length <= room) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      let rest = p;
      for (; rest.length > room; rest = rest.slice(room)) lines.push(rest.slice(0, room));
      line = rest;
    }
    if (line) lines.push(line);
    return lines;
  };
}
/** What cardPanel hands balancedWidth: the line widths, or null when the width splits a word. */
const widths = (text: string) => (w: number) => {
  const lines = wrapper(text)(w);
  return splitsWord(text, lines) ? null : lines.map((l) => l.length * 10);
};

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

  it('never splits a word to fill the last line', () => {
    // narrower widths would give "Unbreakab" / "le ox": same line count, a longer last line, a broken word
    expect(wrapper('Unbreakable ox')(130)).toEqual(['Unbreakable', 'ox']);
    expect(wrapper('Unbreakable ox')(99)).toEqual(['Unbreakab', 'le ox']);
    expect(balancedWidth(130, widths('Unbreakable ox'))).toBe(130);
    expect(balancedWidth(150, widths('Lebensenergie +2'))).toBe(150);
  });

  it('tells a split word from a break at a space or between Chinese characters', () => {
    expect(splitsWord('Unbreakable ox', ['Unbreakab', 'le ox'])).toBe(true);
    expect(splitsWord('Unbreakable ox', ['Unbreakable ', 'ox'])).toBe(false);
    expect(splitsWord('a ring for 3s', ['a ring for 3', 's'])).toBe(true);
    expect(splitsWord('Lv.5 时有斋饭', ['Lv.5 时有', '斋饭'])).toBe(false);
    expect(splitsWord('每波恢复 Lv.5', ['每波恢复 Lv', '.5'])).toBe(false);
    // lines the text does not hold count as no split
    expect(splitsWord('one two', ['uno', 'dos'])).toBe(false);
  });

  it('keeps the line count when no narrower width can help, taking the longest last line it found', () => {
    // a scrap that only an extra line would fix stays as it is
    const text = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa bb';
    expect(wrapper(text)(340)).toHaveLength(2);
    expect(balancedWidth(340, widths(text))).toBe(340);
  });
});
