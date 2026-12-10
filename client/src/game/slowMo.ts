import { BALANCE, type SlowBeat } from '../meta/balance';

// The first run's beats (docs/retention.md "The first three minutes"): a short slow motion after
// its first hand-picked card blasts the crowd around the hero and a hit-stop after its first elite
// falls, and a camera that starts a little closer, so the opening crowd fills the screen, and eases
// out to the normal view over the first minute. Pure: Game.ts scales the sim's speed and the zoom.
//
// A beat (BALANCE.firstRun.slowMo) stands the sim still for `stop` seconds, holds it at `scale` for
// `hold` more, then eases it back up to 1 over `ease`. The elite's is a hit-stop: about 5 frames
// still (80 ms: enough to register on a 30 Hz screen, under the ~100 ms where a held hero starts to
// feel like dropped input), its corpse held in its white hit flash, the camera snapping in, its
// burst and the numbers playing on at full speed (Game.ts), then a quarter second back up to speed.
// It reads as a blow landing, not as the game bogging down: the first version slowed everything,
// the hero the player steers included, to 0.3x for 1.2 s with nothing marking why, and looked like lag.
// The kick's beat (the `kickhint` experiment's `spot` arm, ui/hud/kickHint.ts) is marked: it starts
// with the kick's hint on the line and the charged ring glowing, so the pause reads as "now kick".

export type BeatKind = 'card' | 'elite' | 'kick';

function smooth(k: number): number {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
}

/** The beat's length, real seconds. */
export function beatLength(b: SlowBeat): number {
  return b.stop + b.hold + b.ease;
}

/** The sim's speed `t` real seconds into beat `b`: 0 for its stop, `scale` for its hold, then eased back up to 1. */
export function slowScale(t: number, b: SlowBeat): number {
  if (!(t >= 0 && t < beatLength(b))) return 1;
  if (t < b.stop) return 0;
  const u = t - b.stop - b.hold;
  if (u < 0) return b.scale;
  return b.scale + (1 - b.scale) * smooth(u / b.ease);
}

/**
 * The camera's punch `t` real seconds into beat `b`: at `zoom` at once and through its stop, then eased back
 * out to 1 over the rest. An impact snaps in and decays; one eased in reads as a camera move, not a blow.
 */
export function beatZoom(t: number, b: SlowBeat): number {
  if (!(t >= 0 && t < beatLength(b)) || b.zoom === 1) return 1;
  const k = t < b.stop ? 1 : 1 - smooth((t - b.stop) / (b.hold + b.ease));
  return 1 + (b.zoom - 1) * k;
}

/** One beat at a time; a new one starts over. */
export class SlowMo {
  private t = Infinity;
  private beat: SlowBeat = BALANCE.firstRun.slowMo.card;
  /** The beat playing, or null. */
  kind: BeatKind | null = null;

  start(kind: BeatKind = 'card'): void {
    this.t = 0;
    this.kind = kind;
    this.beat = BALANCE.firstRun.slowMo[kind];
  }

  /** Ends a beat of `kind` at once, if one is playing (the kick's, when the hero kicks). */
  end(kind: BeatKind): void {
    if (this.kind !== kind) return;
    this.t = Infinity;
    this.kind = null;
  }

  /** The camera's punch now (1 outside a beat). */
  get zoom(): number {
    return beatZoom(this.t, this.beat);
  }

  /** The speed factor for a frame of `real` seconds, then moves on by it. */
  step(real: number): number {
    const k = slowScale(this.t, this.beat);
    if (k === 1 && this.t >= beatLength(this.beat)) this.kind = null;
    this.t += real;
    return k;
  }
}

/** The first run's camera zoom `secs` seconds of play in: BALANCE.firstRun.zoom, held, then eased out to 1. */
export function openingZoom(secs: number, z = BALANCE.firstRun.zoom): number {
  const k = Math.min(1, Math.max(0, (secs - z.hold) / z.ease));
  return z.scale + (1 - z.scale) * k * k * (3 - 2 * k);
}
