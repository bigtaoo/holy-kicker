// Imported first by main.wechat.ts, before anything that loads Pixi. Pixi's module bodies read
// a few browser globals the moment they load, before DOMAdapter.set(WeChatAdapter) can run: since
// 8.23 the video upload module asks DOMAdapter's default (BrowserAdapter) for `navigator` to
// sniff Safari. A mini-game on iOS has no `navigator`, so the bundle threw while loading and the
// game never drew a frame. A stand-in that says it is no browser keeps those probes harmless.

if (typeof navigator === 'undefined') {
  GameGlobal.navigator = { userAgent: 'wechat-minigame', gpu: null };
}
