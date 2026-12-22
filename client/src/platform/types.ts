import type { Application } from 'pixi.js';
import type { EventName, Host, PropValue, RunEntry } from '@hk/protocol';
import type { MusicDeck } from '../audio/music';
import type { DragStick, Vec2 } from '../game/dragStick';
import type { HoverPointer } from '../game/hoverSteer';
import type { InputHub } from '../game/input/inputHub';
import type { Battery, DeviceInfo } from '../game/quality';
import type { SaveData } from '../meta/save';
import type { KeyValueStore } from '../meta/saveStore';

// What the game needs from each host (web browser, CrazyGames, WeChat mini-game).
// Screen coordinates everywhere are logical pixels, the same units as app.screen.
export interface Platform {
  /** Which host this is, as the backend names it (analytics, leaderboard runs). */
  readonly host: Host;
  /** What the host says about the device before any GL context exists (gpu stays ''). */
  probe(): Promise<DeviceInfo>;
  /** MSAA is fixed for the context's lifetime, so it is chosen here. */
  createApp(msaa: boolean): Promise<Application>;
  /**
   * The canvas's full density now, where it can change after launch (browser zoom, the window moved to
   * another screen): the web hosts; unset where createApp's density holds.
   */
  density?(): number;
  /** Route touches (and on web, mouse drags) into the stick. Called once. */
  bindStick(app: Application, stick: DragStick): void;
  /**
   * A desktop mouse hovering over the canvas, which steers the hero when nothing else does (bindStick feeds
   * it); unset on touch-only hosts.
   */
  readonly hover?: HoverPointer;
  /** Extra movement source such as the keyboard; a zero vector when idle. */
  readKeys(): Vec2;
  /**
   * The keyboard and the gamepad with the player's bindings, which readKeys and onKey read from; unset where
   * there are neither (WeChat).
   */
  readonly input?: InputHub;
  /** Calls `cb` on every key that goes down, until the returned function is called. */
  onKey?(cb: (code: string, repeat: boolean) => void): () => void;
  /** Whether key presses reach the game now (a portal's iframe keeps them until a click in it); unset where they always do. */
  keysReach?(): boolean;
  /**
   * The keys stopped reaching a player who plays by them, with the game still on screen (a click on the portal's
   * page beside the game, or in another window); unset where they always do.
   */
  onKeysLost?(cb: () => void): void;
  /**
   * The host lays a page of its own over the game as it opens (Playgama's consent dialog) and says nothing when it
   * goes, so a first run waits for a finger, the mouse, a key or a pad (ui/shell/run/startHold.ts); unset elsewhere.
   */
  readonly covered?: boolean;
  /**
   * Since launch: whether the game ever had the keys (`focus`), whether any key or pointer went down in it
   * (`input`) and whether a mouse moved over it (`hover`); unset where the keys always reach it.
   */
  attention?(): Attention;
  /**
   * Whether a run on a sideways screen plays in landscape (viewport.ts wideScreen): the web hosts; unset
   * where the game stays portrait (WeChat, the iOS app).
   */
  readonly sideways?: boolean;
  /** A short buzz, `strong` for a hit; unset where the device has none (desktops, iOS's web view). */
  vibrate?(strong: boolean): void;
  /** Reads a text file shipped with the game (relative path, as for textures). */
  readText(path: string): Promise<string>;
  /** Reads a binary file shipped with the game (the sound samples). */
  readBinary(path: string): Promise<ArrayBuffer>;
  /**
   * Makes a chapter's art pack readable (art/<name>/): a WeChat subpackage is fetched first,
   * since the main package is capped at 4 MB; on the web the files are always there.
   */
  loadPack(name: string): Promise<void>;
  /** Makes a font file shipped with the game (relative path) drawable on the canvas; resolves
   *  to the family name to ask for, or null where it could not be loaded. */
  loadFont(path: string, family: string): Promise<string | null>;
  /** Where the save and the settings live. Never throws (wrap in SafeStore). */
  readonly storage: KeyValueStore;
  /** The player's languages, most preferred first (BCP 47 tags or WeChat's 'zh_CN'). */
  languages(): string[];
  /** Screen bands at the top and bottom the UI must keep clear (status bar, notch, WeChat's
   *  menu capsule, the home indicator), in the same units as app.screen. */
  safeInsets(): Insets;
  /** The game went to the background (tab hidden, app switched, a call came in). */
  onHide(cb: () => void): void;
  /** The host warns that the game uses too much memory (WeChat; `level` 5, 10 or 15 on Android, 0
   *  when not given); unset where the host has no such warning. */
  onMemoryWarning?(cb: (level: number) => void): void;
  /** Uncaught errors and unhandled rejections the host reports itself, where the game has no
   *  `window` to hear them on (WeChat's wx.onError and wx.onUnhandledRejection); unset elsewhere. */
  onScriptError?(cb: (err: unknown, stack?: string) => void): void;
  /** The battery now and whenever it changes; never called where the host cannot tell. */
  onBattery(cb: (b: Battery) => void): void;
  readonly portal: Portal;
  readonly ads: Ads;
  /** The lobby's banner ad; NO_BANNER where the host has none. */
  readonly banner: Banner;
  /** The ad network's own privacy choices; NO_AD_PRIVACY where the host has none. */
  readonly adPrivacy: AdPrivacy;
  /** The ad-free card's in-app purchase; null on every host but iOS (CrazyGames forbids in-app
   *  purchases, and App Review forbids pointing anywhere else to pay). */
  readonly store: Store | null;
  /** Sound output; null where the host has none (the game then runs silent). */
  readonly audio: AudioHost | null;
  /** Asks the player to write something (a problem report) in the host's own text box; null when cancelled. */
  askText(o: TextAsk): Promise<string | null>;
  /** One line naming the device for a problem report: the user agent, or the phone's model and system. */
  device(): string;
  /** The player's country (ISO 3166 alpha-2, e.g. 'DE') where the host knows it, else null. */
  country(): string | null;
  /** Opens a web page (the privacy policy) in a new tab; a no-op where the host has no browser. */
  openUrl(url: string): void;
  /** Puts `text` on the clipboard, from a tap; false when the host refused. Unset where there is none. */
  copyText?(text: string): Promise<boolean>;
  /**
   * The address that opens this game with a friend's weekly invite code (meta/invite.ts) handed in; null
   * where the host has none (a portal's own page we cannot name, the iOS app).
   */
  inviteLink?(code: string): string | null;
  /**
   * Hands a run's share card (ui/share/) to the system's share sheet with `text`; unset where the host has
   * none that takes a picture. Resolves false when the player closed it.
   */
  shareImage?(png: Blob, name: string, text: string): Promise<boolean>;
  /** Saves a run's share card as a file; unset where the host cannot (an app, a mini-game). */
  downloadImage?(png: Blob, name: string): Promise<boolean>;
  /** The address a share card names and its link copies (the game's page, marked as from a card); null where the host has none. */
  cardLink?(): string | null;
  /** The invite code this launch was opened with, if any. */
  invitedWith?(): string | null;
  /** What the host itself says about this launch, added to the `session` event (CrazyGames: how its SDK started). */
  sessionProps?(): Record<string, PropValue>;
  /** The host's own analytics, fed beside the backend; unset where the host has none. */
  readonly analytics?: HostAnalytics;
  /** The host's page lets no request reach the game's backend (Playgama's sandbox, by its CSP): the
   *  game then plays offline there, the privacy answer still governing the host's own analytics. */
  readonly backendBlocked?: boolean;
  /** The host's own leaderboards, beside the backend's (Playgama's, through Bridge); unset where it has none. */
  readonly boards?: HostBoards;
  /** Local notifications (the iOS app's reminders, meta/reminders.ts); unset where the host has none. */
  readonly notify?: Notifier;
  /** A newer web layer the player can be asked to take (the iOS app's hot updates); unset elsewhere. */
  readonly updates?: AppUpdates;
  /** The host's own game service (the iOS app's Game Center and rating prompt); unset elsewhere. */
  readonly gameService?: GameService;
}

/** A host's game service: leaderboards and achievements read from the save, and the store's rating prompt. */
export interface GameService {
  /** The save as it was just committed; the service sends what moved since it last did. */
  saved(save: SaveData): void;
  /** A moment of success (a chapter's first clear): the host may ask the player to rate the game. */
  askReview(): void;
}

/** A host's own leaderboards, fed beside the backend's. */
export interface HostBoards {
  /** Puts a ranked run of weekly challenge `id` ('w2026-45') on the host's weekly board; never throws. */
  weekly(id: string, run: Pick<RunEntry, 'won' | 'wave' | 'tenths'>): void;
}

/** A host's analytics (Playgama's telemetry, through Bridge). */
export interface HostAnalytics {
  /** False once the player turned sharing off (Backend.setSharing); a held answer still sends. */
  share(on: boolean): void;
  /** Every event the backend tracks, as it is tracked, unless sharing is off. */
  event(e: EventName, p?: Record<string, PropValue>): void;
  /** One battle frame's length in ms (the lobby, pauses and card choices left out). */
  frame(ms: number): void;
  /** The install's experiment arms (protocol EXP_TAG, '' for none), for the events after it. */
  tag?(exp: string): void;
}

/** The text box's wording, already translated, and the longest text it takes. */
export interface TextAsk {
  title: string;
  prompt: string;
  placeholder: string;
  send: string;
  cancel: string;
  max: number;
  /** One short line that Enter sends (a gift code); a tall box where Enter breaks the line otherwise. */
  line?: boolean;
}

/** Whether the player could reach the game and tried to (Platform.attention). */
export interface Attention {
  focus: boolean;
  input: boolean;
  /** A mouse moved over the game with no button held (hover steering); not counted in `input`. */
  hover: boolean;
}

export interface Insets {
  top: number;
  bottom: number;
}

/** What the sound effects need from a host. */
export interface AudioHost {
  /** A new Web Audio context, or null without one. Called once, from a gesture. */
  context(): AudioContext | null;
  /** A user gesture that may start audio (browsers keep a context suspended until one). */
  onGesture(cb: () => void): void;
  /** The game went to the background (false) or came back (true). */
  onFocus(cb: (focused: boolean) => void): void;
  /** The portal muted or unmuted the game from its own controls. */
  onHostMute(cb: (muted: boolean) => void): void;
  /** Another app's music started (true) or stopped (false), where the host can tell (iOS's
   *  secondary-audio hint); the game's music makes way for it. */
  onOtherAudio?(cb: (playing: boolean) => void): void;
  /** Two streaming players for the music (audio/music.ts), or null where the host cannot
   *  stream; `ctx` is the effects' context, which the web decks play through. */
  musicDecks(ctx: AudioContext): [MusicDeck, MusicDeck] | null;
}

/** The host's session hooks; every method is a no-op where the host has none. */
export interface Portal {
  /** Boot has finished loading what the first screen needs. */
  loaded(): void;
  /** The player is playing (a run, not a menu or a pause). */
  gameplayStart(): void;
  gameplayStop(): void;
  /** A real achievement, e.g. a chapter clear. */
  celebrate(): void;
  /** The signed-in portal user's name, null for a guest or a host without accounts. */
  userName(): string | null;
  /** Whether players here have portal accounts: then a guest stays off the boards. */
  accounts(): boolean;
  /** Whether a tap can sign the player in now (Game Center's sheet on iOS). */
  canSignIn(): boolean;
  /** Signs the player in; the new name arrives through the host's account change. */
  signIn(): void;
}

/**
 * Ads (docs/economy.md "Ads and monetization"). Only called outside gameplay, so the game is
 * already stopped while one plays. `started` runs when the ad is actually on screen (an unfilled
 * request never calls it): the shell mutes the sound from then until the ad is over, as
 * CrazyGames asks (Sound.muteDuring).
 */
export interface Ads {
  /** Whether to offer a rewarded ad at all: false with an adblocker or no ad host, and then
   *  the offer is hidden rather than shown disabled. */
  rewardedAvailable(): Promise<boolean>;
  /** Plays a rewarded ad; true only when it finished and the reward may be paid. */
  rewarded(started?: () => void): Promise<boolean>;
  /** An interstitial at a natural break; resolves when it is over or was not shown. */
  midgame(started?: () => void): Promise<void>;
  /** Rewards pay at once with no ad (iOS's ad-free card, CrazyGames' Basic Launch), so offers
   *  lose the video badge and a paid one is tracked as free. */
  adFree(): boolean;
}

/**
 * The one purchase, the ad-free card (docs/ios.md "The ad-free card"): StoreKit through the iOS
 * shell. Ownership is the store's; the last answer is kept, so an offline launch already knows.
 */
export interface Store {
  /** The card's price as the storefront writes it ('US$3.99', '3,99 €'); null while the store
   *  has not answered, or cannot sell it (offline, purchases blocked). */
  price(): string | null;
  owned(): boolean;
  /** Apple's purchase sheet, from a tap; 'pending' while Ask to Buy waits for a parent. */
  buy(): Promise<BuyOutcome>;
  /** Restore purchases, from a tap: whether the card was found. */
  restore(): Promise<RestoreOutcome>;
}

/** Hot updates of the game itself (docs/ios.md "Hot updates"), offered from the lobby (ui/panels/updatePrompt.ts). */
export interface AppUpdates {
  /** The update this device wants, or null: none, offline, or the manifest unreadable. Never throws. */
  check(): Promise<UpdateOffer | null>;
}

export interface UpdateOffer {
  readonly version: string;
  /** Downloads it, reporting 0..1, then restarts the game into it. Rejects when that fails. */
  install(progress: (f: number) => void): Promise<void>;
}

/**
 * Local notifications booked on the device (docs/ios.md "Reminders"). The permission is the
 * system's: 'unknown' until asked, and asked only from a tap of the player's.
 */
export interface Notifier {
  status(): 'unknown' | 'on' | 'off';
  /** The system's permission sheet, from a tap; resolves with the answer. */
  ask(): Promise<'on' | 'off'>;
  /** Books one at `at` (ms since 1970), replacing the one with the same id; ignored unless on. */
  schedule(id: string, at: number, title: string, body: string): void;
  cancel(id: string): void;
}

export type BuyOutcome = 'owned' | 'cancelled' | 'pending' | 'failed';
export type RestoreOutcome = 'owned' | 'none' | 'cancelled' | 'failed';

/**
 * The ad network's consent form, offered again from settings where the law asks for it (Google's
 * privacy options in the EEA/UK, on iOS). Separate from our own play-data choice (net/privacyChoice.ts).
 */
export interface AdPrivacy {
  /** Whether settings should show the button. */
  offered(): boolean;
  open(): void;
}

export const NO_AD_PRIVACY: AdPrivacy = { offered: () => false, open() {} };

/**
 * A banner ad in a band along the bottom of the screen, under the UI rather than over it: the
 * shell keeps `height` clear like a safe-area inset while the banner is up. Only the lobby
 * shows one (CrazyGames: never in gameplay, only on screens open 5 s or more).
 */
export interface Banner {
  /** The band's height in app.screen units. */
  readonly height: number;
  /** Puts the banner up; resolves whether it is up (false with an adblocker or no ad host). */
  show(): Promise<boolean>;
  /** Takes it down and clears it. */
  hide(): void;
}

export const NO_BANNER: Banner = {
  height: 0,
  show: async () => false,
  hide() {},
};

/** For hosts without a portal. */
export const NO_PORTAL: Portal = {
  loaded() {},
  gameplayStart() {},
  gameplayStop() {},
  celebrate() {},
  userName: () => null,
  accounts: () => false,
  canSignIn: () => false,
  signIn() {},
};

/** For hosts without ads: rewarded offers are hidden. */
export const NO_ADS: Ads = {
  rewardedAvailable: async () => false,
  rewarded: async () => false,
  midgame: async () => {},
  adFree: () => false,
};

/** Dev stand-in (?store=fake): the ad-free card at a made-up price; a buy takes a moment and
 *  always goes through (for this page load), a restore finds nothing. */
export function fakeStore(): Store {
  let owned = false;
  const later = <T>(value: () => T) => new Promise<T>((r) => setTimeout(() => r(value()), 800));
  return {
    price: () => 'US$3.99',
    owned: () => owned,
    buy: () => later(() => ((owned = true), 'owned' as const)),
    restore: () => later(() => (owned ? 'owned' : 'none')),
  };
}

/** Dev stand-in (?notify=fake): the iOS reminders, whose sheet says yes after a moment and whose
 *  bookings go to the console. */
export function fakeNotifier(): Notifier {
  let status: 'unknown' | 'on' | 'off' = 'unknown';
  return {
    status: () => status,
    ask: () => new Promise((r) => setTimeout(() => r(status = 'on'), 400)),
    schedule: (id, at, title, body) => console.info('reminder', id, new Date(at).toString(), title, body),
    cancel: (id) => console.info('reminder off', id),
  };
}

/** Dev stand-in (?ads=fake): every ad "plays" for a moment and succeeds, so the reward and
 *  interstitial flows can be exercised without a portal. */
export const FAKE_ADS: Ads = {
  rewardedAvailable: async () => true,
  rewarded: (started) => {
    started?.();
    return new Promise((r) => setTimeout(() => r(true), 800));
  },
  midgame: (started) => {
    started?.();
    return new Promise((r) => setTimeout(r, 400));
  },
  adFree: () => false,
};

/** Dev stand-in (?ota=fake, ?ota=fail): an update on every check whose download takes a few
 *  seconds and then reloads the page, or stops at 60% and fails. */
export function fakeUpdates(fail: boolean): AppUpdates {
  const install = (progress: (f: number) => void) => new Promise<void>((resolve, reject) => {
    let f = 0;
    const step = setInterval(() => {
      f = Math.min(1, f + 0.04);
      progress(f);
      if (fail && f >= 0.6) {
        clearInterval(step);
        reject(new Error('fake download failed'));
      } else if (f >= 1) {
        clearInterval(step);
        setTimeout(() => {
          resolve();
          location.reload();
        }, 600);
      }
    }, 120);
  });
  return { check: () => new Promise((r) => setTimeout(() => r({ version: '9.9.9.1', install }), 500)) };
}
