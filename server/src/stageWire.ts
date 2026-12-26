// A stage run on the wire (docs/yard-design.md: a chapter is five stages, each four walled yards and
// a hall): the fields a RunEntry and the run events carry, the `door` event, and which run enters a
// board. Re-exported by protocol.ts. The numbers and the signs are the engine's (STAGE, SIGN_IDS),
// written out so the wire imports no engine; stageWire.test.ts holds them together.

export const STAGES = {
  /** Stages a chapter has; the last one's clear time is the chapter's board. */
  count: 5,
  /** Yards before the hall, each of so many waves; their doors carry signs but the last one's, which lead to the hall. */
  yards: 4,
  yardWaves: 4,
  /** A stage run's `waves`: its yards' and the hall. */
  waves: 17,
} as const;

/** The signs a door between two yards can carry. */
export const DOOR_SIGNS = ['sutra', 'medicine', 'coin', 'elite', 'merchant', 'blood', 'bell', 'stele', 'mark'] as const;
export type DoorSign = (typeof DOOR_SIGNS)[number];

/** What a stage run's RunEntry carries besides an open-field run's fields, whose rows and boards it stays off. */
export interface StageFields {
  /** The stage of its chapter, from 1. */
  stage?: number;
  /** Yards cleared, 0 to 4 (the hall is no yard: a won run has 4, and so has one that fell in the hall). */
  yards?: number;
  /** The signs of the doors taken, in order. */
  doors?: DoorSign[];
}

const ONE = `(?:${DOOR_SIGNS.join('|')})`;
/** The doors taken as `run_end` carries them, comma-separated ('' for none). */
export const DOORS_TAKEN = new RegExp(`^(?:${ONE}(?:,${ONE}){0,${STAGES.yards - 2}})?$`);
/** The signs a yard's doors offered as `door` carries them: two, or a first run's one. */
export const DOORS_OFFERED = new RegExp(`^${ONE}(?:,${ONE})?$`);

export function isDoorSign(v: unknown): v is DoorSign {
  return typeof v === 'string' && (DOOR_SIGNS as readonly string[]).includes(v);
}

/**
 * Whether a stage run that ended on wave `wave` can have cleared `yards` yards and gone through `doors`
 * doors (when it says): a yard is cleared at the end of its last wave, and the next one's first wave starts only once he
 * is through its door (a run can end between the two).
 */
export function yardsFit(wave: number, yards: number, doors?: number): boolean {
  const done = Math.floor(wave / STAGES.yardWaves);
  const stands = wave % STAGES.yardWaves === 0;
  if (yards !== Math.min(done, STAGES.yards) && !(stands && yards === done - 1)) return false;
  const signed = Math.min(yards, STAGES.yards - 1);
  if (doors === undefined) return true;
  // still at the open doors: the wave is the last one of the yard he cleared
  return doors === signed || (wave === yards * STAGES.yardWaves && yards < STAGES.yards && doors === signed - 1);
}

/** A stage as the dashboard names it: `3-2`, in hard mode `H3-2`. */
export function stageLabel(chapter: number, stage: number, hard: boolean): string {
  return `${hard ? 'H' : ''}${chapter}-${stage}`;
}

/** Whether a run can enter a board: every open-field run, and of the stage runs a won last stage only. */
export function ranks(r: StageFields & { won: boolean }): boolean {
  return r.stage === undefined || (r.stage === STAGES.count && r.won);
}
