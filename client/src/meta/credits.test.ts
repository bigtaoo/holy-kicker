import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { creditFor, creditLines, creditPages } from './credits';

const picks = (file: string): string[] => {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string') {
      if (v.startsWith('source/')) out.push(v);
    } else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(JSON.parse(readFileSync(new URL(`../../../art/audio/${file}`, import.meta.url), 'utf8')));
  return out;
};

describe('credits', () => {
  it('credit every sound and tune each theme ships', () => {
    for (const [theme, file] of [['monk', 'picks.json'], ['corgi', 'corgi/picks.json']] as const) {
      const paths = picks(file);
      expect(paths.length).toBeGreaterThan(20);
      expect(paths.filter((p) => !creditFor(p, theme))).toEqual([]);
    }
  });

  it('keep each theme to its own sounds', () => {
    const who = (theme: 'monk' | 'corgi') => creditLines(theme).flatMap((l) => (l.credit ? [l.credit.what] : []));
    expect(who('monk')).toContain('Chinese Game Music');
    expect(who('monk')).not.toContain('Dog sounds');
    expect(who('corgi')).toContain('Dog sounds');
    expect(who('corgi')).not.toContain('Chinese Game Music');
  });

  it('page the lines with a heading on top of every page and never one at the bottom', () => {
    const lines = creditLines('monk');
    for (const per of [5, 7, 9]) {
      const pages = creditPages(lines, per);
      expect(pages.flat().filter((l) => l.credit).length).toBe(lines.filter((l) => l.credit).length);
      for (const page of pages) {
        expect(page.length).toBeLessThanOrEqual(per);
        expect(page[0].credit).toBeNull();
        expect(page[page.length - 1].credit).not.toBeNull();
      }
    }
  });
});
