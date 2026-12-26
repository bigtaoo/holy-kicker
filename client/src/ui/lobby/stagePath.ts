// The chapter path's facts and places (docs/design.md "Chapter path"), free of Pixi: a chapter's five
// stages as the lobby's card shows them, four lanterns on an arch of beads and the boss in the moon
// gate under it. The card is fed by this plain data alone; stagePathView.ts draws it.

import type { SaveData } from '../../meta/save';
import { stageChestWaiting, stageCleared, stageNumber, stageOpen, stageTrack } from '../../meta/stages';

/** `next` is the one PLAY offers; `open` is one that can be played but is neither cleared nor next. */
type StageState = 'locked' | 'open' | 'next' | 'cleared';
/** A stage's one chest: none earned yet, waiting to be opened, or taken. */
type StageChest = 'none' | 'waiting' | 'taken';

export interface PathStage {
  state: StageState;
  /** 0 to 3. */
  stars: number;
  chest: StageChest;
}

/** What the card needs to know of the shown chapter. */
export interface ChapterPath {
  chapter: number;
  hard: boolean;
  /** Five, in order; the last is the boss's hall. */
  stages: readonly PathStage[];
}

export const STAGES = 5;
/** The boss's place among the stages. */
export const BOSS = STAGES - 1;

/** Chapter `chapter` as the save has it on its normal or hard track. */
export function pathOf(save: SaveData, chapter: number, hard: boolean): ChapterPath {
  const { stars } = stageTrack(save, hard);
  let next = false;
  const stages = Array.from({ length: STAGES }, (_, i): PathStage => {
    const n = stageNumber(chapter, i + 1);
    if (stageCleared(save, n, hard))
      return { state: 'cleared', stars: stars[n - 1], chest: stageChestWaiting(save, n, hard) ? 'waiting' : 'taken' };
    if (!stageOpen(save, n, hard)) return { state: 'locked', stars: 0, chest: 'none' };
    const state = next ? 'open' : 'next';
    next = true;
    return { state, stars: 0, chest: 'none' };
  });
  return { chapter, hard, stages };
}

export const canPick = (s: PathStage | undefined): boolean => s !== undefined && s.state !== 'locked';

/**
 * The stage picked when the chapter is shown: the next one, else the first other that is open; in a
 * finished chapter the first still short of its three stars, else the boss. Null while all are locked.
 */
export function firstPick(path: ChapterPath): number | null {
  const at = (is: (s: PathStage) => boolean) => path.stages.findIndex(is);
  for (const i of [at((s) => s.state === 'next'), at((s) => s.state === 'open'), at((s) => s.state === 'cleared' && s.stars < 3)])
    if (i >= 0) return i;
  return canPick(path.stages[BOSS]) ? BOSS : null;
}

/** The player's pick while it can still be played, else the first one. */
export function pickOf(path: ChapterPath, picked: number | null): number | null {
  return picked !== null && canPick(path.stages[picked]) ? picked : firstPick(path);
}

/** A stage's name, "3-2", and in hard mode "H3-2" (the same in every language). */
export const stageName = (chapter: number, i: number, hard: boolean): string => `${hard ? 'H' : ''}${chapter}-${i + 1}`;

/** The stage whose clear opens stage `i`: the one before it, for a chapter's first the last chapter's boss. */
export function openedBy(path: ChapterPath, i: number): string | null {
  if (i > 0) return stageName(path.chapter, i - 1, path.hard);
  return path.chapter > 1 ? stageName(path.chapter - 1, BOSS, path.hard) : null;
}

export const starsWon = (path: ChapterPath): number => path.stages.reduce((n, s) => n + s.stars, 0);
export const STARS_MAX = STAGES * 3;

// The places, about the card's top middle.

export interface Spot {
  x: number;
  y: number;
}

export const PATH_W = 900;
/** The star rule's width between the card's corner curls. */
export const FOOT_W = 710;

/** A lantern's paper, and the picked one's: this much larger, in a ring this wide. */
export const LANTERN_W = 104;
export const LANTERN_H = 123;
export const PICKED = 1.16;
export const RING_R = 82;
export const STAR = 42;
export const CHEST = 60;

/** One of the card's two shapes. */
export interface PathForm {
  h: number;
  /** The chapter's star total, the leaderboard's button, and the star rule's line (null: none). */
  total: Spot;
  ranks: Spot;
  rule: number | null;
  /** The knots the four lanterns hang from. */
  knots: readonly Spot[];
  /** A lantern's middle under its knot, and its stars under that. */
  drop: number;
  starsDrop: number;
  /** The moon gate's middle, its opening and its lacquer ring. */
  gate: Spot;
  gateR: number;
  gateRing: number;
}

/** The arch: the outer lanterns hang low and the gate stands under it. */
export const ARCH: PathForm = {
  h: 610,
  total: { x: 0, y: 145 },
  ranks: { x: 340, y: 158 },
  rule: 562,
  knots: [{ x: -350, y: 304 }, { x: -205, y: 208 }, { x: 205, y: 208 }, { x: 350, y: 304 }],
  drop: 88,
  starsDrop: 104,
  gate: { x: 0, y: 362 },
  gateR: 102,
  gateRing: 20,
};

/** The arch pressed flat for a short portrait frame, the gate between the lanterns: no taller than
 *  the wave card, so the monk keeps his room; the total and the button go to the foot, the rule goes. */
export const FLAT: PathForm = {
  h: 440,
  total: { x: -270, y: 382 },
  ranks: { x: 270, y: 378 },
  rule: null,
  knots: [{ x: -350, y: 148 }, { x: -200, y: 132 }, { x: 200, y: 132 }, { x: 350, y: 148 }],
  drop: 72,
  starsDrop: 94,
  gate: { x: 0, y: 254 },
  gateR: 82,
  gateRing: 18,
};

export interface StageSpot {
  /** The knot a lantern hangs from; for the boss the gate's middle. */
  at: Spot;
  /** The picture's middle. */
  mid: Spot;
  stars: Spot;
  chest: Spot;
}

export function stageSpot(form: PathForm, i: number): StageSpot {
  const { gate, gateR: r } = form;
  if (i === BOSS)
    return { at: gate, mid: gate, stars: { x: gate.x, y: gate.y + r + 50 }, chest: { x: 8 - r, y: gate.y + r * 0.72 } };
  const at = form.knots[i];
  const mid = { x: at.x, y: at.y + form.drop };
  return {
    at,
    mid,
    stars: { x: at.x, y: mid.y + form.starsDrop },
    // on the outer side, clear of the gate and of the next lantern's stars
    chest: { x: at.x + Math.sign(at.x) * 54, y: mid.y + form.starsDrop - 58 },
  };
}

/** The points the arch's three bows lean to. */
const lean = ({ knots: k }: PathForm): Spot[] => [
  { x: k[0].x + 30, y: k[1].y + (k[0].y - k[1].y) / 5 },
  { x: 0, y: k[1].y - 6 },
  { x: k[3].x - 30, y: k[2].y + (k[3].y - k[2].y) / 5 },
];
const STEPS = 18;

export interface Cord {
  /** The cord as a chain of points, close enough to look round. */
  line: Spot[];
  /** Its beads' middles, clear of the knots. */
  beads: Spot[];
  /** Whether the stage it leads on from is cleared: gold beads on a red cord, else unlit. */
  lit: boolean;
}

const BEAD_STEP = 27;
/** The beads stay this far off a knot. */
const KNOT_GAP = 22;

/** The three cords between the four lanterns, each lit once the stage before it is cleared. */
export function cords(form: PathForm, path: ChapterPath): Cord[] {
  return lean(form).map((to, i) => {
    const line = bow(form.knots[i], to, form.knots[i + 1]);
    return { line, beads: along(line, BEAD_STEP, KNOT_GAP), lit: path.stages[i].state === 'cleared' };
  });
}

/** A curve from `a` to `b` leaning to `c`. */
function bow(a: Spot, c: Spot, b: Spot): Spot[] {
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS, u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
  });
}

/** Points about `step` apart along `line`, evenly spread between `gap` from its start and its end. */
export function along(line: readonly Spot[], step: number, gap: number): Spot[] {
  const lengths = line.slice(1).map((p, i) => Math.hypot(p.x - line[i].x, p.y - line[i].y));
  const room = lengths.reduce((n, l) => n + l, 0) - 2 * gap;
  if (room <= 0) return [];
  const count = Math.max(1, Math.round(room / step));
  return Array.from({ length: count + 1 }, (_, k) => {
    let d = gap + (room * k) / count;
    let i = 0;
    while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++];
    const f = d / lengths[i];
    return { x: line[i].x + f * (line[i + 1].x - line[i].x), y: line[i].y + f * (line[i + 1].y - line[i].y) };
  });
}
