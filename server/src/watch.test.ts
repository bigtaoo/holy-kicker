import { describe, expect, it } from 'vitest';
import type { AnomalyStats } from './perf';
import { FIVE_XX_FLOOR, MESSAGE_CHARS, newErrors, Watch, WATCH_MESSAGES, watchReport } from './watch';

// The server's own hour (watch.ts): answers by minute, thrown messages, and what the alert job raises.

const NOW = Date.UTC(2026, 11, 10, 12, 0, 30);
const errs = (...e: [string, string, number][]): AnomalyStats => ({ days: [], builds: [], memory: [],
  errors: e.map(([msg, src, n]) => ({ msg, src, n })) });

describe('Watch', () => {
  it('counts answers by minute and keeps only the last hour', () => {
    let now = NOW;
    const w = new Watch(() => now);
    w.answered(200);
    w.answered(503);
    now += 60_000;
    w.answered(500);
    expect(w.report().minutes).toEqual([{ at: NOW - 30_000, n: 2, fiveXx: 1 }, { at: NOW + 30_000, n: 1, fiveXx: 1 }]);
    now += 60 * 60_000;
    w.answered(204);
    expect(w.report().minutes).toEqual([{ at: NOW - 30_000 + 61 * 60_000, n: 1, fiveXx: 0 }]);
    expect(w.report().since).toBe(NOW);
  });

  it('alerts on the hour’s 5xx share only past the floor of answers', () => {
    const w = new Watch(() => NOW);
    for (let i = 0; i < FIVE_XX_FLOOR - 2; i++) w.answered(200);
    w.answered(502);
    expect(w.report().alerts).toEqual([]);
    w.answered(500);
    expect(w.report().alerts).toEqual([{ key: '5xx', text: '2 of 20 answers in the last hour were 5xx (10%)' }]);
    for (let i = 0; i < 40; i++) w.answered(200);
    expect(w.report().alerts).toEqual([]);
  });

  it('keeps the thrown messages, cut short, the oldest seen going first', () => {
    let now = NOW;
    const w = new Watch(() => now);
    w.failed(new TypeError('x is undefined'));
    w.failed(new TypeError('x is undefined'));
    w.failed('x'.repeat(500));
    expect(w.report().messages[0]).toEqual({ msg: 'TypeError: x is undefined', n: 2, last: NOW });
    expect(w.report().messages[1].msg).toHaveLength(MESSAGE_CHARS);
    for (let i = 0; i < WATCH_MESSAGES; i++) {
      now++;
      w.failed(new Error(`m${i}`));
    }
    const kept = w.report().messages.map((m) => m.msg);
    expect(kept).toHaveLength(WATCH_MESSAGES);
    expect(kept).not.toContain('TypeError: x is undefined');
  });
});

describe('newErrors', () => {
  it('raises a device error that today brings in far more often than the week before', () => {
    const today = errs(['boom', 'a.js', 9], ['old', 'b.js', 6], ['rare', '', 4], ['risen', 'c.js', 5]);
    const week = errs(['old', 'b.js', 70], ['risen', 'c.js', 8]);
    expect(newErrors(today, week)).toEqual([
      { key: 'error:boom@a.js', text: '9× today, 0× in the week before: boom (a.js)' },
      { key: 'error:risen@c.js', text: '5× today, 8× in the week before: risen (c.js)' },
    ]);
    expect(newErrors(undefined, week)).toEqual([]);
  });
});

describe('watchReport', () => {
  it('reads today and the seven days up to yesterday, and turns an unread store into an alert', async () => {
    const asked: unknown[][] = [];
    const store = {
      stats: (days: number, now: number, host: null, to?: string) => {
        asked.push([days, now, host, to]);
        return Promise.resolve({ anomalies: days === 1 ? errs(['boom', '', 5]) : errs() });
      },
    };
    const w = new Watch(() => NOW);
    expect((await watchReport(w, store, NOW)).alerts.map((a) => a.key)).toEqual(['error:boom@']);
    expect(asked).toEqual([[1, NOW, null, undefined], [7, NOW, null, '2026-12-09']]);
    const down = { stats: () => Promise.reject(new Error('no primary')) };
    expect((await watchReport(w, down, NOW)).alerts).toEqual([{ key: 'stats', text: 'device errors could not be read: no primary' }]);
  });
});
