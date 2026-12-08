// The wire format between the game and its backend (server/README.md): analytics batches,
// leaderboard runs and problem reports. Shared as source by the client (`@hk/protocol`) and the server, so both
// sides agree on names and limits. Pure: no Node or browser APIs.

import { boardSuffix, type Game } from './game';

/** Hosts the game ships on. */
export const HOSTS = ['web', 'crazygames', 'poki', 'playgama', 'gamedistribution', 'wechat', 'ios'] as const;
export type Host = (typeof HOSTS)[number];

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
 * `session` has `runs`, `level`, `device` (DEVICES), `langs` (the host's language list), `navLangs` (the browser's), `mem`, `cores` and `gpu` (SessionDeviceProps) and on CrazyGames `sdk` (the SDK's environment and how init ended: `crazygames/ok`, `disabled/timeout`, `disabled/noscript`), `sdkMs` (init's milliseconds), `basic` (ads held for Basic Launch) and `app` (the SDK's applicationType: `web`, `google_play_store` and `apple_store` for CrazyGames' own apps, `pwa`). `buy` has `item` (`chest` with `kind`, `patrol` with `pay`, `monk` with `monk`, `dye` with `monk`
 * and `dye`, `train` with `node`, `merge` with `n` merges) and `spent` (copper for training, merges and cloth dyes, jade otherwise), and `from: 'results'`
 * when the results' "Power up and play again" bought it. `ad` has `at` (`lobby`, `revive` or
 * `double`) and `free` when the ad-free card paid the reward with no ad. `claim` has `what` (`task`
 * with `task` and its `kind`, `bonus`, `goal` (a weekly goal) with `goal` and its `kind`, `weekBonus` (the week's chest), `merit` (every merit path step reached), `achievement` with `goal` and `all` from Claim all, `patrol` with `hours`, `back` (a return gift) with `n` and `tier`, `event` (lantern steps) with `event` and `steps`, `code` (a gift code) with `code`, its id
 * and `double`). Chests and patrols also carry their haul: `copper`, `jade` and `drops`. `share`
 * has `to` (`chat` or `moments`; `link` a weekly's "challenge a friend" link copied, with `ok`) and
 * `from` (`lobby`, `run` or `results`, where the player was; `weekly` for a link). `session` has
 * `invite` (the week id) when the game was opened from a friend's weekly link.
 * `tutorial` has `step` (`move` as the run starts, then `auto`, `gems` and `done` once the hints
 * are over) and `secs` (seconds on screen since the run began, the pause panel left out); builds
 * before it sent a bare `tutorial` when done. `title` is sent as a new save's title screen shows.
 * `leave` has `place` (`lobby`, `run`, `results`, `title` or `other`), `secs` (seconds on screen since
 * the previous `leave`) and, in the lobby, `tab` (the tab on screen, `play`, `gear`, …); in a run, `chapter`, `wave`, the hero's `level`, the run's `kills`,
 * `card` (a level-up choice was open) and on the first run `tutorial` (the hint step reached) and, in a browser, `focus` (the game ever had the keys since launch) and `input` (any key or click reached it). `run_end` on a lost run has `cause`, what felled the hero (`crowd`, `touch`, `charge`, `slam`,
 * `emerge`, `bullet`, `zone`, or `level` when under-levelled for the wave). `alive` has what a `leave` in a run has
 * (`chapter`, `wave`, `level`, `kills`, `card`, `tutorial`). `run_resume` has `chapter`, `hard` and
 * `wave`. A season trial run's `run_start`, `run_resume` and `run_end` also have `trial`, true. `run_end` also has the final build, how the run was moved through (RUN_BUILD), `dealt` and `felled`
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
 */

export const EVENT_NAMES = ['session', 'run_start', 'run_end', 'tutorial', 'buy', 'ad', 'claim', 'share', 'leave', 'iap', 'perf', 'anomaly', 'alive', 'run_resume', 'offer', 'title'] as const;
export type EventName = (typeof EVENT_NAMES)[number];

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
  'open_desktop', 'open_touch', 'loaded_desktop', 'loaded_touch', 'quit_desktop', 'quit_touch',
  'script_desktop', 'script_touch', 'art_desktop', 'art_touch',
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

/** When a `perf` snapshot is taken: the run ended, the game went to the background mid-run, or
 *  every few battle minutes while something looks wrong (PERF_MID_SECS, perfTrouble). */
export const PERF_WHY = ['end', 'leave', 'mid'] as const;
/** The GPU as a coarse class: a software renderer, a known weak phone GPU, anything else, or hidden by the browser. */
export const GPU_CLASSES = ['software', 'weak', 'other', 'hidden'] as const;

/**
 * A `perf` event's props, measured over battle frames only (lobby, pauses and card choices left
 * out), since the previous snapshot of the same run. Frame rates are whole frames per second;
 * quality levels are the client's level names (client/src/game/quality.ts LEVELS). The device
 * (memory, cores, GPU class) is not repeated here: it rides once per launch on `session`
 * (`mem`, `cores`, `gpu`).
 *
 * The memory fields locate a leak: `heap` is the JS heap (Chrome only), `tex` the GPU textures
 * the renderer holds and `nodes` the display objects on stage, each with its change since the
 * run's first battle frame (`...Up`, may be negative; nodes also grow as the horde does). The
 * start value is the current one minus the change, so later runs of a launch starting higher
 * than the first means something survives a run.
 *
 * The pacing fields (builds from 2026-10-20 on; older ones lack them) tell a hitch's cause from
 * the logs. A hitch is a frame that missed one or more of the display's refreshes it should have
 * shown: one refresh at 60 fps on a 60 or 120 Hz screen, so every level compares alike, unlike
 * `long`. A hitch after a frame whose own work (engine steps, view update, Pixi's render) took
 * 75% of a frame's time or more is put down to the work (`hitchWork`); the rest came late while
 * the work was short: a garbage collection, the compositor or GPU falling behind, the system.
 * Work times are ms of the main thread measured with performance.now (1 ms steps on Safari).
 */
export interface PerfProps {
  why: (typeof PERF_WHY)[number];
  /** Battle seconds measured in this snapshot. */
  secs: number;
  /** Median and 5th-percentile frame rate. */
  fps: number;
  p5: number;
  /** Frames of 50 ms or longer. */
  long: number;
  /** Quality level the run started on, the lowest it reached, and the one it is on now. */
  lv0: string;
  lvMin: string;
  lv: string;
  /** Most mobs alive at once. */
  mobs: number;
  /** The display's refresh rate as the frame loop measured it, Hz. */
  hz?: number;
  /** Refreshes missed in all (a frame two refreshes late counts 2), and frames that missed any. */
  miss?: number;
  hitch?: number;
  /** Hitches after our own slow work; with a boss or an elite standing; in a wave's first seconds (its spawns). */
  hitchWork?: number;
  hitchBoss?: number;
  hitchWave?: number;
  /** A frame's work in ms: the 95th percentile and the longest, then the 95th percentile of its
   *  engine steps (with the view's reactions to their events), view update, and draw (Pixi's render, the shell's ticker). */
  work95?: number;
  workMax?: number;
  sim95?: number;
  view95?: number;
  draw95?: number;
  /** Runs started since launch, this one included. */
  nth: number;
  /** The run's chapter (builds from 2026-10-22 on). */
  chapter?: number;
  /** Ms from the tap on Play (or Play again, Next chapter, Resume) to the run's first battle frame:
   *  its art fetched, its scene built and first drawn. Absent for a run no tap started (`?direct`). */
  ready?: number;
  /** JS heap in use and its change since the run started, MB; only where the host exposes it (Chrome's performance.memory). */
  heap?: number;
  heapUp?: number;
  /** GPU texture sources alive, their change since the run started, and their size in MB. */
  tex: number;
  texUp: number;
  texMB: number;
  /** Display objects on stage, and their change since the run started. */
  nodes: number;
  nodesUp: number;
}

/** Device fields `session` carries for perf (PerfProps): navigator.deviceMemory in GB and hardwareConcurrency (0 when the host does not say) and the GPU class. */
export interface SessionDeviceProps {
  mem: number;
  cores: number;
  gpu: (typeof GPU_CLASSES)[number];
}

/**
 * What went wrong in an `anomaly`: the WebGL context lost, an uncaught error, the host's memory
 * warning, or one frame stalled; on iOS also a launch that never finished (`boot_fail`, sent by
 * the next launch) and a hot update the updater rolled back (`ota_fail`).
 */
export const ANOMALY_KINDS = ['webgl_lost', 'error', 'memory', 'stall', 'boot_fail', 'ota_fail'] as const;

/** An `anomaly` event's props. */
export interface AnomalyProps {
  kind: (typeof ANOMALY_KINDS)[number];
  /** Where the player was: `run`, `lobby`, `results` or `other` (as `leave`). */
  place: string;
  /** `error`: the message, cut to LIMITS.propString, and where it was thrown: the script's file name with line and column (`index-abc.js:1:2345`). */
  msg?: string;
  src?: string;
  /** `memory`: WeChat's warning level (5, 10 or 15 on Android; 0 when not given). */
  level?: number;
  /** `stall`: the frame's length in ms; `boot_fail`: ms from the script's start to the last step. */
  ms?: number;
  /** `boot_fail`: the last step the launch reached, what that step said (canvas resolution, MSAA)
   *  and how many errors it caught (the first is `msg`). */
  stage?: string;
  info?: string;
  errors?: number;
  /** `boot_fail` and `ota_fail`: the hot-update bundle (`<shell>.<n>`, or the shell's own) and, for `boot_fail`, its build. */
  bundle?: string;
  build?: string;
  /** In a run: the wave. */
  wave?: number;
  /** `memory` and `webgl_lost`: what the game held then (as PerfProps). */
  heap?: number;
  tex?: number;
  texMB?: number;
  nodes?: number;
}

/** A frame at least this long (ms) is a `stall` anomaly; a hidden tab's gap does not count, nor
 *  one of STALL_MAX_MS or more: frames stopped without the page saying it was hidden (an iframe
 *  scrolled out of sight, a window covered), a pause rather than a hitch. */
export const STALL_MS = 1000;
export const STALL_MAX_MS = 5000;
/** At most this many `anomaly` events of each kind per session. */
export const ANOMALY_CAP = 3;
/** Battle seconds between two looks at a `mid` perf snapshot, and the most one run sends. */
export const PERF_MID_SECS = 180;
export const PERF_MID_MAX = 5;

/**
 * Whether a `mid` snapshot is worth sending: a healthy stretch is not, it is folded into the
 * run's next snapshot instead, which saves the player's data. Trouble is a slow 5th percentile,
 * frequent long frames (50 ms or longer, per battle minute) or hitches (per battle minute), or
 * memory climbing since the run started (PERF_TROUBLE).
 */
export const PERF_TROUBLE = { p5: 40, longPerMin: 6, hitchPerMin: 12, heapUp: 50, texUp: 30, nodesUp: 3000 } as const;
export function perfTrouble(p: Pick<PerfProps, 'secs' | 'p5' | 'long' | 'hitch' | 'heapUp' | 'texUp' | 'nodesUp'>): boolean {
  const t = PERF_TROUBLE;
  const perMin = (n: number) => (p.secs > 0 ? (n * 60) / p.secs : 0);
  return p.p5 < t.p5 || perMin(p.long) > t.longPerMin || perMin(p.hitch ?? 0) > t.hitchPerMin || (p.heapUp ?? 0) >= t.heapUp || p.texUp >= t.texUp || p.nodesUp >= t.nodesUp;
}

export const LIMITS = {
  idMin: 8,
  idMax: 64,
  batchEvents: 50,
  /** Props an event may carry: raised from 20 when `perf` grew its pacing fields; a server
   *  older than that drops a `perf` with them, so the server deploys before the clients. */
  props: 40,
  propKey: 24,
  propString: 64,
  build: 32,
  locale: 16,
  /** A batch may be sent this late (ms; a phone offline for a day) or this early (clock skew). */
  late: 7 * 24 * 3600 * 1000,
  early: 24 * 3600 * 1000,
  chapters: 20,
  /** Waves a chapter has; a run can not go further. */
  waves: 50,
  /** Waves an arena run has (it never ends by them; engine ARENA.waves). */
  arenaWaves: 999,
  /** A run can not be shorter than this many seconds per wave reached, nor longer than this. */
  minSecondsPerWave: 4,
  maxSeconds: 4 * 3600,
  maxLevel: 200,
  maxKills: 1_000_000,
  /** A problem report: the player's note, the device line, and the replay. */
  reportText: 2000,
  device: 300,
  /** Numbers in a replay's packed commands (5 per kept command), and its config as JSON. */
  replayNumbers: 500_000,
  replayConfig: 8 * 1024,
  /** A report's whole body; every other request stays under 32 kB. */
  reportBytes: 3 * 1024 * 1024,
  /** A portal account's name on the boards, in characters. */
  nameMin: 2,
  nameMax: 24,
} as const;

/** A finished chapter run sent to the leaderboard. */
export interface RunEntry {
  install: string;
  host: Host;
  build: string;
  /** The game the run was played in: each has its own boards (boardId). */
  game?: Game;
  chapter: number;
  hard: boolean;
  won: boolean;
  /** The wave reached (the last one when won). */
  wave: number;
  /** Seconds played, to a tenth (simulated time, so pauses and ads do not count). */
  tenths: number;
  level: number;
  kills: number;
  monk: string;
  relic: string;
  /** An arena run (chapter 1's horde inside walls, endless): on the arena's board, ranked by waves, then time survived. */
  arena?: boolean;
  /** The portal account's name (CrazyGames only), or the player's dice name; see NameEntry. */
  name?: string;
  dice?: number;
}

/**
 * What POST /v1/runs takes: the run and, when the client has one, its replay from the first wave.
 * A new best counts on its board only once the server has re-simulated it with that replay.
 */
export interface RunPost extends RunEntry {
  replay?: ReplayWire | null;
}

/** What POST /v1/runs answers: the board, where the run places among the shown rows (provisional until verified), and what was done with it. */
export interface RunReply {
  board: string;
  rank: number;
  /** A new best for the install. */
  best: boolean;
  /** `pending`: kept, shown once re-simulated; `lower`: no better than the install's best; `unverified`: a better run with no replay the server can check, not kept. */
  status: 'pending' | 'lower' | 'unverified';
  tag: string;
}

/** A board's id: the chapter, the mode and, for a game but the first, the game (`c3h-corgi`). */
export function boardId(chapter: number, hard: boolean, game?: Game, arena = false): string {
  return arena ? `arena${boardSuffix(game)}` : `c${chapter}${hard ? 'h' : ''}${boardSuffix(game)}`;
}

/** The board a run goes on: its chapter and mode's, or the arena's. */
export function runBoard(r: Pick<RunEntry, 'chapter' | 'hard' | 'game' | 'arena'>): string {
  return boardId(r.chapter, r.hard, r.game, r.arena === true);
}

/**
 * What a run ranks by, higher is better: a win beats any loss, then further waves, then less
 * time; an arena run (never won) further waves, then more time. One integer so the database
 * sorts on a single indexed field.
 */
export function runScore(r: Pick<RunEntry, 'won' | 'wave' | 'tenths' | 'arena'>): number {
  const tenths = Math.min(999_999, Math.max(0, r.tenths));
  if (r.arena) return r.wave * 1e6 + tenths;
  return (r.won ? 1 : 0) * 1e9 + r.wave * 1e6 + (999_999 - tenths);
}

/** One row of a board as the server sends it. `tag` stands for the install without revealing it. */
export interface BoardRow {
  rank: number;
  tag: string;
  /** The portal account's name, else '' and the dice name (0: none, the client makes one from the tag). */
  name: string;
  dice: number;
  won: boolean;
  wave: number;
  tenths: number;
  level: number;
  monk: string;
  relic: string;
  /** Last week's weekly challenge tier (challengeWire.ts weekTier), worn as a mark beside the name; absent for none. */
  mark?: number;
}

export interface BoardReply {
  board: string;
  total: number;
  rows: BoardRow[];
  /** The asking install's own row, when it has one. */
  mine: BoardRow | null;
  /** The asking install's run not on the board: one waiting for its check, or its latest better run refused by it. */
  own?: 'pending' | 'refused';
}

/**
 * A replay as it goes over the wire: @hk/engine's Replay (engine/replay.ts), with the config
 * left opaque so the server does not depend on the engine.
 */
export interface ReplayWire {
  engine: number;
  config: Record<string, unknown>;
  wave: number;
  cmds: number[];
  tick: number;
  hash: number;
}

/** A problem the player reported from the pause panel, with the run so far. */
export interface Report {
  install: string;
  host: Host;
  build: string;
  locale: string;
  game?: Game;
  /** What the player wrote (may be empty: the replay alone says something). */
  text: string;
  /** The browser's user agent or the phone's model and system. */
  device: string;
  /** Where the run was: chapter, wave, hard, monk, relic. */
  chapter: number;
  wave: number;
  replay: ReplayWire | null;
}

/** A report as the operator lists it: everything but the replay's commands. */
export interface ReportSummary extends Omit<Report, 'replay'> {
  id: string;
  at: number;
  /** Ticks the replay covers, 0 without one. */
  ticks: number;
}

/** How a collected run ended; `hidden`: the game went to the background mid-run (the run so far). */
export const REPLAY_ENDS = ['won', 'lost', 'quit', 'hidden'] as const;
export type ReplayEnd = (typeof REPLAY_ENDS)[number];

/**
 * A run's replay on its own (`POST /v1/replays`), sent only while the server collects them and
 * says so to this install (`GET /v1/replays/wanted`, replying `{ want }`): at the run's end, and
 * as the game goes to the background mid-run. A later one of the same run replaces the earlier.
 */
export interface RunReplay {
  install: string;
  host: Host;
  build: string;
  locale: string;
  game?: Game;
  /** The run's random id, made as it began: the replays of one run share it. */
  run: string;
  end: ReplayEnd;
  replay: ReplayWire;
  /** The install's experiment arms, as EventBatch `exp` (`npm run replays -- --exp=`). */
  exp?: string;
}

/**
 * A player's name on the boards (`POST /v1/name`, and with every run). Nobody types one: a
 * player signed in to a portal account goes by its name (`name`, CrazyGames only, whose names
 * the portal already moderates); everyone else by a dice name (`dice`), a word pair and a number
 * rolled from the string tables' lists, so each viewer reads it in their own language and there
 * is no player-made text to moderate. The reply is `{ ok: true }`.
 */
export interface NameEntry {
  install: string;
  host: Host;
  name?: string;
  dice?: number;
}

/** A name as the boards keep it: a portal account's, or a dice name. */
export type BoardName = { name: string } | { dice: number };

/** Words a side in the string tables' name lists (`board.adjs` / `board.nouns`), and the numbers after them. */
export const DICE = { words: 16, numMin: 10, numMax: 99 } as const;
const PAIRS = DICE.words * DICE.words;

/** A dice name packed into one integer: 1 + adjective + 16 × noun + 256 × (number − 10). */
export function packDice(adj: number, noun: number, num: number): number {
  return 1 + adj + DICE.words * noun + PAIRS * (num - DICE.numMin);
}

export function unpackDice(dice: number): { adj: number; noun: number; num: number } | null {
  if (!isDice(dice)) return null;
  const d = dice - 1;
  return { adj: d % DICE.words, noun: Math.floor(d / DICE.words) % DICE.words, num: DICE.numMin + Math.floor(d / PAIRS) };
}

export function isDice(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= PAIRS * (DICE.numMax - DICE.numMin + 1);
}

/** A new dice name, from a random source in [0, 1). */
export function rollDice(random: () => number): number {
  const pick = (n: number) => Math.min(n - 1, Math.floor(random() * n));
  return packDice(pick(DICE.words), pick(DICE.words), DICE.numMin + pick(DICE.numMax - DICE.numMin + 1));
}

export * from './challengeWire';
export * from './game';
export * from './cloudWire';
export * from './nameCheck';
export * from './runWire';
export * from './opsWire';
