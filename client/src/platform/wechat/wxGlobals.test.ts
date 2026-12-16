import { afterEach, describe, expect, it, vi } from 'vitest';

// The browser globals a mini-game on iOS lacks, put in place before Pixi loads (wxGlobals.ts):
// without `navigator` the bundle threw while loading, without `performance` the boot did.

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** Loads the module afresh in a mini-game without navigator or performance, whose clock counts
 *  `perMs` ticks a millisecond; returns what it put on GameGlobal. */
async function install(perMs: number) {
  const game: Record<string, unknown> = {};
  let ms = 1000;
  // Date.now() moves 1 ms a read, so the 20 ms calibration loop ends after 20 reads
  vi.spyOn(Date, 'now').mockImplementation(() => ++ms);
  vi.stubGlobal('GameGlobal', game);
  vi.stubGlobal('navigator', undefined);
  vi.stubGlobal('performance', undefined);
  vi.stubGlobal('wx', { getPerformance: () => ({ now: () => ms * perMs }) });
  await import('./wxGlobals');
  vi.restoreAllMocks();
  return game as { navigator: { userAgent: string }; performance: { now(): number } };
}

describe('wxGlobals', () => {
  it('stands in a navigator that says it is no browser', async () => {
    const game = await install(1000);
    expect(game.navigator.userAgent).toBe('wechat-minigame');
  });

  it('turns a clock in microseconds (as WeChat documents it) into milliseconds', async () => {
    const game = await install(1000);
    expect(game.performance.now()).toBe(1021);
  });

  it('keeps a clock that already counts milliseconds as it is', async () => {
    const game = await install(1);
    expect(game.performance.now()).toBe(1021);
  });

  it('leaves the globals of a host that has them alone', async () => {
    const game: Record<string, unknown> = {};
    vi.stubGlobal('GameGlobal', game);
    await import('./wxGlobals');
    expect(game).toEqual({});
  });
});
