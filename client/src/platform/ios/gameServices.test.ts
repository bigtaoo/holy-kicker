import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newSave, type SaveData } from '../../meta/save';
import { MemoryStore } from '../../meta/saveStore';
import type { HKNative } from './bridge';
import { GameCenterService, GC_ACHIEVEMENTS, GC_BOARDS, gameCenterReport, gameCenterService, REVIEW_DELAY_MS,
  REVIEW_GAP_DAYS } from './gameServices';

// Game Center's boards and achievements, and the rating prompt, as the page hands them to the shell.

function shell(v = 8) {
  const reports: { scores: Record<string, number>; achievements: Record<string, number> }[] = [];
  let asks = 0;
  const native: Partial<HKNative> = {
    v,
    gameCenterReport: (scores, achievements) => reports.push({ scores, achievements }),
    askReview: () => asks++,
  };
  return { native, reports, asks: () => asks };
}

function played(): SaveData {
  const s = newSave();
  return { ...s, kills: 12_345, cleared: 3, stars: s.stars.map((_, i) => (i < 3 ? 3 : 0)), arenaBest: { waves: 14, tenths: 3000 } };
}

describe('Game Center report', () => {
  it('reads the boards and achievements from the save', () => {
    const r = gameCenterReport(played());
    expect(r.scores).toEqual({ 'hk.stars': 9, 'hk.arena': 14, 'hk.kills': 12_345 });
    expect(r.achievements['hk.clear1']).toBe(100);
    expect(r.achievements['hk.clear5']).toBe(60);
    expect(r.achievements['hk.kills10k']).toBe(100);
    expect(r.achievements['hk.kills200k']).toBe(6);
    expect(Object.keys(r.achievements)).toEqual(GC_ACHIEVEMENTS.map((a) => a.id));
  });

  it('starts at zero on a new save', () => {
    const r = gameCenterReport(newSave());
    for (const id of Object.keys(GC_BOARDS)) expect(r.scores[id]).toBe(0);
    expect(r.achievements['hk.clear1']).toBe(0);
  });

  it('keeps ids unique and in the App Store Connect shape', () => {
    const ids = [...Object.keys(GC_BOARDS), ...GC_ACHIEVEMENTS.map((a) => a.id)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^hk\.[a-z0-9]+$/);
  });
});

describe('Game Center service', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is there only on a shell of bridge v8 or later', () => {
    const store = new MemoryStore();
    expect(gameCenterService(null, store, () => true)).toBeNull();
    expect(gameCenterService(shell(7).native, store, () => true)).toBeNull();
    expect(gameCenterService({ v: 8 }, store, () => true)).toBeNull();
    expect(gameCenterService(shell().native, store, () => true)).not.toBeNull();
  });

  it('sends only what moved, and nothing while signed out', () => {
    const s = shell();
    let signedIn = false;
    const service = gameCenterService(s.native, new MemoryStore(), () => signedIn)!;
    const save = played();
    service.saved(save);
    expect(s.reports).toEqual([]);
    signedIn = true;
    service.accountChanged();
    expect(s.reports).toHaveLength(1);
    expect(s.reports[0].scores['hk.kills']).toBe(12_345);
    expect(s.reports[0].achievements['hk.clear1']).toBe(100);
    expect('hk.hard1' in s.reports[0].achievements).toBe(false);
    service.saved(save);
    expect(s.reports).toHaveLength(1);
    service.saved({ ...save, kills: 12_400 });
    expect(s.reports[1]).toEqual({ scores: { 'hk.kills': 12_400 }, achievements: {} });
  });

  it('asks for a rating after a delay, at most once per gap', () => {
    const s = shell();
    let now = 1_000_000;
    const store = new MemoryStore();
    const service = new GameCenterService(s.native, store, () => true, () => now);
    service.askReview();
    expect(s.asks()).toBe(0);
    vi.advanceTimersByTime(REVIEW_DELAY_MS);
    expect(s.asks()).toBe(1);
    now += 86_400_000;
    service.askReview();
    vi.advanceTimersByTime(REVIEW_DELAY_MS);
    expect(s.asks()).toBe(1);
    now += REVIEW_GAP_DAYS * 86_400_000;
    service.askReview();
    vi.advanceTimersByTime(REVIEW_DELAY_MS);
    expect(s.asks()).toBe(2);
  });
});
