import { afterEach, describe, expect, it, vi } from 'vitest';

// The browser globals a mini-game on iOS lacks, put in place before Pixi loads (wxGlobals.ts):
// without `navigator` the bundle threw while loading, without `performance` the boot did.

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

interface Listens {
  addEventListener(type: string, fn: () => void): void;
  removeEventListener(type: string, fn: () => void): void;
}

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
  vi.stubGlobal('document', undefined);
  vi.stubGlobal('URLSearchParams', undefined);
  vi.stubGlobal('wx', { getPerformance: () => ({ now: () => ms * perMs }) });
  await import('./wxGlobals');
  vi.restoreAllMocks();
  return game as unknown as Listens & {
    navigator: { userAgent: string };
    performance: { now(): number };
    document: Listens & { hidden: boolean };
    URLSearchParams: typeof URLSearchParams;
  };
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

  it('lets Pixi add and remove listeners on the global object and its document', async () => {
    const game = await install(1000);
    for (const target of [game, game.document]) {
      expect(() => target.addEventListener('resize', () => {})).not.toThrow();
      expect(() => target.removeEventListener('resize', () => {})).not.toThrow();
    }
    expect(game.document.hidden).toBe(false);
  });

  it('reads and writes queries as the boot and the backend do', async () => {
    const Params = (await install(1000)).URLSearchParams;
    const read = new Params('?api=http%3A%2F%2Fx&still&a=1+2');
    expect([read.get('api'), read.has('still'), read.get('still'), read.get('a'), read.get('none')])
      .toEqual(['http://x', true, '', '1 2', null]);
    const built = new Params({ h: 'wechat', s: 'a b' });
    built.set('ms', '12');
    built.set('h', 'web');
    expect(`${built}`).toBe('s=a%20b&ms=12&h=web');
    expect(new Params().toString()).toBe('');
  });

  it('leaves the globals of a host that has them alone', async () => {
    const game: Record<string, unknown> = { addEventListener() {} };
    vi.stubGlobal('GameGlobal', game);
    vi.stubGlobal('document', {});
    await import('./wxGlobals');
    expect(Object.keys(game)).toEqual(['addEventListener']);
  });
});
