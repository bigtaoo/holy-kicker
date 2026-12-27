// The `perf` and `anomaly` events' props (eventWire.ts): frame pacing, memory and what went wrong
// on the device. Re-exported by protocol.ts so the client reads them as @hk/protocol.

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
  /** On a stage run, its stage (1 to 5) and mode, for the dashboard's rows by stage. */
  stage?: number;
  hard?: boolean;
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

/**
 * Device fields `session` carries for perf (PerfProps): navigator.deviceMemory in GB and hardwareConcurrency
 * (0 when the host does not say) and the GPU class.
 */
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
  /**
   * `error`: the message, cut to LIMITS.propString, and where it was thrown: the script's file name with line
   * and column (`index-abc.js:1:2345`).
   */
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
  return p.p5 < t.p5 || perMin(p.long) > t.longPerMin || perMin(p.hitch ?? 0) > t.hitchPerMin || (p.heapUp ?? 0) >= t.heapUp ||
    p.texUp >= t.texUp || p.nodesUp >= t.nodesUp;
}
