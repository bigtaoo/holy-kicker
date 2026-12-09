import { describe, expect, it } from 'vitest';
import type { Fight } from './balance';
import { duelReport, type DuelPlay } from './duel';

// The boss duel's report: per seed, then each style's medians and the night bosses' pass marks.

const fight = (seconds: number | null, hurt: number): Fight => ({ kind: 'bell', wave: 35, seconds, hurt, blows: hurt >> 1 });

describe('duelReport', () => {
  it('passes a casual fight of 30-70 s that hurts twice what a skilled one does', () => {
    const play: DuelPlay = (seed, style) => ({ outcome: 'timeout', wave: 35,
      fights: [fight(style === 'casual' ? 40 + seed : 35, style === 'casual' ? 80 : 30)] });
    const out = duelReport(3, ['casual', 'skilled'], 6, 35, {}, undefined, play);
    expect(out[0]).toBe('== casual duel: chapter 6, the boss of wave 35 ==');
    expect(out).toContain('-- casual median 42s: pass (30-70s)');
    expect(out).toContain('-- no style over 180s: pass');
    expect(out).toContain('-- casual hurt 80 vs skilled 30: pass (at least 2x)');
  });

  it('fails a long fight, an unfelled boss and too little gap, and counts seeds that never got there', () => {
    const play: DuelPlay = (seed) =>
      seed === 1 ? { outcome: 'lost', wave: 30, fights: [] } : { outcome: 'lost', wave: 35, fights: [fight(seed === 2 ? 200 : null, 50)] };
    const out = duelReport(3, ['casual', 'skilled'], 6, 35, {}, undefined, play);
    expect(out).toContain('seed  1  never reached: lost on wave 30');
    expect(out.some((l) => l.includes('lost in the fight'))).toBe(true);
    expect(out.some((l) => l.includes('felled 1/2, 1 never reached it'))).toBe(true);
    expect(out).toContain('-- casual median 200s: FAIL (30-70s)');
    expect(out).toContain('-- no style over 180s: FAIL (casual skilled)');
    expect(out).toContain('-- casual hurt 50 vs skilled 50: FAIL (at least 2x)');
  });

  it('gives a median of 0 when nothing was fought', () => {
    const out = duelReport(1, ['kite'], 6, 35, {}, undefined, () => ({ outcome: 'lost', wave: 3, fights: [] }));
    expect(out).toContain('-- boss fight seconds: median 0, max 0; boss fight damage: median 0 (blows 0); felled 0/0, 1 never reached it');
    expect(out[out.length - 1]).toBe('-- no style over 180s: pass');
  });
});
