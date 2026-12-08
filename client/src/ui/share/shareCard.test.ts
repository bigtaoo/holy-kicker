import { describe, expect, it } from 'vitest';
import type { BuildReview, ReviewRow } from '../hud/buildReview';
import { CARD_H, CARD_W, cardDay, cardFile, dayLabel, shareCardLayout, shareWays, siteOf, topSpells, type ShareCard } from './shareCard';

const row = (kind: ReviewRow['kind'], id: ReviewRow['id'], dealt: number, share: number, evolved = false): ReviewRow =>
  ({ kind, id, level: 1, evolved, dealt, share, kills: 0 });

const card = (over: Partial<ShareCard> = {}): ShareCard => ({
  kind: 'chapter',
  chapter: 3,
  hard: false,
  won: true,
  wave: 40,
  tenths: 9123,
  kills: 4321,
  monk: 'novice',
  stars: 2,
  spells: [
    { id: 'staff', evolved: true, share: 50 },
    { id: 'bomb', evolved: false, share: 30 },
    { id: 'talisman', evolved: false, share: 10 },
  ],
  day: 20261207,
  site: 'h.gamestao.com',
  ...over,
});

describe('topSpells', () => {
  it('keeps the relic and spells that dealt damage, most first, n at most', () => {
    const review: BuildReview = {
      rows: [
        row('spell', 'bomb' as ReviewRow['id'], 500, 50, true),
        row('monk', 'fat' as ReviewRow['id'], 300, 30),
        row('relic', 'staff' as ReviewRow['id'], 100, 10),
        row('kick', null, 60, 6),
        row('spell', 'aura' as ReviewRow['id'], 40, 4),
        row('spell', 'lotus' as ReviewRow['id'], 0, 0),
      ],
      passives: [],
      total: 1000,
      kills: 9,
    };
    expect(topSpells(review)).toEqual([
      { id: 'bomb', evolved: true, share: 50 },
      { id: 'staff', evolved: false, share: 10 },
      { id: 'aura', evolved: false, share: 4 },
    ]);
    expect(topSpells(review, 1)).toHaveLength(1);
    expect(topSpells(null)).toEqual([]);
  });
});

describe('days, files and sites', () => {
  it('names the day on the local clock', () => {
    expect(cardDay(new Date(2026, 11, 7, 23, 59))).toBe(20261207);
    expect(cardDay(new Date(2027, 0, 1))).toBe(20270101);
    expect(dayLabel(20261207)).toBe('2026-12-07');
    expect(cardFile('holy-kicker', 20261207)).toBe('holy-kicker-20261207.png');
  });

  it('prints a link as its bare host and path', () => {
    expect(siteOf('https://h.gamestao.com/?from=card')).toBe('h.gamestao.com');
    expect(siteOf('https://h.gamestao.com/new/index.html?w=abc')).toBe('h.gamestao.com/new');
    expect(siteOf('http://localhost:5173/#x')).toBe('localhost:5173');
    expect(siteOf(null)).toBeNull();
    expect(siteOf('not a link')).toBeNull();
  });
});

describe('shareWays', () => {
  const all = { system: true, download: true, link: true };
  it('offers one picture way, the sheet on touch and the download on a desktop, then the link', () => {
    expect(shareWays(all, true)).toEqual(['system', 'link']);
    expect(shareWays(all, false)).toEqual(['download', 'link']);
    expect(shareWays({ system: false, download: true, link: false }, true)).toEqual(['download']);
    expect(shareWays({ system: true, download: false, link: false }, false)).toEqual(['system']);
    expect(shareWays({ system: false, download: false, link: true }, true)).toEqual(['link']);
    expect(shareWays({ system: false, download: false, link: false }, false)).toEqual([]);
  });
});

describe('shareCardLayout', () => {
  const inside = (x: number, y: number) => x >= 0 && x <= CARD_W && y >= 0 && y <= CARD_H;

  it('keeps every part on the picture and the spells centred', () => {
    for (const n of [0, 1, 2, 3]) {
      const c = card({ spells: card().spells.slice(0, n) });
      const l = shareCardLayout(c);
      expect(l.frame.x + l.frame.w).toBeLessThanOrEqual(CARD_W);
      expect(l.frame.y + l.frame.h).toBeLessThanOrEqual(CARD_H);
      for (const p of [l.title, l.place, l.verdict, l.wave, l.caption, l.date]) expect(inside(p.x, p.y)).toBe(true);
      for (const t of l.tiles) expect(t.x >= l.frame.x && t.x + t.w <= l.frame.x + l.frame.w).toBe(true);
      expect(l.spells).toHaveLength(n);
      expect(l.spellsHead === null).toBe(n === 0);
      if (n > 0) {
        const left = l.spells[0].x - l.spells[0].size / 2;
        const right = l.spells[n - 1].x + l.spells[n - 1].size / 2;
        expect(left + right).toBeCloseTo(CARD_W);
        expect(l.spells[0].labelY).toBeGreaterThan(l.spells[0].y);
        expect(l.spells[0].labelY).toBeLessThan(l.date.y);
      }
    }
  });

  it('puts the portrait left of the wave column and the tiles below both', () => {
    const l = shareCardLayout(card());
    expect(l.portrait.x + l.portrait.d / 2).toBeLessThan(l.wave.x);
    expect(l.tiles[0].y).toBeGreaterThan(l.portrait.y + l.portrait.d / 2);
    expect(l.stars).not.toBeNull();
    expect(shareCardLayout(card({ stars: 0 })).stars).toBeNull();
  });

  it('centres the date when the card names no site', () => {
    const l = shareCardLayout(card({ site: null }));
    expect(l.site).toBeNull();
    expect(l.date.anchor).toBe(0.5);
    expect(l.date.x).toBe(CARD_W / 2);
    const s = shareCardLayout(card());
    expect(s.date.anchor).toBe(0);
    expect(s.site?.x).toBeGreaterThan(s.date.x);
  });
});
