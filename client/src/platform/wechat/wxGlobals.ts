// Imported first by main.wechat.ts, before anything that loads Pixi. Pixi's module bodies read
// a few browser globals the moment they load, before DOMAdapter.set(WeChatAdapter) can run: since
// 8.23 the video upload module asks DOMAdapter's default (BrowserAdapter) for `navigator` to
// sniff Safari. A mini-game on iOS has no `navigator`, so the bundle threw while loading and the
// game never drew a frame. A stand-in that says it is no browser keeps those probes harmless.
// Nor has it `performance`, whose now() Pixi's ticker and scheduler (and the game's frame clock)
// read: wx.getPerformance() stands in, scaled to milliseconds. Nor an event target: Application.init
// (its resize plugin) and Pixi's EventSystem add and remove listeners on globalThis and on
// globalThis.document, so both get do-nothing listener functions (weChatDomEvents.ts taps the two
// registrations it feeds touches through), and the document says it is not hidden. Nor
// URLSearchParams, which the boot reads its query with and the backend builds its URLs with.

// a module (no script globals), imported for its effect
export {};

if (typeof navigator === 'undefined') {
  GameGlobal.navigator = { userAgent: 'wechat-minigame', gpu: null };
}

if (typeof performance === 'undefined') {
  const clock = wx.getPerformance();
  GameGlobal.performance = { now: millisecondsOf(clock) };
}

const listens = {
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent: () => true,
};

if (typeof GameGlobal.addEventListener !== 'function') {
  Object.assign(GameGlobal, listens);
}

if (typeof document === 'undefined') {
  GameGlobal.document = { ...listens, hidden: false };
}

/** What the game uses of URLSearchParams: built from a query string, a record or nothing; get, has,
 *  set, and back to a string. */
class QueryParams {
  private readonly pairs: [string, string][] = [];

  constructor(init: string | Record<string, string> = '') {
    if (typeof init !== 'string') {
      for (const [k, v] of Object.entries(init)) this.pairs.push([k, String(v)]);
      return;
    }
    for (const part of init.replace(/^\?/, '').split('&')) {
      if (!part) continue;
      const at = part.indexOf('=');
      const [k, v] = at < 0 ? [part, ''] : [part.slice(0, at), part.slice(at + 1)];
      this.pairs.push([decode(k), decode(v)]);
    }
  }

  get(key: string): string | null {
    return this.pairs.find(([k]) => k === key)?.[1] ?? null;
  }

  has(key: string): boolean {
    return this.pairs.some(([k]) => k === key);
  }

  set(key: string, value: string): void {
    const rest = this.pairs.filter(([k]) => k !== key);
    this.pairs.length = 0;
    this.pairs.push(...rest, [key, String(value)]);
  }

  toString(): string {
    return this.pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  }
}

// after the class: a class is not hoisted
if (typeof URLSearchParams === 'undefined') {
  GameGlobal.URLSearchParams = QueryParams;
}

function decode(s: string): string {
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '));
  } catch {
    return s;
  }
}

/** wx.getPerformance().now() counts microseconds per WeChat's docs; rather than trust that, time it
 *  against Date.now() for 20 ms (once, at load) and scale whatever it counts to milliseconds. */
function millisecondsOf(clock: { now(): number }): () => number {
  const d0 = Date.now();
  const c0 = clock.now();
  let d = d0;
  while (d - d0 < 20) d = Date.now();
  const perMs = (clock.now() - c0) / (d - d0);
  const scale = perMs > 100 ? 1000 : 1;
  return () => clock.now() / scale;
}
