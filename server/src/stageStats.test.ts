import { describe, expect, it } from 'vitest';
import { diagnose } from './diagnose';
import { perfOf, type PerfSnap } from './perf';
import { cleared, foldProgress } from './players';
import type { ClientEvent, PropValue } from './protocol';
import { stagesOf, tallyStage, type StageTally } from './stageStats';

// The operator's rows by stage: runs, lengths, yards and doors, the frames, and what a stage run is not.

const snap = (device: string, p: Record<string, PropValue>): PerfSnap => ({ day: '2026-12-26', host: 'web', build: '1', device,
  os: 'Android', gpu: 'other', mem: 4, cores: 8,
  p: { why: 'end', secs: 60, fps: 60, p5: 50, long: 0, lvMin: 'high', mobs: 100, nth: 1, ...p } });
const times = (n: number, s: PerfSnap) => Array.from({ length: n }, () => s);

describe('stage rows', () => {
  it('count runs, lengths, yards and doors by stage, normal before hard', () => {
    const t: StageTally = new Map();
    const end = { chapter: 3, hard: false, stage: 2, won: true, gaveUp: false, tenths: 2400, yards: 4 };
    tallyStage(t, 'run_end', { ...end, hard: true });
    tallyStage(t, 'run_end', { ...end, chapter: 10 });
    tallyStage(t, 'run_end', { ...end, hard: true, trial: true });
    tallyStage(t, 'run_end', end, 2);
    tallyStage(t, 'run_end', { ...end, tenths: 3000 });
    tallyStage(t, 'run_end', { ...end, won: false, gaveUp: true, tenths: 900, yards: 1 });
    const door = { chapter: 3, hard: false, stage: 2, yard: 1, signs: 'sutra,coin', took: 'coin' };
    tallyStage(t, 'door', door, 3);
    // the same pair the other way round is one row
    tallyStage(t, 'door', { ...door, signs: 'coin,sutra' });
    tallyStage(t, 'door', { ...door, took: 'sutra' });
    // none of these is a stage's
    tallyStage(t, 'run_end', { chapter: 3, won: true });
    tallyStage(t, 'run_start', end);
    tallyStage(t, 'door', { ...door, stage: 9 });
    tallyStage(t, 'run_end', undefined);
    const rows = stagesOf(t);
    expect(rows.map((r) => r.stage)).toEqual(['3-2', '10-2', 'H3-2', 'H3-2 trial']);
    expect(rows[0]).toEqual({ stage: '3-2', runs: 4, won: 3, gaveUp: 1, wonSecs: 240, lostSecs: 90, yards: [0, 1, 0, 0, 3],
      doors: [{ signs: 'coin,sutra', took: 'coin', n: 4 }, { signs: 'coin,sutra', took: 'sutra', n: 1 }] });
    expect(rows[1]).toMatchObject({ runs: 1, lostSecs: 0, doors: [] });
  });

  it('give the frames by stage, and name a stage heavy where the device is not', () => {
    const calm = times(5, snap('mobile', { chapter: 3 }));
    const heavy = times(5, snap('mobile', { chapter: 3, stage: 2, p5: 20 }));
    expect(perfOf([...calm, ...heavy, snap('mobile', { chapter: 3, stage: 1, hard: true })]).byStage.map((r) => [r.label, r.snaps, r.p5]))
      .toEqual([['3-2', 5, 20], ['H3-1', 1, 50]]);
    const slow = (xs: PerfSnap[]) => diagnose(xs, []).filter((f) => f.rule === 'slow_stage').map((f) => [f.where, f.n]);
    expect(slow([...calm, ...heavy])).toEqual([['stage 3-2 on mobile', 5]]);
    // too few runs to say, and a device that is slow everywhere
    expect(slow([...calm, ...heavy.slice(1)])).toEqual([]);
    expect(slow([...times(5, snap('mobile', { p5: 15 })), ...heavy])).toEqual([]);
  });

  it('clear a chapter with its last stage only, and leave the open field its own tries', () => {
    const won = { chapter: 3, hard: false, won: true, waves: 17 };
    expect([1, 4, 5].map((stage) => cleared({ ...won, stage }))).toEqual([false, false, true]);
    expect(cleared({ ...won, stage: 5, won: false })).toBe(false);
    expect(cleared({ ...won, stage: 5, trial: true })).toBe(false);
    // the short first run is no clear, a chapter from before `waves` was sent is
    expect(cleared(won)).toBe(false);
    expect(cleared({ ...won, waves: undefined })).toBe(true);
    const ends: ClientEvent[] = [{ e: 'run_end', t: 0, p: { ...won, stage: 5 } }, { e: 'run_end', t: 0, p: { chapter: 3, won: false } }];
    expect(foldProgress(undefined, ends, 1)).toEqual({ c3: { tries: 1, day: -1 } });
  });
});
