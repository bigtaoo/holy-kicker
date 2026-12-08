import { adWatchdog, type AdTimer } from '../adTimeout';

// The CrazyGames SDK v3, wrapped so nothing in the game can be broken by it. Adapted from
// D:\daydayup\client\src\platform\crazygames\sdk.ts, which carries the live findings:
//  - the SDK is missing in local dev, under an adblocker and in tests, so every call is a
//    no-op without it, and every throw or rejection is swallowed (`settle`);
//  - its init() can simply never settle, so every await is bounded (SDK_WAIT_MS);
//  - `environment` appears only after init has run, so it is polled, and v2's
//    promise-returning getEnvironment() is read too;
//  - an unfilled ad arrives as adError, which is normal and resolves false.
// The data module (`SDK.data`) is a synchronous localStorage look-alike: cloud storage for
// signed-in players, local for guests, carried over on sign-in. It only exists after init,
// which is why boot waits for the SDK before reading the save.

export type CgEnvironment = 'local' | 'crazygames' | 'disabled';
export type CgAdType = 'midgame' | 'rewarded';

export interface CgAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

export interface CgUser {
  username?: unknown;
}

/** The SDK as used here; every member optional because it is a remote script. */
export interface CgSdkShape {
  environment?: string;
  getEnvironment?: () => unknown;
  init?: () => unknown;
  game?: {
    loadingStart?: () => unknown;
    loadingStop?: () => unknown;
    gameplayStart?: () => unknown;
    gameplayStop?: () => unknown;
    happytime?: () => unknown;
    /** The portal's own toggles; muteAudio is set when the player muted the game there. */
    settings?: { muteAudio?: unknown };
    addSettingsChangeListener?: (listener: (settings: unknown) => void) => unknown;
  };
  ad?: {
    requestAd?: (type: CgAdType, callbacks: CgAdCallbacks) => unknown;
    hasAdblock?: () => unknown;
    /** Throws an error with code 'adsDisabledBasicLaunch' while the game is in Basic Launch. */
    prefetchAd?: (type: CgAdType) => unknown;
  };
  user?: {
    /** e.g. { countryCode: 'DE', locale: 'en-US', device: { type: 'desktop' }, applicationType: 'web' } */
    systemInfo?: { countryCode?: unknown; locale?: unknown; device?: { type?: unknown }; applicationType?: unknown };
    /** False where the portal has no accounts (some partner sites). */
    isUserAccountAvailable?: unknown;
    getUser?: () => unknown;
    addAuthListener?: (listener: (user: unknown) => void) => unknown;
  };
  banner?: {
    requestBanner?: (opts: { id: string; width: number; height: number }) => unknown;
    clearBanner?: (containerId: string) => unknown;
  };
  data?: {
    getItem?: (key: string) => unknown;
    setItem?: (key: string, value: string) => unknown;
  };
}

export interface CgGlobal {
  CrazyGames?: { SDK?: CgSdkShape };
}

/** How long boot waits for the script and its init; a blocked request never arrives. */
export const SDK_WAIT_MS = 3000;
const POLL_MS = 50;

/** Runs fn, awaiting a promise, and turns every failure into undefined. */
export async function settle(fn: () => unknown): Promise<unknown> {
  try {
    return await fn();
  } catch {
    return undefined;
  }
}

/** Calls a game hook from an SDK callback without letting its throw reach the SDK. */
function guard(fn: (() => void) | undefined): void {
  try {
    fn?.();
  } catch {
    /* the hook's problem, never the ad's */
  }
}

function isEnvironment(v: unknown): v is CgEnvironment {
  return v === 'local' || v === 'crazygames' || v === 'disabled';
}

/** How init went, for the `session` event: its end and how long it took. */
export interface CgStart {
  /**
   * ok: an environment came back; noscript: the SDK script never appeared; timeout: it did, but init or the
   * environment did not settle in time.
   */
  end: 'ok' | 'noscript' | 'timeout';
  ms: number;
}

export class CrazyGamesSdk {
  private sdk: CgSdkShape | null = null;
  private started: CgStart = { end: 'noscript', ms: 0 };
  private env: CgEnvironment = 'disabled';
  private adblock: boolean | null = null;
  private basicLaunch: boolean | null = null;

  constructor(
    private readonly global: CgGlobal = globalThis as CgGlobal,
    private readonly now: () => number = () => Date.now(),
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
    private readonly timer?: AdTimer,
  ) {}

  /** Waits for the script, runs its init and reads the environment; 'disabled' on every
   *  failure, never a rejection, and never longer than SDK_WAIT_MS. */
  async init(): Promise<CgEnvironment> {
    const start = this.now();
    const end = (how: CgStart['end'], env: CgEnvironment): CgEnvironment => {
      this.started = { end: how, ms: this.now() - start };
      return (this.env = env);
    };
    const deadline = start + SDK_WAIT_MS;
    for (;;) {
      const sdk = this.global.CrazyGames?.SDK;
      if (sdk) {
        this.sdk = sdk;
        break;
      }
      if (this.now() >= deadline) return end('noscript', 'disabled');
      await this.sleep(POLL_MS);
    }
    await this.until(deadline, settle(() => this.sdk?.init?.()));
    for (;;) {
      const prop = this.sdk?.environment;
      if (isEnvironment(prop)) return end('ok', prop);
      const asked = await this.until(deadline, settle(() => this.sdk?.getEnvironment?.()));
      if (isEnvironment(asked)) return end('ok', asked);
      if (this.now() >= deadline) return end('timeout', 'disabled');
      await this.sleep(POLL_MS);
    }
  }

  /** How the last init went. */
  start(): CgStart {
    return this.started;
  }

  /** The value of `work`, or undefined once `deadline` passes. */
  private async until(deadline: number, work: Promise<unknown>): Promise<unknown> {
    let done = false;
    let value: unknown;
    void work.then((v) => {
      value = v;
      done = true;
    });
    for (;;) {
      await Promise.resolve();
      if (done || this.now() >= deadline) return value;
      await this.sleep(POLL_MS);
    }
  }

  environment(): CgEnvironment {
    return this.env;
  }

  /** A real portal page or a whitelisted dev domain ('local' serves test ads). */
  isEnabled(): boolean {
    return this.env === 'local' || this.env === 'crazygames';
  }

  loadingStart(): void {
    void settle(() => this.sdk?.game?.loadingStart?.());
  }

  loadingStop(): void {
    void settle(() => this.sdk?.game?.loadingStop?.());
  }

  gameplayStart(): void {
    void settle(() => this.sdk?.game?.gameplayStart?.());
  }

  gameplayStop(): void {
    void settle(() => this.sdk?.game?.gameplayStop?.());
  }

  happytime(): void {
    void settle(() => this.sdk?.game?.happytime?.());
  }

  /** One ad; true only if it finished. A synchronous throw means no callback will come, and
   *  one that never comes gives the ad up as unfilled (adTimeout.ts); a callback after that is ignored. */
  async requestAd(type: CgAdType, hooks: CgAdCallbacks = {}): Promise<boolean> {
    const fn = this.sdk?.ad?.requestAd;
    if (!this.isEnabled() || typeof fn !== 'function') return false;
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (!settled) {
          settled = true;
          watch.done();
          resolve(ok);
        }
      };
      const watch = adWatchdog(() => {
        guard(() => hooks.adError?.(new Error('requestAd timed out')));
        finish(false);
      }, this.timer);
      try {
        fn.call(this.sdk?.ad, type, {
          adStarted: () => {
            if (settled) return;
            watch.started();
            guard(hooks.adStarted);
          },
          adFinished: () => {
            if (settled) return;
            guard(hooks.adFinished);
            finish(true);
          },
          adError: (error: unknown) => {
            if (settled) return;
            guard(() => hooks.adError?.(error));
            finish(false);
          },
        });
      } catch {
        guard(() => hooks.adError?.(new Error('requestAd threw')));
        finish(false);
      }
    });
  }

  /** Cached after the first answer; an unanswerable probe says false (offer, let it fail). */
  async hasAdblock(): Promise<boolean> {
    if (this.adblock !== null) return this.adblock;
    const fn = this.sdk?.ad?.hasAdblock;
    if (typeof fn !== 'function') return false;
    this.adblock = (await settle(() => fn.call(this.sdk?.ad))) === true;
    return this.adblock;
  }

  /** Whether the portal serves this game ads at all: none in Basic Launch, where every request
   *  ends in adError. prefetchAd is the one call that says so at once, and it only warms the
   *  next midgame ad (funny's live finding). Asked once. */
  adsAllowed(): boolean {
    if (this.basicLaunch === null) {
      try {
        this.sdk?.ad?.prefetchAd?.call(this.sdk.ad, 'midgame');
        this.basicLaunch = false;
      } catch (e) {
        this.basicLaunch = (e as { code?: unknown } | null)?.code === 'adsDisabledBasicLaunch';
      }
    }
    return !this.basicLaunch;
  }

  /** Fills a container with a banner of an explicit size: the responsive request found no
   *  size to fit even in a sized container (daydayup's live finding). */
  async requestBanner(id: string, width: number, height: number): Promise<void> {
    await settle(() => this.sdk?.banner?.requestBanner?.({ id, width, height }));
  }

  clearBanner(id: string): void {
    void settle(() => this.sdk?.banner?.clearBanner?.(id));
  }

  /** Whether the page offers CrazyGames accounts; false without the SDK. */
  accountsAvailable(): boolean {
    return this.isEnabled() && this.sdk?.user?.isUserAccountAvailable === true;
  }

  /** The signed-in user's name, null for a guest or on any failure. */
  async userName(): Promise<string | null> {
    const user = (await settle(() => this.sdk?.user?.getUser?.())) as CgUser | null | undefined;
    return typeof user?.username === 'string' && user.username !== '' ? user.username : null;
  }

  /** The player's locale as the portal sees it (e.g. 'de-DE'), null without the SDK. */
  locale(): string | null {
    if (!this.isEnabled()) return null;
    const v = this.sdk?.user?.systemInfo?.locale;
    return typeof v === 'string' && v !== '' ? v : null;
  }

  /** The player's country as the portal sees it (e.g. 'DE'), null without the SDK. */
  countryCode(): string | null {
    if (!this.isEnabled()) return null;
    const v = this.sdk?.user?.systemInfo?.countryCode;
    return typeof v === 'string' && /^[A-Za-z]{2}$/.test(v) ? v.toUpperCase() : null;
  }

  /** 'desktop', 'tablet' or 'mobile' as the portal sees it, null without the SDK. */
  deviceType(): string | null {
    if (!this.isEnabled()) return null;
    const v = this.sdk?.user?.systemInfo?.device?.type;
    return typeof v === 'string' && v !== '' ? v : null;
  }

  /** Where the portal runs the game: 'web' (a browser), 'google_play_store' or 'apple_store'
   *  (CrazyGames' own apps) or 'pwa'; null without the SDK or with an odd value. */
  applicationType(): string | null {
    if (!this.isEnabled()) return null;
    const v = this.sdk?.user?.systemInfo?.applicationType;
    return typeof v === 'string' && /^[a-z_]{1,32}$/.test(v) ? v : null;
  }

  /** The portal's mute: called now with the current state, then on every change. */
  onMuteChange(listener: (muted: boolean) => void): void {
    if (!this.isEnabled()) return;
    const read = (settings: unknown) => (settings as { muteAudio?: unknown } | null | undefined)?.muteAudio === true;
    guard(() => listener(read(this.sdk?.game?.settings)));
    void settle(() => this.sdk?.game?.addSettingsChangeListener?.((settings) => guard(() => listener(read(settings)))));
  }

  onAuthChange(listener: () => void): void {
    void settle(() => this.sdk?.user?.addAuthListener?.(() => guard(listener)));
  }

  /** The data module as a key/value store, or null when this page has none. */
  dataStore(): { getItem(key: string): string | null; setItem(key: string, value: string): void } | null {
    const data = this.sdk?.data;
    if (!this.isEnabled() || typeof data?.getItem !== 'function' || typeof data.setItem !== 'function') return null;
    return {
      getItem: (key) => {
        const v = data.getItem?.(key);
        return typeof v === 'string' ? v : null;
      },
      setItem: (key, value) => void data.setItem?.(key, value),
    };
  }
}
