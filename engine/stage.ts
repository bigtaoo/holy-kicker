import { CHAPTER_RAMP, HARD, ladder, LADDER, rampChapter } from './chapters';
import type { RunConfig } from './config';
import type { Door, SignId } from './doors';
import { ticks } from './math/fixed';
import type { SiteKind } from './variety';
import { YARD } from './yard';

// Stages (docs/yard-design.md): a chapter is five stages, each a whole run of four yards and a hall
// (RunConfig.stage with yard 'five'). This file holds their numbers and the difficulty of a stage's
// waves; the yards are yard.ts, the doors between them doors.ts, the hall systems/hallStep.ts.

export const STAGE = {
  /** The stages of a chapter. */
  count: 5,
  /** The waves of a stage's four yards; the hall is the one after. */
  waves: 16,
  /** The yards that end at doors with signs; the last one's lead to the hall. */
  doors: 3,
  /** The wave of the 50-wave curve (mob health, kinds, hurt) the hall stands on; the yards' waves are spread below it. */
  reach: [42, 42, 42, 42, 42],
  /** The same for a first run (1-1). */
  firstReach: 20,
  /** Each stage's share of its chapter's LADDER extra (over 100 %) for hurts and foes, in percent. */
  share: [40, 48, 60, 72, 86],
  /** The same for the health of its mobs (LADDER.hp): far less, since the pressed curve alone hardens them three times as fast. */
  hpShare: [19, 20, 23, 25, 29],
  /** What a hurt takes in a stage, in percent of the open field's. */
  hurt: [150, 170, 170, 180, 180],
  /** The same in a landscape yard, in percent of that: its casual bot is hurt as much and fells less. */
  hurtWide: 95,
  hall: {
    /** From the hero's entrance to the foe's, through the far gate. */
    foeTicks: ticks(3),
    /** The horde the hall's gates feed, in percent of yard 4's last wave. */
    hordePercent: 12,
    /** The wave of today's chapter each stage's foe is taken from, for its health and a mid-boss's kind. */
    wave: [15, 20, 45, 35, 50],
    /** The foe's health, in percent of that wave's. */
    hp: [1400, 380, 1500, 270, 190],
    /** The same for a first run's (1-1). */
    firstHp: 2500,
    /** What its charge takes there, in percent: a hero who moves is hardly ever in its way, one who only stands falls to it. */
    firstCharge: 220,
  },
  /** A first run's hero who has not moved since he entered a yard keeps the entrance guard this long at most. */
  stillTicks: ticks(3),
};

/** A stage run's own state (Yard.stage), carried from yard to yard. */
export interface StageRun {
  /** The signs over the doors after yards 1, 2 and 3, drawn as the stage starts (doors.ts). */
  offers: SignId[][];
  /** The doors standing open now, none while the horde is on. */
  doors: Door[];
  /** Ticks the doors have stood open. */
  openT: number;
  /** The sign he took for this yard, null in yard 1 and the hall. */
  sign: SignId | null;
  /** The signs he took so far, in order. */
  taken: SignId[];
  /** Free picks the cleared yards still owe each hero, by owner. */
  picks: number[];
  /** The cards a sign still owes each hero (a merchant's wares, the altar's trade, a stele's curses), by owner. */
  hands: (SiteKind | null)[];
  /** He came through a stele's door: the yard's first wave waits until its curses are chosen. */
  entering: boolean;
  /** Yards cleared. */
  cleared: number;
  /** In the hall: ticks until the foe comes in, 0 once it has. */
  foeT: number;
  /** Ticks left of the guard of a first run's hero who has not moved in this yard. */
  stillT: number;
}

/** What a run of stage `stage` of chapter `chapter` sets in its RunConfig. */
export function stageConfig(chapter: number, stage: number): { yard: 'five'; stage: number; chapter: number; waves: number } {
  return { yard: 'five', stage, chapter, waves: STAGE.waves + 1 };
}

export function stageRun(c: RunConfig): boolean {
  return c.stage !== undefined && c.yard === 'five';
}

/** Whether wave `wave` of the run is its hall. */
export function hallWave(c: RunConfig, wave: number): boolean {
  return stageRun(c) && wave > STAGE.waves;
}

/** Entry of the run's stage in a STAGE table. */
export function ofStage(c: RunConfig, table: readonly number[]): number {
  return table[Math.min(Math.max(c.stage ?? 1, 1), table.length) - 1];
}

/** Which of its yard's waves wave `wave` of a stage is, from 1. */
export function yardWave(wave: number): number {
  return ((wave - 1) % YARD.waves) + 1;
}

/** The wave of a chapter's own 50 that wave `wave` of the run stands on: on a stage the curve pressed into its waves, else itself. */
export function curveWave(c: RunConfig, wave: number): number {
  if (!stageRun(c) || wave < 1) return wave;
  const reach = c.firstRun ? STAGE.firstReach : ofStage(c, STAGE.reach);
  return 1 + Math.trunc(((wave - 1) * (reach - 1)) / STAGE.waves);
}

/** The run's percent of a LADDER table: the chapter's, on a stage the stage's share of what it has over 100. */
export function runLadder(c: RunConfig, table: readonly number[], shares: readonly number[], hardPct: number): number {
  if (!stageRun(c)) return ladder(table, c.chapter, c.hard, hardPct);
  const pct = ladder(table, c.chapter, false, 100);
  const shared = 100 + Math.trunc(((pct - 100) * ofStage(c, shares)) / 100);
  return c.hard ? Math.trunc((shared * hardPct) / 100) : shared;
}

/** Percent of a hurt's value a hero takes on wave `wave` of the run. */
export function runHurt(c: RunConfig, wave: number): number {
  const pct = rampChapter(runLadder(c, LADDER.hurt, STAGE.share, HARD.hurt), curveWave(c, wave));
  if (!stageRun(c)) return pct;
  const own = Math.trunc((pct * ofStage(c, STAGE.hurt)) / 100);
  return c.wide ? Math.trunc((own * STAGE.hurtWide) / 100) : own;
}

/** Percent of its hurt an elite's charge takes on wave `wave` of the run: more from the foe of a first run's hall. */
export function chargePercent(c: RunConfig, wave: number): number {
  return stageRun(c) && c.firstRun && wave > STAGE.waves ? STAGE.hall.firstCharge : 100;
}

/** Percent of its base health a mob of the run has on wave `wave`. */
export function runHp(c: RunConfig, wave: number): number {
  return rampChapter(runLadder(c, LADDER.hp, STAGE.hpShare, HARD.hp), Math.min(curveWave(c, wave), CHAPTER_RAMP.wave));
}
