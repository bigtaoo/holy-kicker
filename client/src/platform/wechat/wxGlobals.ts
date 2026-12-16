// Imported first by main.wechat.ts, before anything that loads Pixi. Pixi's module bodies read
// a few browser globals the moment they load, before DOMAdapter.set(WeChatAdapter) can run: since
// 8.23 the video upload module asks DOMAdapter's default (BrowserAdapter) for `navigator` to
// sniff Safari. A mini-game on iOS has no `navigator`, so the bundle threw while loading and the
// game never drew a frame. A stand-in that says it is no browser keeps those probes harmless.
// Nor has it `performance`, whose now() Pixi's ticker and scheduler (and the game's frame clock)
// read: wx.getPerformance() stands in, scaled to milliseconds.

// a module (no script globals), imported for its effect
export {};

if (typeof navigator === 'undefined') {
  GameGlobal.navigator = { userAgent: 'wechat-minigame', gpu: null };
}

if (typeof performance === 'undefined') {
  const clock = wx.getPerformance();
  GameGlobal.performance = { now: millisecondsOf(clock) };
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
