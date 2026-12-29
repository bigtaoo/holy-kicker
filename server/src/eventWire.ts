import type { Game } from './game';
import type { Host } from './protocol';

// The analytics events and the load beacons on the wire (server/README.md, docs/events.md),
// re-exported by protocol.ts so the client reads them as @hk/protocol. The perf and anomaly events'
// props are in perfWire.ts, the run's shape and the experiments' fields in runWire.ts.

/** The kind of device a `session` event names in `device`. */
export const DEVICES = ['desktop', 'mobile', 'tablet'] as const;
export type Device = (typeof DEVICES)[number];

/**
 * Analytics event names. `session` opens a play session; `run_start` / `run_end` bracket a
 * chapter run; `tutorial` a first-run hint step reached; `buy` a lobby purchase; `ad` a
 * rewarded ad watched to the end; `claim` a daily task, achievement or patrol paid out; `share`
 * the host's share sheet answered (WeChat: the player picked a forward); `leave` the game going to
 * the background (tab hidden, app switched), the last one of a day being where the player stopped;
 * `iap` an in-app purchase or restore answered (iOS, the ad-free card); `alive` a minute of a run
 * on screen, so a run whose page died with no `leave` (a crash, a killed tab, a switched-off
 * computer) still shows how far it got; `run_resume` a run kept from an earlier launch picked up
 * again (meta/resume.ts), which sends no `run_start`, so its `run_end` has a start in this session.
 *
 * `session` has `runs`, `level`, `device` (DEVICES), `langs` (the host's language list), `navLangs` (the
 * browser's), `mem`, `cores` and `gpu` (SessionDeviceProps) and on CrazyGames `sdk` (the SDK's environment
 * and how init ended: `crazygames/ok`, `disabled/timeout`, `disabled/noscript`), `sdkMs` (init's
 * milliseconds), `basic` (ads held for Basic Launch) and `app` (the SDK's applicationType: `web`,
 * `google_play_store` and `apple_store` for CrazyGames' own apps, `pwa`). `buy` has `item` (`chest` with
 * `kind`, `patrol` with `pay`, `monk` with `monk`, `dye` with `monk`
 * and `dye`, `train` with `node`, `merge` with `n` merges, `lamp` with `n`, the lamp lit, and `title` and
 * `dye` when it earns one) and `spent` (copper for training, merges, cloth dyes and lamps, jade otherwise),
 * and `from: 'results'`
 * when the results' "Power up and play again" bought it. `ad` has `at` (`lobby`, `revive` or
 * `double`) and `free` when the ad-free card paid the reward with no ad. `claim` has `what` (`task`
 * with `task` and its `kind`, `bonus`, `goal` (a weekly goal) with `goal` and its `kind`, `weekBonus` (the
 * week's chest), `merit` (every merit path step reached), `achievement` with `goal` and `all` from Claim all,
 * `patrol` with `hours`, `back` (a return gift) with `n` and `tier`, `event` (lantern steps) with `event` and
 * `steps`, `code` (a gift code) with `code`, its id
 * and `double`). Chests and patrols also carry their haul: `copper`, `jade` and `drops`. `share`
 * has `to` (`chat` or `moments`; `link` a weekly's "challenge a friend" link copied, with `ok`) and
 * `from` (`lobby`, `run` or `results`, where the player was; `weekly` for a link). `session` has
 * `invite` (the week id) when the game was opened from a friend's weekly link.
 * `tutorial` has `step` (`move` as the run starts, then `auto`, `gems` and `done` once the hints
 * are over) and `secs` (seconds on screen since the run began, the pause panel left out); builds
 * before it sent a bare `tutorial` when done. `title` is sent as a new save's title screen shows.
 * `leave` has `place` (`lobby`, `run`, `results`, `title` or `other`), `secs` (seconds on screen since
 * the previous `leave`) and, in the lobby, `tab` (the tab on screen, `play`, `gear`, …); in a run, `chapter`,
 * `wave`, the hero's `level`, the run's `kills`,
 * `card` (a level-up choice was open) and on the first run `tutorial` (the hint step reached) and, in a
 * browser, `focus` (the game ever had the keys since launch) and `input` (any key or click reached it).
 * `run_end` on a lost run has `cause`, what felled the hero (`crowd`, `touch`, `charge`, `slam`,
 * `emerge`, `bullet`, `zone`, or `level` when under-levelled for the wave). `alive` has what a `leave` in a run has
 * (`chapter`, `wave`, `level`, `kills`, `card`, `tutorial`). `run_resume` has `chapter`, `hard` and
 * `wave`. A season trial run's `run_start`, `run_resume` and `run_end` also have `trial`, true. `run_end`
 * also has the final build, how the run was moved through (RUN_BUILD), `dealt` and `felled`
 * (each source's damage share and kills, `relic41,talisman22`) and the card actions used (docs/content.md).
 * A daily challenge run's `run_start` and `run_end` also have `challenge`, the
 * challenge's id (`d20261019`). A run started with a technique (docs/mastery.md) has `technique`
 * on its `run_start`, the spell's id; one with a relic form (docs/mastery.md Part 2) has `form`, 1 or 2;
 * one with inscriptions set in the gear has `inscriptions`, their ids joined by commas (`palm,wrath`). `iap` has `what` (`buy` or
 * `restore`), `item` (`adfree`) and `outcome` (`owned`, `cancelled`, `pending` or `failed`, and
 * `none` for a restore that found nothing).
 *
 * `perf` is a frame-rate snapshot of the battle so far (see PerfProps); `anomaly` one thing gone
 * wrong on the device, sent as it happens (see AnomalyProps). `offer` (a rewarded ad offered), the
 * interstitial `ad` and the runs' `waves` are in runWire.ts.
 *
 * A stage run's events (docs/yard-design.md; stageWire.ts holds the shapes): its `run_start`, `run_resume`,
 * `run_end`, `leave`, `alive` and `perf` name the `stage` (1 to 5) beside `chapter` and `hard`, and its
 * `run_end` how far it came, `yards` (cleared, 0 to 4) and `doors` (the signs taken, `coin,elite,sutra`).
 * `door` is one door walked through: `chapter`, `hard`, `stage`, `yard` (the one it leaves, 1 to 3), `signs`
 * (all that stood there, `coin,elite`) and `took` (the one taken). The hall's door has no sign and sends none.
 */

export const EVENT_NAMES = ['session', 'run_start', 'run_end', 'tutorial', 'buy', 'ad', 'claim', 'share', 'leave', 'iap', 'perf', 'anomaly',
  'alive', 'run_resume', 'offer', 'title', 'door'] as const;
export type EventName = (typeof EVENT_NAMES)[number];

/**
 * A dye's `buy` `spent` is its copper price when at least this, else its jade price: every copper
 * price is at least this and every jade price under it (client dyes.test.ts holds balance.json to it),
 * so the dashboard tells the two apart without the event naming its currency.
 */
export const DYE_COPPER_FROM = 10_000;

export type PropValue = string | number | boolean;

export interface ClientEvent {
  e: EventName;
  /** Client clock, ms since the epoch (the server keeps its own receive time too). */
  t: number;
  /**
   * The event's number in its launch (1, 2, ...): a batch the server kept but whose reply never
   * arrived is sent again, and the server keeps each (session, n) once. Old builds send none.
   */
  n?: number;
  p?: Record<string, PropValue>;
}

export interface EventBatch {
  /** A random id kept by the install for good (not tied to any account). */
  install: string;
  /** A random id per launch. */
  session: string;
  host: Host;
  build: string;
  locale: string;
  /** The game sending (game.ts); none from builds before the corgi, which were all Holy Kicker. */
  game?: Game;
  /** The experiments the install is in (runWire.ts EXP_TAG: `first20:short`); none when in none, or from older builds. */
  exp?: string;
  /** The player marked the install as a tester (settings, the version tapped 7 times): the dashboard leaves it out. */
  tester?: true;
  events: ClientEvent[];
}

/**
 * Anonymous load checkpoints (GET /v1/beacon?h=<host>&s=<step>&b=<build>, and `&g=<game>` from a game but the first): `open_*` from the
 * portal page's inline script before anything else downloads, `loaded_*` once the game's first
 * screen is up; `touch` is a coarse pointer (phones and tablets). They carry no install id and go
 * whatever the privacy answer, so they count every launch: the share that never got past loading.
 * `quit_*` is sent by the same inline script when the page is hidden or left while still loading
 * (one that comes back and loads counts in `loaded_*` too). `script_*` and `art_*` go with
 * `loaded_*`, timing the phases of the same load: the game's script running (downloaded, parsed and
 * the portal's SDK up) and the first screen's art in (downloaded and decoded). All but `open_*`
 * carry `&ms=`, the time since the page opened, counted in LOAD_SECONDS buckets.
 */
export const BEACONS = [
  'open_desktop',
  'open_touch',
  'loaded_desktop',
  'loaded_touch',
  'quit_desktop',
  'quit_touch',
  'script_desktop',
  'script_touch',
  'art_desktop',
  'art_touch',
] as const;
export type Beacon = (typeof BEACONS)[number];

/** Upper bounds (seconds) of the load-time buckets; anything longer is `LOAD_OVER`. */
export const LOAD_SECONDS = [1, 2, 3, 5, 8, 13, 20, 30, 60] as const;
export const LOAD_OVER = '60+';

/** The bucket a load time of `ms` falls in: the first bound it is under, as a string ('3' is 2 to 3 s). */
export function loadBucket(ms: number): string {
  const bound = LOAD_SECONDS.find((s) => ms < s * 1000);
  return bound === undefined ? LOAD_OVER : String(bound);
}
