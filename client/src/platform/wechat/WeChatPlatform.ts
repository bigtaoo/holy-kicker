import { Application, DOMAdapter, WebGLRenderer } from 'pixi.js';
import type { DragStick, Vec2 } from '../../game/dragStick';
import type { Battery, DeviceInfo } from '../../game/quality';
import { SafeStore, type KeyValueStore } from '../../meta/saveStore';
import { NO_AD_PRIVACY, NO_BANNER, NO_PORTAL, type AdPrivacy, type Ads, type AudioHost, type Banner, type Insets, type Platform,
  type Portal, type Store, type TextAsk } from '../types';
import { WeChatAdapter } from './WeChatAdapter';
import { weChatAds } from './weChatAds';
import { weChatStore } from './weChatStorage';
import { WeChatMusicDeck } from './weChatMusicDeck';
import { installWeChatEventBridge, type WeChatEventBridge } from './weChatDomEvents';

// WeChat mini-game host (adapted from daydayup's WeChatPlatform).
//  - The first wx.createCanvas() is the on-screen canvas; it is created before the adapter
//    is installed so the adapter's own offscreen probes never become the main canvas.
//  - No WebGPU, no resizeTo/autoDensity: size explicitly and set the resolution.
export class WeChatPlatform implements Platform {
  readonly host = 'wechat';
  private bridge: WeChatEventBridge | null = null;
  // The wx.login cloud save comes with the WeChat release (docs/platforms.md).
  readonly storage: KeyValueStore = new SafeStore(weChatStore(wx));
  readonly portal: Portal = NO_PORTAL;
  // NO_ADS until adUnits.json has a unit id (docs/wechat-ads.md)
  readonly ads: Ads = weChatAds(wx);
  readonly banner: Banner = NO_BANNER;
  readonly adPrivacy: AdPrivacy = NO_AD_PRIVACY;
  readonly store: Store | null = null;
  // wx.createWebAudioContext implements the Web Audio API; it is missing on old base
  // libraries, so it is feature-detected. No autoplay gate here, but a touch still resumes
  // a context the system suspended. The game's sound mixes with the player's own music rather
  // than stopping it, and obeys the mute switch (docs/audio.md); WeChat cannot tell the game that
  // other music plays, so nothing ducks here.
  readonly audio: AudioHost | null = typeof wx.createWebAudioContext === 'function' ?
    {
      context() {
        try {
          wx.setInnerAudioOption?.({ mixWithOther: true, obeyMuteSwitch: true });
        } catch {
          /* an old base library: its own default, which also mixes */
        }
        return wx.createWebAudioContext?.() ?? null;
      },
      onGesture: (cb) => wx.onTouchEnd(cb),
      onFocus(cb) {
        wx.onHide?.(() => cb(false));
        wx.onShow?.(() => cb(true));
        // an incoming call takes the audio session without hiding the game
        wx.onAudioInterruptionBegin?.(() => cb(false));
        wx.onAudioInterruptionEnd?.(() => cb(true));
      },
      onHostMute() {},
      musicDecks() {
        if (typeof wx.createInnerAudioContext !== 'function') return null;
        const create = () => wx.createInnerAudioContext!();
        return [new WeChatMusicDeck(create), new WeChatMusicDeck(create)];
      },
    } :
    null;

  safeInsets(): Insets {
    const info = wx.getWindowInfo();
    let top = info.safeArea?.top ?? 0;
    let bottom = info.safeArea ? Math.max(0, info.windowHeight - info.safeArea.bottom) : 0;
    try {
      // the capsule sits over the top-right corner on every device; keep a little air below it
      const menu = wx.getMenuButtonBoundingClientRect?.();
      if (menu && menu.bottom > 0) top = Math.max(top, menu.bottom + 8);
    } catch {
      /* an old base library without it: the safe area alone */
    }
    if (!(top >= 0)) top = 0;
    if (!(bottom >= 0)) bottom = 0;
    return { top, bottom };
  }

  onHide(cb: () => void): void {
    wx.onHide?.(cb);
  }

  onMemoryWarning(cb: (level: number) => void): void {
    wx.onMemoryWarning?.((r) => cb(Number(r?.level) || 0));
  }

  onScriptError(cb: (err: unknown, stack?: string) => void): void {
    wx.onError?.((e) => cb(e?.message ?? e, e?.stack));
    wx.onUnhandledRejection?.((r) => cb(r?.reason, r?.reason instanceof Error ? r.reason.stack : undefined));
  }

  vibrate(strong: boolean): void {
    wx.vibrateShort?.({ type: strong ? 'heavy' : 'light', fail: () => {} });
  }

  onBattery(cb: (b: Battery) => void): void {
    // no change event for mini-games: ask once a minute (the level moves slower than that)
    const ask = () => wx.getBatteryInfo?.({ success: (r) => cb({ level: Number(r.level) / 100, charging: !!r.isCharging }) });
    ask();
    setInterval(ask, 60_000);
  }

  /** WeChat's own dialog with a text box; it has room for the title and the box only. */
  askText(o: TextAsk): Promise<string | null> {
    return new Promise((resolve) => {
      if (!wx.showModal) return resolve(null);
      wx.showModal({
        title: o.title,
        editable: true,
        placeholderText: o.placeholder,
        confirmText: o.send,
        cancelText: o.cancel,
        success: (r) => resolve(r.confirm ? (r.content ?? '').trim().slice(0, o.max) : null),
        fail: () => resolve(null),
      });
    });
  }

  device(): string {
    const d = wx.getDeviceInfo?.();
    return d
      ? [d.brand, d.model, d.system, `base ${wx.getAppBaseInfo?.().SDKVersion ?? '?'}`].filter(Boolean).join(' · ').slice(0, 300)
      : 'wechat';
  }

  /** WeChat stays offline (net/backend.ts), so nothing asks about privacy here. */
  country(): string | null {
    return null;
  }

  openUrl(_url: string): void {}

  languages(): string[] {
    const lang = wx.getAppBaseInfo?.().language;
    return lang ? [lang] : [];
  }

  async probe(): Promise<DeviceInfo> {
    const info = wx.getDeviceInfo?.();
    const mobile = !info || !['windows', 'mac'].includes(info.platform);
    const bench = await new Promise<WxBenchmarkInfo | null>((resolve) => {
      if (!wx.getDeviceBenchmarkInfo) return resolve(null);
      // never hold up boot on a callback that does not come
      setTimeout(() => resolve(null), 500);
      wx.getDeviceBenchmarkInfo({ success: resolve, fail: () => resolve(null) });
    });
    return { mobile, tablet: /pad|tablet/i.test(info?.model ?? ''), cores: 0, memoryGB: (info?.memorySize ?? 0) / 1024, gpu: '',
      modelLevel: bench?.modelLevel ?? 0 };
  }

  async createApp(msaa: boolean): Promise<Application> {
    const wxCanvas = wx.createCanvas();
    const info = wx.getWindowInfo();

    this.bridge = installWeChatEventBridge(wxCanvas);
    const c = wxCanvas as unknown as {
      getBoundingClientRect?: () => DOMRect;
      style?: Record<string, unknown>;
    };
    c.getBoundingClientRect ??= () =>
      ({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        width: info.windowWidth,
        height: info.windowHeight,
        right: info.windowWidth,
        bottom: info.windowHeight,
      }) as DOMRect;
    c.style ??= {};

    DOMAdapter.set(WeChatAdapter);

    const options = {
      canvas: wxCanvas as unknown as HTMLCanvasElement,
      width: info.windowWidth,
      height: info.windowHeight,
      background: '#141816',
      antialias: msaa,
      resolution: Math.min(info.pixelRatio || 1, 2),
      autoDensity: false,
      manageImports: false,
    };
    // Application.init's own steps, with the WebGL renderer chosen here: Pixi 8.23's probe asks
    // for a stencil buffer, WeChat on iOS gives none, and Pixi then drew with its 2D fallback on
    // the screen canvas, which shows black (WebGL itself works there; only masks need a stencil).
    const app = new Application();
    app.renderer = new WebGLRenderer();
    await app.renderer.init(options);
    for (const plugin of Application._plugins) plugin.init.call(app, options);
    return app;
  }

  bindStick(_app: Application, stick: DragStick): void {
    // The first active touch also drives Pixi's synthetic mouse pointer (for UI buttons).
    let mouseTouch: number | null = null;
    wx.onTouchStart((e) => {
      for (const t of e.changedTouches) {
        stick.down(t.identifier, t.clientX, t.clientY);
        if (mouseTouch === null) {
          mouseTouch = t.identifier;
          this.bridge?.dispatch('mousedown', t.clientX, t.clientY);
        }
      }
    });
    wx.onTouchMove((e) => {
      for (const t of e.changedTouches) {
        stick.move(t.identifier, t.clientX, t.clientY);
        if (t.identifier === mouseTouch) this.bridge?.dispatch('mousemove', t.clientX, t.clientY);
      }
    });
    const end = (e: WxTouchEvent) => {
      for (const t of e.changedTouches) {
        stick.up(t.identifier);
        if (t.identifier === mouseTouch) {
          this.bridge?.dispatch('mouseup', t.clientX, t.clientY);
          mouseTouch = null;
        }
      }
    };
    wx.onTouchEnd(end);
    wx.onTouchCancel(end);
  }

  readKeys(): Vec2 {
    return { x: 0, y: 0 };
  }

  loadPack(name: string): Promise<void> {
    // the subpackage is declared in game.json by the build (vite.wechat.config.js)
    return new Promise((resolve, reject) => {
      wx.loadSubpackage({ name, success: () => resolve(),
        fail: (res) => reject(new Error(`loadSubpackage ${name}: ${res?.errMsg ?? 'failed'}`)) });
    });
  }

  async loadFont(path: string, _family: string): Promise<string | null> {
    // the runtime names the family itself; null where the font could not be read
    return typeof wx.loadFont === 'function' ? wx.loadFont(path) || null : null;
  }

  async readText(path: string): Promise<string> {
    // there is no fetch; package files are read straight from the file system
    return wx.getFileSystemManager().readFileSync(path, 'utf8');
  }

  async readBinary(path: string): Promise<ArrayBuffer> {
    return wx.getFileSystemManager().readFileSync(path);
  }
}
