import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryStore } from '../meta/saveStore';
import { browserStubs, fakeBrowser, type FakeBrowser } from '../testkit/fakeBrowser';
import { gateAction } from '@hk/protocol';
import { GATE_KEY, GATE_RECHECK_MS, Gate, GateRecheck, gateUrl, showGate, type GateBuild } from './gate';

const BUILD: GateBuild = { base: 'https://api.test', host: 'web', game: 'monk', build: '0.0.1+abc1234', engine: 58 };

/** A backend that answers `reply` (an object, a status, or a thrown error) and records the URLs asked. */
function backend(reply: unknown) {
  const urls: string[] = [];
  const fetcher = vi.fn(async (url: string) => {
    urls.push(url);
    if (reply instanceof Error) throw reply;
    if (typeof reply === 'number') return { ok: false, json: async () => ({}) };
    return { ok: true, json: async () => reply };
  });
  return { urls, fetcher };
}

describe('gate', () => {
  let b: FakeBrowser;
  beforeEach(() => {
    b = fakeBrowser();
    for (const [k, v] of Object.entries(browserStubs(b))) vi.stubGlobal(k, v);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks with the host, game, build and engine', async () => {
    const { urls, fetcher } = backend({ action: 'play' });
    expect(await new Gate(BUILD, new MemoryStore(), fetcher).check()).toBe('play');
    expect(urls).toEqual([gateUrl(BUILD)]);
    expect(urls[0]).toBe('https://api.test/v1/gate?h=web&g=monk&b=0.0.1%2Babc1234&e=58');
  });

  it("asks with the page's own fetch, which refuses to be called as another object's method", async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async function(this: unknown, url: string) {
      if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
      urls.push(url);
      return { ok: true, json: async () => ({ action: 'stop' }) };
    });
    expect(await new Gate(BUILD, new MemoryStore()).check()).toBe('stop');
    expect(urls).toEqual([gateUrl(BUILD)]);
  });

  it('reads only the known actions', () => {
    expect(gateAction({ action: 'stop' })).toBe('stop');
    expect(gateAction({ action: 'reload' })).toBe('reload');
    expect(gateAction({ action: 'explode' })).toBeNull();
    expect(gateAction(null)).toBeNull();
  });

  it('plays when the backend is down, slow, failing or says nonsense', async () => {
    for (const reply of [new Error('offline'), 500, { action: 'explode' }]) {
      expect(await new Gate(BUILD, new MemoryStore(), backend(reply).fetcher).check()).toBe('play');
    }
    expect(await new Gate({ ...BUILD, base: null }, new MemoryStore(), backend({ action: 'stop' }).fetcher).check()).toBe('play');
    // a backend that never answers is cut off at the timeout
    vi.useFakeTimers();
    const slow = new Gate(BUILD, new MemoryStore(),
      (_url, init) => new Promise((_ok, fail) => init.signal.addEventListener('abort', () => fail(new Error('aborted')))), 50).check();
    await vi.advanceTimersByTimeAsync(60);
    expect(await slow).toBe('play');
    // and one that ignores the abort as well
    const deaf = new Gate(BUILD, new MemoryStore(), () => new Promise(() => undefined), 50).check();
    await vi.advanceTimersByTimeAsync(60);
    expect(await deaf).toBe('play');
    vi.useRealTimers();
  });

  it('remembers a stop for this build until the server says otherwise', async () => {
    const kv = new MemoryStore();
    expect(await new Gate(BUILD, kv, backend({ action: 'stop' }).fetcher).check()).toBe('stop');
    // offline, the stop holds
    expect(await new Gate(BUILD, kv, backend(new Error('offline')).fetcher).check()).toBe('stop');
    expect(await new Gate({ ...BUILD, base: null }, kv).check()).toBe('stop');
    // another build is not stopped by it
    expect(await new Gate({ ...BUILD, build: '0.0.1+def5678' }, kv, backend(new Error('offline')).fetcher).check()).toBe('play');
    // the server lifts it
    expect(await new Gate(BUILD, kv, backend({ action: 'play' }).fetcher).check()).toBe('play');
    expect(await new Gate(BUILD, kv, backend(new Error('offline')).fetcher).check()).toBe('play');
  });

  it('hears the open field beside any action, and remembers it for this build until an answer comes without it', async () => {
    const kv = new MemoryStore();
    const asked = async (reply: unknown, build = BUILD) => {
      const gate = new Gate(build, kv, backend(reply).fetcher);
      expect(gate.field).toBe(false);
      return [await gate.check(), gate.field];
    };
    const offline = new Error('offline');
    expect(await asked(offline)).toEqual(['play', false]);
    expect(await asked({ action: 'play', field: true })).toEqual(['play', true]);
    // offline, failing or nonsense: what was said last holds, for this build alone
    for (const reply of [offline, 500, { action: 'explode' }]) expect(await asked(reply)).toEqual(['play', true]);
    expect(await asked(offline, { ...BUILD, build: '0.0.1+def5678' })).toEqual(['play', false]);
    // a stop and the open field are kept and lifted apart
    expect(await asked({ action: 'stop', field: true })).toEqual(['stop', true]);
    expect(await asked(offline)).toEqual(['stop', true]);
    expect(await asked({ action: 'play', field: true })).toEqual(['play', true]);
    expect(await asked({ action: 'stop' })).toEqual(['stop', false]);
    expect(await asked(offline)).toEqual(['stop', false]);
    expect(await asked({ action: 'reload', field: true })).toEqual(['reload', true]);
    expect(await asked({ action: 'play' })).toEqual(['play', false]);
    expect(await asked(offline)).toEqual(['play', false]);
  });

  it('sends no other host to the open field, and lets the dev switch pretend it', async () => {
    const { urls, fetcher } = backend({ action: 'play', field: true });
    const ios = new Gate({ ...BUILD, host: 'ios' }, new MemoryStore(), fetcher);
    expect([await ios.check(), ios.field]).toEqual(['play', false]);
    expect(urls).toEqual([]);
    const dev = new Gate({ ...BUILD, base: null }, new MemoryStore());
    expect([await dev.check('field'), dev.field]).toEqual(['play', true]);
    // and holds it through the lobby's next ask
    expect([await dev.check(), dev.field]).toEqual(['play', true]);
  });

  it('answers for this launch even when the device cannot keep it', async () => {
    const broken = { getItem: () => null, setItem: () => {
      throw new Error('full');
    }, removeItem: () => undefined };
    const { fetcher } = backend({ action: 'play', field: true });
    const gate = new Gate(BUILD, broken, fetcher);
    expect([await gate.check(), gate.field]).toEqual(['play', true]);
    fetcher.mockRejectedValue(new Error('offline'));
    expect([await gate.check(), gate.field]).toEqual(['play', true]);
  });

  it('reloads on the web only, and never into the same build twice', async () => {
    const kv = new MemoryStore();
    const gate = new Gate(BUILD, kv, backend({ action: 'reload' }).fetcher);
    expect(await gate.check()).toBe('reload');
    gate.leaving();
    expect(JSON.parse(kv.getItem(GATE_KEY) ?? '{}')).toEqual({ reloaded: BUILD.build });
    // the reload brought the same build back: it is broken for this player, not a loop
    expect(await new Gate(BUILD, kv, backend({ action: 'reload' }).fetcher).check()).toBe('stop');
    // the new build is asked afresh
    expect(await new Gate({ ...BUILD, build: '0.0.1+def5678' }, kv, backend({ action: 'play' }).fetcher).check()).toBe('play');
    // a portal serves the build it was given: a reload cannot help there
    expect(await new Gate({ ...BUILD, host: 'playgama' }, new MemoryStore(), backend({ action: 'reload' }).fetcher).check()).toBe('play');
  });

  it('leaves the other hosts alone and lets the dev switch pretend', async () => {
    const { urls, fetcher } = backend({ action: 'stop' });
    for (const host of ['ios', 'gamedistribution', 'crazygames', 'wechat'] as const) {
      expect(await new Gate({ ...BUILD, host }, new MemoryStore(), fetcher).check()).toBe('play');
    }
    expect(urls).toEqual([]);
    expect(await new Gate(BUILD, new MemoryStore(), fetcher).check('reload')).toBe('reload');
    expect(await new Gate(BUILD, new MemoryStore(), fetcher).check('stop')).toBe('stop');
  });

  it('survives a store that throws', async () => {
    const broken = { getItem: () => {
      throw new Error('denied');
    }, setItem: () => {
      throw new Error('denied');
    } };
    expect(await new Gate(BUILD, broken, backend({ action: 'stop' }).fetcher).check()).toBe('stop');
    expect(await new Gate(BUILD, broken, backend(new Error('offline')).fetcher).check()).toBe('play');
  });

  it('shows the stop without a button and the reload with one', () => {
    const pages = () => b.document.body.children.filter((e) => e.id === 'gate');
    showGate('stop', () => undefined);
    expect(pages()).toHaveLength(1);
    expect(pages()[0].find((e) => e.tagName === 'button')).toBeUndefined();
    expect(pages()[0].find((e) => e.tagName === 'p')?.textContent).toContain('problem');
    const reload = vi.fn();
    showGate('reload', reload);
    // one page at a time
    expect(pages()).toHaveLength(1);
    pages()[0].find((e) => e.tagName === 'button')?.click();
    expect(reload).toHaveBeenCalledOnce();
  });
});

describe('GateRecheck', () => {
  /** A recheck on a gate that answers `answers` in turn, its clock and the run in the test's hands. */
  function rig(...answers: ('play' | 'reload' | 'stop')[]) {
    const at = { now: 1_000, run: false };
    const check = vi.fn(async () => answers.shift() ?? 'play');
    const shown: string[] = [];
    const heard = vi.fn();
    const r = new GateRecheck({ check }, () => at.now, (a) => shown.push(a), () => at.run, heard);
    return { at, check, shown, heard, r };
  }
  const settle = () => new Promise((done) => setTimeout(done, 0));

  it('asks again on the way into the lobby at most every ten minutes, the boot counting as the first ask', async () => {
    const { at, check, shown, r } = rig('play', 'stop');
    r.lobby();
    at.now += GATE_RECHECK_MS - 1;
    r.lobby();
    expect(check).not.toHaveBeenCalled();
    at.now += 1;
    r.lobby();
    r.lobby();
    await settle();
    expect(check).toHaveBeenCalledTimes(1);
    expect(shown).toEqual([]);
    at.now += GATE_RECHECK_MS;
    r.lobby();
    await settle();
    expect(shown).toEqual(['stop']);
    // the page is up for good: no more asking
    at.now += GATE_RECHECK_MS;
    r.lobby();
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('never puts the page over a run: an answer that lands in one waits for the next lobby, which asks at once', async () => {
    const { at, check, shown, heard, r } = rig('reload', 'reload');
    at.now += GATE_RECHECK_MS;
    r.lobby();
    at.run = true;
    await settle();
    expect(shown).toEqual([]);
    // nor does the path change under it
    expect(heard).not.toHaveBeenCalled();
    at.run = false;
    r.lobby();
    await settle();
    expect(check).toHaveBeenCalledTimes(2);
    expect(shown).toEqual(['reload']);
    expect(heard).toHaveBeenCalledOnce();
  });

  it('tells of every answer that comes in the lobby, a plain play too', async () => {
    const { at, heard, r } = rig('play');
    at.now += GATE_RECHECK_MS;
    r.lobby();
    await settle();
    expect(heard).toHaveBeenCalledOnce();
  });

  it('asks again later when the gate throws', async () => {
    const { at, check, r } = rig();
    check.mockRejectedValueOnce(new Error('store'));
    at.now += GATE_RECHECK_MS;
    r.lobby();
    await settle();
    at.now += GATE_RECHECK_MS;
    r.lobby();
    expect(check).toHaveBeenCalledTimes(2);
  });
});
