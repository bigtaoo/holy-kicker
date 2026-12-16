// Minimal ambient typings for the WeChat mini-game runtime.
//
// Only the surface this project actually uses is declared here. The full API is
// provided at runtime by the WeChat base library; for complete types install
// `minigame-api-typings` in the WeChat project. Pixi's DOM needs are met by our own
// WeChatAdapter (Pixi DOMAdapter), not weapp-adapter — see design/04-wechat.md.

interface WxTouch {
  clientX: number;
  clientY: number;
  identifier: number;
}

interface WxTouchEvent {
  touches: WxTouch[];
  changedTouches: WxTouch[];
}

interface WxWindowInfo {
  windowWidth: number;
  windowHeight: number;
  pixelRatio: number;
  /** The area clear of the notch and home indicator, in window coordinates. */
  safeArea?: { top: number; bottom: number; left: number; right: number };
}

interface WxDeviceInfo {
  /** 'ios' | 'android' | 'windows' | 'mac' | 'ohos' | 'devtools' ... */
  platform: string;
  /** Device memory in MB (newer base libraries only). */
  memorySize?: number;
  brand?: string;
  model?: string;
  /** The OS and its version, e.g. 'iOS 17.4'. */
  system?: string;
}

/** A rewarded video or interstitial ad (base library 2.0.4+ / 2.6.0+); it loads itself once made
 *  and again after each close. `show` rejects when none is loaded. */
interface WxAd<Close> {
  load(): Promise<void>;
  show(): Promise<void>;
  onLoad(cb: () => void): void;
  onError(cb: (e: { errMsg?: string; errCode?: number }) => void): void;
  onClose(cb: (res?: Close) => void): void;
}

/** `isEnded` false: closed before the end, no reward; missing (base library before 2.1.0): ended. */
type WxRewardedVideoAd = WxAd<{ isEnded?: boolean }>;
type WxInterstitialAd = WxAd<void>;

interface WxBenchmarkInfo {
  /** 1 high, 2 mid, 3 low, 0 unknown. */
  modelLevel: number;
  benchmarkLevel: number;
}

interface WxCanvas {
  width: number;
  height: number;
  getContext(type: string, attrs?: unknown): unknown;
}

interface WxImage {
  src: string;
  width: number;
  height: number;
  onload: (() => void) | null;
  onerror: (() => void) | null;
}

interface WxFileSystemManager {
  /** Reads a file. A path inside the code package (`a/b/c` or `/a/b/c`, never `./a/b/c`)
   *  is readable but never writable; `wx.env.USER_DATA_PATH` is the writable area. With
   *  'utf8' the result is a string, without an encoding it is an ArrayBuffer. */
  readFileSync(path: string, encoding: 'utf8'): string;
  readFileSync(path: string): ArrayBuffer;
  writeFileSync(path: string, data: string, encoding: 'utf8'): void;
}

/**
 * A long-lived streaming audio player (design/04, design/11 "Music & ambience"). This — NOT
 * `createWebAudioContext` — is what music runs on here: a 69 s stereo loop decoded into an
 * `AudioBuffer` would be ~26 MB of RAM, and this runtime's own docs describe
 * `InnerAudioContext` as the streaming path.
 *
 * Only the surface `platform/wechat/weChatMusicDeck.ts` uses is declared. `volume` is the
 * whole level control: there is no audio graph here, so the music bus volume and the deck's
 * crossfade level have to be multiplied together into this one number.
 */
interface WxInnerAudioContext {
  /** A code-package path (`packs/music/audio/music/menu.mp3`) or an http(s) url. Assigning it
   *  starts loading; there is no separate `load()`. */
  src: string;
  /** Left false: the player closes the loop with a crossfade, because MP3 frame padding denies
   *  the sample-exact wrap any native looping API performs. */
  loop: boolean;
  /** 0..1. */
  volume: number;
  /** Whether the phone's mute switch silences this stream. Music: true (a player who muted
   *  their phone means it); the default is already true, set explicitly for the record. */
  obeyMuteSwitch: boolean;
  /** Seconds into the stream. Read-only, and the loop wrap is decided from it. */
  readonly currentTime: number;
  readonly duration: number;
  readonly paused: boolean;
  play(): void;
  pause(): void;
  stop(): void;
  destroy(): void;
  onError(cb: (res: { errMsg?: string; errCode?: number }) => void): void;
}

/**
 * What `wx.loadSubpackage` hands back (design/12, "Progress is per-pack, not per-byte").
 *
 * The API is real on this runtime — MEASURED 2026-09-01 in the DevTools simulator, base
 * library 3.17.1: the return value is an object, `typeof task.onProgressUpdate === 'function'`,
 * registering a handler does not throw, and the handler fires. That is why it is typed here at
 * all, and why `onProgressUpdate` is NOT optional the way `createWebAudioContext` is.
 *
 * **It is deliberately not wired to the progress bar, and the measurement is the reason.** In
 * the simulator each pack fires exactly ONE event, always `progress: 50`, with
 * `totalBytesExpectedToWrite` between 3,750 and 3,833 for every pack — for payloads that range
 * from 118 kB (`boss`) to 2.39 MB (`run`), whose generated stubs are 403 bytes. So the numbers
 * describe neither the pack nor anything else in it, never reach 100, and a bar fed them would
 * fill to half of 3.7 kB and stop. `render/packLoader.ts` therefore still counts completed
 * packs and loaders, which is honest on both platforms.
 *
 * The simulator has no real download, so this says nothing about a handset. What a device would
 * have to show for the byte-accurate bar to be worth wiring: more than one event per pack, and a
 * `totalBytesExpectedToWrite` that tracks the pack's actual size.
 */
interface WxLoadSubpackageTask {
  onProgressUpdate(
    cb: (res: {
      /** Percent complete, 0..100. */
      progress: number;
      totalBytesWritten: number;
      totalBytesExpectedToWrite: number;
    }) => void,
  ): void;
}

/**
 * What `wx.request` hands back on success. `data` is a STRING unless the caller asked for
 * `dataType: 'json'` — see the `request` declaration below, and `weChatFetch.ts` for why
 * this project never does.
 */
interface WxRequestSuccess {
  data: unknown;
  statusCode: number;
  /** Response headers, lower-cased by the runtime. */
  header: Record<string, string>;
}

interface WxRequestOptions {
  /** Must be https, and must be in the account's 服务器域名 whitelist for a released
   *  build — an un-whitelisted host fails with `url not in domain list` on a device while
   *  succeeding in DevTools with 不校验域名 ticked. See design/04-wechat.md. */
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'HEAD' | 'OPTIONS';
  /** A string is sent verbatim; an object is form-encoded or JSON-encoded by the runtime
   *  depending on `content-type`. `weChatFetch.ts` only ever passes a string, so the
   *  runtime never re-encodes a body this project already serialised. */
  data?: string;
  header?: Record<string, string>;
  timeout?: number;
  /** `'json'` (the DEFAULT) makes the runtime `JSON.parse` the body and hand back the
   *  result — silently `undefined` when it is not JSON. Any other value leaves `data` the
   *  raw string. */
  dataType?: string;
  responseType?: 'text' | 'arraybuffer';
  success?: (res: WxRequestSuccess) => void;
  /** Transport-level failure only: a timeout, a DNS error, an un-whitelisted domain. A 404
   *  is a SUCCESS with `statusCode: 404`, exactly as `fetch` resolves one. */
  fail?: (res: { errMsg?: string; errno?: number }) => void;
}

interface Wx {
  createCanvas(): WxCanvas;
  createImage(): WxImage;
  /** Package-file reads (design/04) — how the art loaders' JSON sidecars are read here,
   *  since a mini-game has no `fetch`. See platform/wechat/weChatAssetHost.ts. */
  getFileSystemManager(): WxFileSystemManager;
  /** A monotonic clock; its `now()` counts microseconds per the docs (see wxGlobals.ts). */
  getPerformance(): { now(): number };
  /** Registers a TTF from the package for canvas text; returns its family name, or null. */
  loadFont?(path: string): string | null;
  /** Fetches and runs a subpackage declared in game.json's `subpackages` (design/04's
   *  package budget). Its files do not resolve before this succeeds. Resolved by NAME —
   *  the `root` lives in game.json, which build/wechatAssetSync.mjs generates.
   *
   *  Returns a `WxLoadSubpackageTask`. The declaration used to say `void`, because nothing
   *  here used the task and its `onProgressUpdate` had never been exercised — see that type
   *  for what it actually reports, which is why `packLoader.ts` still counts whole packs. */
  loadSubpackage(opts: {
    name: string;
    success?: () => void;
    fail?: (res: { errMsg?: string }) => void;
  }): WxLoadSubpackageTask;
  /**
   * Synchronous key/value storage — this shell's `localStorage`, and the primitive behind
   * `platform/wechat/weChatStorage.ts`.
   *
   * The one behaviour a caller has to encode: `getStorageSync` answers `''` for a key that
   * was never written, not `null` or `undefined`. A store port whose `load()` promises
   * `string | null` therefore has to map the empty string itself.
   *
   * Both can throw — the per-key and per-store size limits, and a store the runtime
   * considers corrupt — so neither is called outside a `try`/`catch` here.
   */
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, data: unknown): void;
  /**
   * HTTPS request — this shell's `fetch`, wrapped into one by
   * `platform/wechat/weChatFetch.ts` (design/21 §9). There is no `fetch`, no
   * `XMLHttpRequest` and no `sendBeacon` on this runtime; this is the only road out.
   */
  request(opts: WxRequestOptions): void;
  /**
   * The mini-game went to the background — the player took a call, switched to a chat, or
   * left. The closest thing here to `pagehide`, and NOT equivalent to it: it fires on every
   * backgrounding and is followed by `onShow` when the player comes back, so it answers
   * "flush what is queued" and never "the visit ended". See `main.wechat.ts`, which uses it
   * for exactly the first of those. Optional for the same reason the audio hooks are: an
   * entry point that assumes a lifecycle API exists turns a missing one into a boot failure.
   */
  onHide?: (cb: () => void) => void;
  /** The mini-game came back to the foreground. */
  onShow?: (cb: () => void) => void;
  /** The system is short of memory; `level` is given on Android only (5, 10 or 15, worse as it grows). */
  onMemoryWarning?: (cb: (r?: { level?: number }) => void) => void;
  /** `level` is 1 to 100 (a string on some Android base libraries); missing on PC WeChat. */
  vibrateShort?: (opts: { type: 'heavy' | 'medium' | 'light'; fail?: () => void }) => void;
  getBatteryInfo?: (opts: { success: (r: { level: number | string; isCharging: boolean }) => void; fail?: () => void }) => void;
  getWindowInfo(): WxWindowInfo;
  /** The menu capsule (… and close) WeChat draws over the game's top-right corner. */
  getMenuButtonBoundingClientRect?: () => { top: number; bottom: number; left: number; right: number };
  /** Base library 2.25+; `language` is WeChat's UI language, e.g. 'zh_CN' or 'en'. */
  getAppBaseInfo?: () => { language?: string; SDKVersion?: string };
  /** `USER_DATA_PATH` is the writable file area (in DevTools, a real folder on this PC). */
  env?: { USER_DATA_PATH?: string };
  /** An uncaught script error anywhere in the game. */
  onError?: (cb: (e: { message?: string; stack?: string }) => void) => void;
  /** Base library 2.10.0+: a promise rejected with no handler. */
  onUnhandledRejection?: (cb: (r: { reason?: unknown; promise?: Promise<unknown> }) => void) => void;
  getDeviceInfo?: () => WxDeviceInfo;
  /** Base library 2.15+; feature-detect. */
  getDeviceBenchmarkInfo?: (opts: { success: (r: WxBenchmarkInfo) => void; fail?: () => void }) => void;
  onTouchStart(cb: (e: WxTouchEvent) => void): void;
  onTouchMove(cb: (e: WxTouchEvent) => void): void;
  onTouchEnd(cb: (e: WxTouchEvent) => void): void;
  onTouchCancel(cb: (e: WxTouchEvent) => void): void;
  // Audio (design/04/11). Documented by WeChat to implement the same Web Audio API
  // surface as the browser's `AudioContext` — reused as-is (dom lib already provides
  // that type; this project's tsconfig includes it, per WebAudio.ts's existing use).
  // NOT guaranteed present on every base library (design/11 open question — "verify
  // availability on the lowest base library"); callers MUST feature-detect
  // (`typeof wx.createWebAudioContext === 'function'`) rather than assume it exists.
  createWebAudioContext?: () => AudioContext;
  /** The music path (design/11). Documented on every base library this project targets, but
   *  optional here for the same reason `createWebAudioContext` is: a caller that assumes an
   *  audio API exists turns a quiet game into a boot failure. */
  createInnerAudioContext?: () => WxInnerAudioContext;
  /** Every audio player of the game at once: `mixWithOther` keeps the player's own music (other
   *  apps, WeChat's own player) going under the game's sound. Optional as above. */
  setInnerAudioOption?: (opts: { mixWithOther?: boolean; obeyMuteSwitch?: boolean; speakerOn?: boolean }) => void;
  /** System-level audio interruption — an incoming call, another app taking the session
   *  (design/11 "Focus/blur & interruption"). The web counterpart is `visibilitychange`; there
   *  is no DOM here, so this is the only signal. Optional for the same reason as above. */
  onAudioInterruptionBegin?: (cb: () => void) => void;
  onAudioInterruptionEnd?: (cb: () => void) => void;
  /** One per unit id for the whole game (later calls hand back the same ad). */
  createRewardedVideoAd?: (opts: { adUnitId: string }) => WxRewardedVideoAd;
  createInterstitialAd?: (opts: { adUnitId: string }) => WxInterstitialAd;
  /** Turns on the capsule menu's forward items (platform/wechat/weChatShare.ts). */
  showShareMenu?: (opts: { withShareTicket?: boolean; menus?: ('shareAppMessage' | 'shareTimeline')[] }) => void;
  /** A system dialog; `editable` (base library 2.17.1+) adds a text box, its text in `content`. */
  showModal?: (opts: {
    title?: string;
    content?: string;
    editable?: boolean;
    placeholderText?: string;
    confirmText?: string;
    cancelText?: string;
    success?: (r: { confirm: boolean; cancel: boolean; content?: string }) => void;
    fail?: () => void;
  }) => void;
  /** What a forward to a chat shows; `imageUrl` is a package path, 5:4 reads best. */
  onShareAppMessage?: (cb: () => { title?: string; imageUrl?: string; query?: string }) => void;
  /** Base library 2.11.3+: what a share to Moments shows (the icon unless `imageUrl`). */
  onShareTimeline?: (cb: () => { title?: string; imageUrl?: string; query?: string }) => void;
  /** Base library 1.9.90+: the release's own update, checked by WeChat at each cold start (weChatUpdates.ts). */
  getUpdateManager?: () => WxUpdateManager;
}

interface WxUpdateManager {
  onCheckForUpdate(cb: (r: { hasUpdate: boolean }) => void): void;
  /** The new version is downloaded; applyUpdate restarts the game into it. */
  onUpdateReady(cb: () => void): void;
  onUpdateFailed(cb: () => void): void;
  applyUpdate(): void;
}

declare const wx: Wx;

// weapp-adapter exposes the main canvas created by wx.createCanvas() as a global.
declare const canvas: WxCanvas | undefined;

// The mini-game global scope object.
declare const GameGlobal: Record<string, unknown> & { canvas?: WxCanvas };
