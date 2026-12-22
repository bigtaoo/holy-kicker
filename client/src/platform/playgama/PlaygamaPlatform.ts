import type { Host, PropValue } from '@hk/protocol';
import type { DeviceInfo } from '../../game/quality';
import { RUN_KEY } from '../../meta/resume';
import { BACKUP_KEY, BROKEN_KEY, SAVE_KEY, SafeStore, type KeyValueStore } from '../../meta/saveStore';
import { SETTINGS_KEY } from '../../meta/settings';
import { INSTALL_KEY } from '../../net/backend';
import { SENT_KEY } from '../../ui/challenge/playerName';
import { NO_BANNER, NO_PORTAL, type Ads, type AudioHost, type Banner, type HostBoards, type HostAnalytics, type Portal } from '../types';
import { WebPlatform, browserStorage } from '../web/WebPlatform';
import { webAudioHost } from '../web/webAudio';
import { BridgeStore, PlaygamaBridge } from './bridge';
import { bridgeAnalytics } from './bridgeAnalytics';
import { bridgeBoards } from './bridgeBoards';
import { bootStepEvent, deviceFields } from './telemetry';
import { portalDevice } from '../portalDevice';
import { THEME, type Theme } from '../../theme';

// The Playgama host: the browser host plus the Bridge SDK for saves, ads, the platform's pause and
// sound switches and the lifecycle messages (game_ready once the lobby is up, gameplay brackets).
// Built with `create()`, which waits (bounded) for Bridge and reads the save through it first.

/** Every key the game keeps in its store, read in one call at boot. */
const KEYS = [SAVE_KEY, BACKUP_KEY, BROKEN_KEY, SETTINGS_KEY, RUN_KEY, INSTALL_KEY, SENT_KEY];

/** Bridge's stand-ins for a page that is no portal: a developer's own preview and the QA tool. */
const TEST_PLATFORMS = new Set(['mock', 'qa_tool']);
/** Bridge's id for the sandbox, where a published build plays before the catalog. */
const SANDBOX = 'playgama_sandbox';
/** The payload a share card's link carries (no weekly invite code is this word). */
const CARD_PAYLOAD = 'card';
/** Each theme's page in the Playgama catalog, where a friend's weekly link leads; none for a game not in it. */
const CATALOG: Partial<Record<Theme, string>> = { corgi: 'https://playgama.com/game/corgi-commando' };

/**
 * Theme `theme`'s catalog page with `code` as its payload; none in the sandbox (offline, so no weekly), a
 * local preview or without a catalog page.
 */
export function catalogInvite(theme: Theme, platformId: string | null, code: string): string | null {
  const page = CATALOG[theme];
  return page && platformId === 'playgama' ? `${page}?payload=${encodeURIComponent(code)}` : null;
}

export class PlaygamaPlatform extends WebPlatform {
  override readonly host: Host;
  readonly covered = true;
  override readonly storage: KeyValueStore;
  override readonly portal: Portal;
  override readonly ads: Ads;
  override readonly banner: Banner = NO_BANNER;
  /** A card's picture stays in the game: Playgama's iframe may neither download nor share a file; its link is copied. */
  override readonly shareImage = undefined;
  override readonly downloadImage = undefined;
  override readonly audio: AudioHost | null;
  readonly analytics?: HostAnalytics;
  readonly boards?: HostBoards;
  readonly backendBlocked: boolean;
  /** Where a portal launch plays (deviceFields), for the boot's own events; null on a preview or the QA tool. */
  private readonly where: Record<string, PropValue> | null = null;
  /** The last boot step reached, which `bootFailed` names. */
  private booted = 'script';

  private constructor(private readonly bridge: PlaygamaBridge, private readonly saves: BridgeStore | null) {
    super();
    const id = bridge.platformId();
    // a local preview reports to the backend as web, like every other test install
    this.host = id && !TEST_PLATFORMS.has(id) ? 'playgama' : 'web';
    // the sandbox's CSP admits Playgama's own hosts only; the catalog may differ, so it stays online
    this.backendBlocked = id === SANDBOX;
    this.boards = bridge.isReady() ? bridgeBoards(bridge) : undefined;
    this.storage = new SafeStore(saves ?? browserStorage());
    this.portal = !bridge.isReady() ? NO_PORTAL : {
      ...NO_PORTAL,
      loaded: () => bridge.send('game_ready'),
      gameplayStart: () => bridge.send('gameplay_started'),
      gameplayStop: () => bridge.send('gameplay_stopped'),
      celebrate: () => bridge.send('player_got_achievement'),
    };
    // the browser's audio, plus the platform's own sound switch (it also turns off for ads)
    const web = webAudioHost();
    this.audio = web && { ...web, onHostMute: (cb) => bridge.onMute(cb) };
    // only from the portal itself: a local preview and the QA tool stay out of the game's numbers
    if (this.host === 'playgama') {
      const device = (this.where = deviceFields(navigator.userAgent, navigator.maxTouchPoints || 0, bridge.deviceType()));
      this.analytics = bridgeAnalytics(bridge, __HK_BUILD__, (cb) => this.onHide(cb), device, () => this.attention());
    }
    const rewardedOk = async () => bridge.rewardedSupported() && !(await bridge.hasAdblock());
    this.ads = {
      rewardedAvailable: rewardedOk,
      rewarded: (started) => bridge.rewarded(started),
      midgame: (started) => bridge.interstitial(started),
      adFree: () => false,
    };
  }

  /**
   * A boot step as boot.ts reaches it (BootOptions.stage), to Playgama's telemetry from a portal launch: the
   * launches that never get ready say how far they got. Before the save is read, so a player who turned
   * sharing off sends these anonymous steps too, as Bridge's own telemetry runs then.
   */
  bootStep(stage: string, ms = performance.now()): void {
    this.booted = stage;
    const step = bootStepEvent(stage, ms);
    if (this.where && step) this.bridge.track(step[0], { ...step[1], ...this.where });
  }

  /** The boot threw: `boot_failed` names the last step it reached (the error itself Bridge reports on its own). */
  bootFailed(ms = performance.now()): void {
    if (this.where) this.bridge.track('boot_failed', { step_id: this.booted, ms: Math.round(ms), ...this.where });
  }

  /** The platform's pause counts as going to the background too. */
  override onHide(cb: () => void): void {
    // what the callback saves goes to Bridge now: a page on its way out may get no next tick
    const hide = () => {
      cb();
      this.saves?.flush();
    };
    super.onHide(hide);
    this.bridge.onPause((paused) => paused && hide());
  }

  /** Through Bridge first: the catalog's iframe may withhold the browser's clipboard. */
  override async copyText(text: string): Promise<boolean> {
    return (await this.bridge.copy(text)) || super.copyText(text);
  }

  override inviteLink(code: string): string | null {
    return catalogInvite(THEME, this.bridge.platformId(), code);
  }

  /** The catalog page with the card's payload, where the game has one there. */
  override cardLink(): string | null {
    return catalogInvite(THEME, this.bridge.platformId(), CARD_PAYLOAD);
  }

  override invitedWith(): string | null {
    const payload = this.bridge.payload();
    return payload === CARD_PAYLOAD ? null : payload;
  }

  /** The platform's language first, then the browser's. */
  override languages(): string[] {
    const lang = this.bridge.language();
    return lang ? [lang, ...super.languages()] : super.languages();
  }

  override async probe(): Promise<DeviceInfo> {
    const info = await super.probe();
    return portalDevice(info, this.bridge.deviceType());
  }

  /** Which platform Bridge found and its version, and a launch from a share card, for the `session` event. */
  sessionProps(): Record<string, PropValue> {
    return { sdk: `${this.bridge.platformId() ?? 'none'}/${this.bridge.version() ?? '?'}`,
      ...(this.bridge.payload() === CARD_PAYLOAD ? { via: 'card' } : {}) };
  }

  static async create(bridge = new PlaygamaBridge()): Promise<PlaygamaPlatform> {
    const ok = await bridge.init();
    const store = ok ? await BridgeStore.create(bridge, KEYS) : null;
    console.info(`[holy-kicker] Playgama Bridge: ${ok ? bridge.platformId() : 'unavailable'}, save: ${store ? 'bridge' : 'localStorage'}`);
    return new PlaygamaPlatform(bridge, store);
  }
}
