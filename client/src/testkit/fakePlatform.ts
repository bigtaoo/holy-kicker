/**
 * A Platform for headless tests: the save in memory, files from `client/public` (or the corgi's
 * art), no ads, portal or banner unless asked for, and every host call a test may care about
 * recorded in `calls`.
 */
import type { DragStick } from '../game/dragStick';
import type { HoverPointer } from '../game/hoverSteer';
import { InputHub } from '../game/input/inputHub';
import { MemoryStore } from '../meta/saveStore';
import { fakeApp, readPublicText } from './headless';
import { NO_AD_PRIVACY, NO_ADS, NO_BANNER, NO_PORTAL, type Ads, type AppUpdates, type Banner, type Notifier, type Platform, type Portal,
  type Store } from '../platform/types';

export interface FakeHost {
  ads?: Ads;
  portal?: Portal;
  banner?: Banner;
  store?: Store | null;
  languages?: string[];
  country?: string | null;
  /** The iOS app's reminders and hot updates (testkit/iosHost.ts). */
  notify?: Notifier;
  updates?: AppUpdates;
  /** The phone can buzz: each buzz is recorded in `calls` as `vibrate` or `vibrate strong`. */
  vibrate?: boolean;
  /** Whether the keys reach the game now (a portal's iframe before a click: false); always, when left out. */
  keysReach?: () => boolean;
  /** A portal that opens with its own page over the game (Platform.covered). */
  covered?: boolean;
  /** A desktop mouse over the canvas, which steers once moved (Platform.hover). */
  hover?: HoverPointer;
  /** A web host, where a sideways screen plays in landscape (Platform.sideways). */
  sideways?: boolean;
  /** A host that makes weekly invite links (https://game.test/?w=<code>) and copies: each copy is recorded in `calls` as `copy <text>`. */
  links?: boolean;
  /**
   * A browser that shares and saves pictures (the share card): each is recorded in `calls` as `share <file>
   * <text>` or `save <file>`; with `links`, the card's link is https://game.test/?from=card.
   */
  share?: boolean;
  /** The invite code the game was opened with. */
  invitedWith?: string;
}

/** `finger()` is the stick the shell bound its touches to. */
export type FakePlatform = Platform & { input: InputHub; calls: string[]; finger(): DragStick; hide(): void; loseKeys(): void;
  press(code: string, repeat?: boolean): void };

export function fakePlatform(host: FakeHost = {}, storage = new MemoryStore()): FakePlatform {
  const calls: string[] = [];
  const hides: (() => void)[] = [];
  const keysLost: (() => void)[] = [];
  // the keys and a pad go through the web hosts' hub; press() is a key going down and up again
  // (a test holds a key with input.keyDown and drives a pad with input.padFrame)
  const input = new InputHub();
  let stick: DragStick | null = null;
  return {
    finger: () => stick!,
    calls,
    hide: () => hides.forEach((cb) => cb()),
    loseKeys: () => keysLost.forEach((cb) => cb()),
    press: (code, repeat = false) => {
      input.keyDown(code, repeat);
      input.keyUp(code);
    },
    input,
    onKey: (cb) => input.onKey(cb),
    host: 'web',
    probe: async () => ({ mobile: true, tablet: false, memory: 4, cores: 4, gpu: 'headless' }) as never,
    createApp: async () => fakeApp(),
    bindStick: (_app, s) => void (stick = s),
    readKeys: () => input.move(),
    ...(host.keysReach && { keysReach: host.keysReach }),
    ...(host.covered && { covered: true }),
    ...(host.hover && { hover: host.hover }),
    ...(host.sideways && { sideways: true }),
    readText: async (path) => readPublicText(path),
    readBinary: async (path) => {
      const b = Buffer.from(readPublicText(path), 'binary');
      return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    },
    loadPack: async () => {},
    loadFont: async () => null,
    storage,
    languages: () => host.languages ?? ['en'],
    safeInsets: () => ({ top: 0, bottom: 0 }),
    onHide: (cb) => void hides.push(cb),
    onKeysLost: (cb) => void keysLost.push(cb),
    onBattery() {},
    portal: host.portal ?? NO_PORTAL,
    ads: host.ads ?? NO_ADS,
    banner: host.banner ?? NO_BANNER,
    adPrivacy: NO_AD_PRIVACY,
    store: host.store ?? null,
    audio: null,
    askText: async () => null,
    device: () => 'headless',
    country: () => host.country ?? null,
    openUrl: (url) => void calls.push(`open ${url}`),
    ...(host.notify && { notify: host.notify }),
    ...(host.updates && { updates: host.updates }),
    ...(host.links && {
      inviteLink: (code: string) => `https://game.test/?w=${code}`,
      copyText: async (text: string) => (calls.push(`copy ${text}`), true),
    }),
    ...(host.share && {
      shareImage: async (png: Blob, name: string, text: string) => (calls.push(`share ${name} ${text}`), png.size > 0),
      downloadImage: async (png: Blob, name: string) => (calls.push(`save ${name}`), png.size > 0),
    }),
    ...(host.links && host.share && { cardLink: () => 'https://game.test/?from=card' }),
    ...(host.invitedWith && { invitedWith: () => host.invitedWith! }),
    ...(host.vibrate && { vibrate: (strong: boolean) => void calls.push(strong ? 'vibrate strong' : 'vibrate') }),
  };
}
