import { ticks, toFp } from './math/fixed';
import type { RunConfig } from './config';
import type { Plot } from './obstacles';
import type { StageRun } from './stage';
import type { SimState } from './state';

// The walled yards a stage (stage.ts) is played in: the horde comes in through gates in the walls, most of
// it through one side at a time, and a wave ends on its kills. This file holds the yards' numbers, their
// field and their state; the rules run in systems/yardStep.ts. Without a stage a yard run is the empty yards
// alone, chapter 1's first run of twenty waves with no doors: what `npm run yard` measures a stage against.

export const YARD = {
  /** Half the field inside the walls: on a phone, and on a landscape screen (RunConfig.wide). */
  half: { w: toFp(1200), h: toFp(1200) },
  halfWide: { w: toFp(1600), h: toFp(1000) },
  /** How near a wall a body's centre gets. */
  inset: toFp(60),
  /** Three gates in every wall: one in the middle and one either side, this percent of the way to the corner. */
  gatePercent: 56,
  gateHalf: toFp(110),
  /** How far in from its wall a gate lets a mob in. */
  gateDepth: toFp(220),
  /** The side the horde comes from changes this often, and shows this long ahead. */
  sideTicks: ticks(10),
  warnTicks: ticks(2),
  /** Of the mobs coming in, this percent use the current side's gates, the rest any gate. */
  sidePercent: 60,
  /** The horde on the field, in percent of the wave's: room to run needs this many to stay a crowd. */
  hordePercent: 250,
  /** A stage's yards never hold more mobs than this, whatever the wave: what a phone can draw. */
  fieldMax: 220,
  /**
   * A wave ends once the wave's horde has been felled this percent over, or at the latest after
   * gateTicks. Fewer do in the bigger landscape yard, which the horde takes longer to cross.
   */
  killPercent: 850,
  killPercentWide: 680,
  gateTicks: ticks(22.5),
  /** Mode 'five': the yards of a run and the waves of each. */
  yards: 5,
  waves: 4,
  /** From a yard's doors opening to the next yard's first wave. */
  pauseTicks: ticks(1.5),
  /** Where the hero enters a yard: this far in from the middle of the bottom wall. */
  entrance: toFp(260),
  /** Nothing hurts him for this long as he enters: a mob may come in right beside him. */
  enterGuard: ticks(1),
};

/** 'five': YARD.yards yards of YARD.waves waves each; 'single': all waves in one yard; 'endless': waves without end (endless.ts). */
export type YardMode = 'five' | 'single' | 'endless';

/** The walls and their gates, clockwise. */
export const YARD_SIDES = ['top', 'right', 'bottom', 'left'] as const;

/** The side the hero enters a yard by. From a stage's yard 2 on its wall has no gates: the others are LATER_SIDES. */
export const ENTRANCE_SIDE = YARD_SIDES.indexOf('bottom');
export const LATER_SIDES: readonly number[] = YARD_SIDES.map((_, i) => i).filter((i) => i !== ENTRANCE_SIDE);

/** A yard run's own state (SimState.yard), missing on every other run. */
export interface Yard {
  /** The yard the hero is in, from 1. */
  n: number;
  /** The side the horde comes in from and the one after it: indexes of YARD_SIDES. */
  side: number;
  next: number;
  /** Ticks until `next` takes over; its gates warn from YARD.warnTicks on (yardWarns). */
  sideT: number;
  /** Ticks left of the pause after the doors opened, 0 while the horde is on. */
  pause: number;
  /** The kills (SimState.waveKills) that end the wave. */
  quota: number;
  /** What stands in it (obstacles.ts), missing in an open yard. */
  plot?: Plot;
  /** A stage run's own state (stage.ts), missing in the empty yards. */
  stage?: StageRun;
  /** The map's set piece on its way or standing (systems/setPiece.ts), missing while there is none. */
  set?: SetPiece;
  /** Each hero's running in an endless yard, by owner (a stage's is StageRun.runs); missing in every other. */
  runs?: Running[];
}

/** A hero's running (systems/running.ts): his eased way and the ticks he has kept it up. */
export interface Running {
  x: number;
  y: number;
  t: number;
}

/** What a stage of maps 1, 2 and 4 sends through its gates as the map's set wave: a key of STAGE.set. */
export type SetKind = 'rats' | 'mosquitoes' | 'pair';

export interface SetPiece {
  kind: SetKind;
  /** The gates it comes in by: indexes of yardGates. */
  gates: number[];
  /** Its mobs still to come in, and the ticks until the next of them do: the whole warning before the first. */
  left: number;
  t: number;
  /** The mobs of the horde resting for it, up to its STAGE.set `held`. */
  rest: number;
}

export interface YardGate {
  x: number;
  y: number;
  /** Index of YARD_SIDES. */
  side: number;
}

export function yardRun(c: RunConfig): boolean {
  return c.yard !== undefined;
}

/** Half the width and height of a run's yard. */
export function yardHalf(wide: boolean): { w: number; h: number } {
  return wide ? YARD.halfWide : YARD.half;
}

/** The yard's twelve gates, side by side in YARD_SIDES order. */
function gatesOf(wide: boolean): readonly YardGate[] {
  const { w, h } = yardHalf(wide);
  const out: YardGate[] = [];
  for (let side = 0; side < YARD_SIDES.length; side++) {
    for (const k of [-1, 0, 1]) {
      const along = Math.trunc(((side % 2 === 0 ? w : h) * k * YARD.gatePercent) / 100);
      if (side % 2 === 0) out.push({ x: along, y: side === 0 ? -h : h, side });
      else out.push({ x: side === 1 ? w : -w, y: along, side });
    }
  }
  return out;
}

const GATES = gatesOf(false);
const GATES_WIDE = gatesOf(true);

export function yardGates(wide: boolean): readonly YardGate[] {
  return wide ? GATES_WIDE : GATES;
}

/** The yards a run goes through. */
export function yardCount(c: RunConfig): number {
  return c.yard === 'five' ? YARD.yards : 1;
}

/** Whether the next side's gates show that the horde is about to come through them. */
export function yardWarns(y: Yard): boolean {
  return y.pause === 0 && y.sideT <= YARD.warnTicks;
}

/** How far the hero is through the yard, 0 to 100: its waves done and the kills of the one going on; in an endless yard that one alone. */
export function yardProgress(s: SimState): number {
  const y = s.yard;
  if (!y) return 0;
  if (y.pause > 0) return 100;
  const mode = s.config.yard;
  const waves = mode === 'five' ? YARD.waves : mode === 'endless' ? 1 : s.config.waves;
  const done = (s.wave - 1) % waves;
  const kills = y.quota > 0 ? Math.min(100, Math.trunc((s.waveKills * 100) / y.quota)) : 0;
  return Math.trunc((done * 100 + kills) / waves);
}
