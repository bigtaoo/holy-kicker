import { CHAPTER_RAMP, ladder, LADDER, rampChapter } from './chapters';
import type { RunConfig } from './config';
import type { Door, SignId } from './doors';
import { endlessHurt } from './endless';
import { LATE } from './maps';
import { ticks, toFp } from './math/fixed';
import { HARD_HURT, ofChapter, ofRow, STAGE_ROWS } from './stageRows';
import type { SiteKind } from './variety';
import { YARD, type Running, type SetPiece, type Yard } from './yard';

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
  /** A stage's share of its chapter's LADDER extra (over 100 %) for hurts and foes, in percent.
   * Level: what sets the stages apart is their own hurt and mobs' health (stageRows.ts). */
  share: 18,
  /** Hard mode's percent of a mob's health on a stage: at HARD.hp the timer, not the kills, would open the late yards' gates.
   * What it does to a hurt is each chapter's own (HARD_HURT); a foe takes HARD.foe, as in the open field. */
  hardHp: 160,
  /** What a hurt takes in a landscape yard, in percent of the stage's own: its casual bot is hurt as much and fells less. */
  hurtWide: 82,
  /** What a hurt takes in a first run (1-1), instead of the first stage's: its crowd is a new player's. */
  firstHurt: 150,
  /** The kills that end a wave of a first run's, in percent of what YARD asks of its horde. */
  firstKills: 105,
  /**
   * The horde of a stage's yards, as thick from a yard's first wave as from its last and in every chapter
   * alike: a later stage is harder by its mobs' health, kinds and blows, not by their number. A first run
   * (1-1) keeps the chapter's own waves (YARD.hordePercent, openingShare).
   */
  horde: {
    /** Mobs on the field on each wave of a yard, never more than YARD.fieldMax. */
    field: [205, 210, 215, 220],
    /** The kills that end a wave, by yard: more as the hero grows; in a landscape yard this percent of them. */
    kills: [775, 965, 860, 755],
    killsWide: 80,
    /** From this chapter on the later yards ask for fewer, in percent, one a yard: the mobs stand longer, and the clock ended them. */
    late: { from: 8, percent: [108, 98, 92, 62] },
    /** A wave waits this long for them (a first run's YARD.gateTicks). */
    gateTicks: ticks(18),
    /** Of its mobs that fall, this percent leave a gem, by yard: a crowd this thick would level him far too fast. */
    gems: [40, 45, 55, 70],
    /** What a mob's blow takes, in percent. */
    blow: 80,
  },
  /**
   * From chapter `from` a hero who has kept running takes `hurt` percent more from a blow for every `every`
   * ticks of it, up to `most` times: walls or not, a wide loop would else see him through a yard. Each tick he
   * does not run takes `fade` ticks back. One who fights, turning and stopping, hardly ever runs 5 s on end;
   * what counts as a run is the late ground's (maps.ts RUN).
   */
  chase: { from: 3, every: ticks(10), fade: 2, hurt: 25, most: 8 },
  /**
   * The map's own set wave, twice a stage but 1-1 (docs/yard-map-waves.md; systems/setPiece.ts): map 1's rat tide,
   * map 2's mosquitoes, map 4's Wuchang pair. It stands in for `held` mobs of the horde, which rest from its
   * warning until it is over, and the wave ends on as many kills fewer.
   */
  set: {
    waves: [7, 11],
    /** From the wave's start to its entrance, and how long its gates warn before. */
    at: ticks(3),
    warn: ticks(1.5),
    /** A tide of so many, `abreast` to a row and `apart` between them; how close the rows follow is TEMPLE.rats.gap. */
    rats: { count: 30, held: 30, abreast: 3, apart: toFp(80) },
    mosquitoes: { count: 12, held: 12 },
    pair: { count: 2, held: 5 },
  },
  /**
   * The late mobs (docs/yard-late-mobs.md; systems/late.ts; their own numbers: maps.ts LATE) come from yard `yard` on
   * to the hall. A yard is one screen, so one trail serpent stands where the open field has two, and it crosses from
   * a side gate to the one opposite: the gate lights `warn` ahead, picked for the height he will be at in `ahead`
   * ticks at his pace.
   */
  late: { yard: 2, serpents: 1, warn: ticks(1), ahead: ticks(1) },
  hall: {
    /** From the hero's entrance to the foe's, through the far gate. */
    foeTicks: ticks(3),
    /** The horde the hall's gates feed, in percent of yard 4's last wave. */
    hordePercent: 75,
    /** Of the hall's mobs that fall, this percent leave a gem: he is there to fell its foe, not to grow. */
    gems: 12,
    /** The wave of today's chapter each stage's foe is taken from, for its health and a mid-boss's kind. */
    wave: [15, 20, 45, 35, 50],
    /** A first run's foe's health (1-1), in percent of that wave's; the others' are STAGE_ROWS.hallHp. */
    firstHp: 1600,
    /** What its charge takes there, in percent: a hero who moves is hardly ever in its way, one who only stands falls to it. */
    firstCharge: 317,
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
  /** The Elite door's own elite while it stands (Elite.id), its two picks owed when it falls; null else. */
  hunt: number | null;
  /** Each hero's running (systems/running.ts), by owner: his eased way and the ticks he has kept it up. */
  runs: Running[];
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

/** Whether a door's sign gives its yard an event of its own: neither a map's set wave nor the late mobs come into it. */
export const ownEvent = (sign: SignId | null | undefined): boolean => sign === 'coin' || sign === 'bell' || sign === 'mark';

/** Whether the late mobs come into yard `y` of the run. */
export function lateYard(c: RunConfig, y: Yard): boolean {
  return stageRun(c) && c.chapter >= LATE.mask.from && y.n >= STAGE.late.yard && y.n < YARD.yards && !ownEvent(y.stage?.sign);
}

/** Entry of the run's stage in a STAGE table. */
export function ofStage(c: RunConfig, table: readonly number[]): number {
  return table[Math.min(Math.max(c.stage ?? 1, 1), table.length) - 1];
}

/** Which of its yard's waves wave `wave` of a stage is, from 1. */
export function yardWave(wave: number): number {
  return ((wave - 1) % YARD.waves) + 1;
}

/** Whether the run's yards hold STAGE.horde's horde: every stage but a first run's. */
export function stageHorde(c: RunConfig): boolean {
  return stageRun(c) && !c.firstRun;
}

/** Whether a mob of the horde that has just fallen rests for yard `y`'s set piece (STAGE.set); it is counted then. */
export function restsForSet(y: Yard | undefined): boolean {
  const set = y?.set;
  if (!set || set.rest >= STAGE.set[set.kind].held) return false;
  set.rest++;
  return true;
}

/** Whether a set piece has begun to come in; until then its gates warn. */
export const setEntering = (set: SetPiece): boolean => set.left < STAGE.set[set.kind].count;

/** The health of the foe of the run's hall, in percent of its wave's (STAGE.hall.wave). */
export function hallHp(c: RunConfig): number {
  return c.firstRun ? STAGE.hall.firstHp : ofRow(c, STAGE_ROWS.hallHp);
}

/** Entry of the yard wave `wave` is in, in a STAGE.horde table of the four yards; the hall's is the last one's. */
export function ofYard(table: readonly number[], wave: number): number {
  return table[Math.min(Math.trunc((Math.max(wave, 1) - 1) / YARD.waves), table.length - 1)];
}

/** The wave of a chapter's own 50 that wave `wave` of the run stands on: on a stage the curve pressed into its waves, else itself. */
export function curveWave(c: RunConfig, wave: number): number {
  if (!stageRun(c) || wave < 1) return wave;
  const reach = c.firstRun ? STAGE.firstReach : ofStage(c, STAGE.reach);
  return 1 + Math.trunc(((wave - 1) * (reach - 1)) / STAGE.waves);
}

/** The run's percent of a LADDER table: the chapter's, on a stage the stage's share of what it has over 100. */
export function runLadder(c: RunConfig, table: readonly number[], share: number, hardPct: number): number {
  if (!stageRun(c)) return ladder(table, c.chapter, c.hard, hardPct);
  const pct = ladder(table, c.chapter, false, 100);
  const shared = 100 + Math.trunc(((pct - 100) * share) / 100);
  return c.hard ? Math.trunc((shared * hardPct) / 100) : shared;
}

/** Percent of a hurt's value a hero takes on wave `wave` of the run. */
export function runHurt(c: RunConfig, wave: number): number {
  const pct = rampChapter(runLadder(c, LADDER.hurt, STAGE.share, ofChapter(c, HARD_HURT)), curveWave(c, wave));
  if (!stageRun(c)) return Math.trunc((pct * endlessHurt(c, wave)) / 100);
  const own = Math.trunc((pct * (c.firstRun ? STAGE.firstHurt : ofRow(c, STAGE_ROWS.hurt))) / 100);
  return c.wide ? Math.trunc((own * STAGE.hurtWide) / 100) : own;
}

/** Percent of its hurt an elite's charge takes on wave `wave` of the run: more from the foe of a first run's hall. */
export function chargePercent(c: RunConfig, wave: number): number {
  return stageRun(c) && c.firstRun && wave > STAGE.waves ? STAGE.hall.firstCharge : 100;
}

/** Percent of its base health a mob of the run has on wave `wave`. */
export function runHp(c: RunConfig, wave: number): number {
  return rampChapter(runLadder(c, LADDER.hp, ofRow(c, STAGE_ROWS.hpShare), STAGE.hardHp), Math.min(curveWave(c, wave), CHAPTER_RAMP.wave));
}
