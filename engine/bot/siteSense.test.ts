import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, VARIETY, type Site } from '../config';
import type { Card } from '../content';
import { Engine } from '../Engine';
import { toFp } from '../math/fixed';
import { siteChoice, siteGoal, siteScore } from './siteSense';

// How the balance bot meets run variety's sites (docs/run-variety.md): where it walks, what it buys.

function run() {
  const s = new Engine({ ...DEFAULT_RUN, seed: 5, waves: 50, chapter: 3, variety: true }).state;
  s.mobs.length = 0;
  return s;
}

function site(kind: Site['kind'], x: number, y: number): Site {
  return { kind, x, y, t: 0, life: VARIETY.site.life, goods: [] };
}

const walk: Card = { kind: 'wayside', id: 'walk' };

describe('site sense', () => {
  it('walks to a site near, stands once inside, ignores one far or none', () => {
    const s = run();
    const p = s.players[0];
    expect(siteGoal(s, p)).toBeNull();
    s.variety!.site = site('merchant', p.x + toFp(500), p.y);
    expect(siteGoal(s, p)).toEqual([toFp(500), 0]);
    s.variety!.site = site('blood', p.x + toFp(20), p.y);
    expect(siteGoal(s, p)).toEqual([0, 0]);
    s.variety!.site = site('bell', p.x + toFp(2000), p.y);
    expect(siteGoal(s, p)).toBeNull();
  });

  it('leaves the bell alone while a boss stands', () => {
    const s = run();
    const p = s.players[0];
    s.variety!.site = site('bell', p.x + toFp(20), p.y);
    expect(siteGoal(s, p)).toEqual([0, 0]);
    s.wave = s.config.waves;
    s.rush.push('abbot');
    expect(siteGoal(s, p)).toBeNull();
  });

  it('buys tea when hurt, gives blood only when well, fears curses', () => {
    const p = run().players[0];
    p.hp = p.maxHp;
    expect(siteScore(p, { kind: 'wayside', id: 'tea' })).toBeLessThan(0);
    expect(siteScore(p, { kind: 'wayside', id: 'blood' })).toBeGreaterThan(siteScore(p, { kind: 'wayside', id: 'wine' }));
    expect(siteScore(p, { kind: 'wayside', id: 'wine' })).toBeGreaterThan(siteScore(p, { kind: 'wayside', id: 'reroll' }));
    expect(siteScore(p, { kind: 'curse', id: 'iron' })).toBeLessThan(0);
    expect(siteScore(p, walk)).toBe(0);
    p.hp = Math.trunc(p.maxHp / 3);
    expect(siteScore(p, { kind: 'wayside', id: 'tea' })).toBeGreaterThan(siteScore(p, { kind: 'wayside', id: 'wine' }));
    expect(siteScore(p, { kind: 'wayside', id: 'blood' })).toBeLessThan(0);
  });

  it('a skilled bot dares the least feared curse while healthy and young; a casual one walks on', () => {
    const s = run();
    const p = s.players[0];
    p.hp = p.maxHp;
    s.wave = VARIETY.steleWaves[0];
    p.offer = [{ kind: 'curse', id: 'iron' }, { kind: 'curse', id: 'restless' }, walk];
    expect(siteChoice(s, p, true)).toBe(1);
    expect(siteChoice(s, p, false)).toBe(2);
    p.hp = Math.trunc(p.maxHp / 2);
    expect(siteChoice(s, p, true)).toBe(2);
    p.hp = p.maxHp;
    p.offer = [{ kind: 'curse', id: 'iron' }, { kind: 'curse', id: 'fangs' }, walk];
    expect(siteChoice(s, p, true)).toBe(2);
  });

  it('takes the merchant ware it wants most', () => {
    const s = run();
    const p = s.players[0];
    p.hp = Math.trunc(p.maxHp / 3);
    p.offer = [{ kind: 'wayside', id: 'reroll' }, { kind: 'wayside', id: 'tea' }, walk];
    expect(siteChoice(s, p, true)).toBe(1);
    p.hp = p.maxHp;
    expect(siteChoice(s, p, false)).toBe(0);
  });
});
