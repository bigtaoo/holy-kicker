import { BALANCE } from './balance';
import type { SaveData } from './save';

// The yard stages' progress (docs/yard-design.md sections 8 and 9): every chapter is
// BALANCE.stages.perChapter short stages, numbered 1 to 100 through the whole game. The save keeps
// one track for normal and one for hard mode. The open field's chapter fields stay beside them while
// it is the way back, and every read adds what they show to the stages (readStages), so a chapter
// played on the open field, or by an older build, counts here too; withChapters does the same during a
// session. The other way round, a stage won in the yards reaches the chapter fields in stageClear.ts.

const PER = BALANCE.stages.perChapter;
const STAGES = BALANCE.chapters * PER;

/** One mode's stages. A cleared stage has at least one star, so 0 stars is an uncleared one. */
export interface StageTrack {
  /** Best stars per stage, 0..3, index 0 is stage 1 (chapter 1's first). */
  stars: number[];
  /** The fastest clear per stage in tenths of a simulated second, 0 for none. */
  times: number[];
  /** First-clear chests claimed per chapter, bit k for its stage k + 1. */
  claimed: number[];
}

/** One mode's open-field chapters as readSave checked them: stars only on a cleared chapter, and there at least one. */
interface ChapterTrack {
  best: readonly number[];
  stars: readonly number[];
  opened: readonly number[];
}

export function newStages(): StageTrack {
  return { stars: new Array<number>(STAGES).fill(0), times: new Array<number>(STAGES).fill(0),
    claimed: new Array<number>(BALANCE.chapters).fill(0) };
}

/** What the open field's progress is worth in stages (docs/yard-design.md section 9 "Save, version 11"). */
function fromChapters({ best, stars, opened }: ChapterTrack): StageTrack {
  const out = newStages();
  for (let c = 0; c < BALANCE.chapters; c++) {
    for (let k = 0; k < PER; k++) {
      // a cleared chapter is its five stages with its stars; else each of waves 10 to 40 reached is one
      // stage with one star, and never the fifth: that one is the chapter's clear
      out.stars[c * PER + k] = stars[c] || (k < PER - 1 && best[c] >= BALANCE.chests[k].wave ? 1 : 0);
    }
    out.claimed[c] = opened[c];
  }
  return out;
}

/** The stored number at `i`, whole and within 0..max; 0 for anything else. */
function at(list: unknown, i: number, max: number): number {
  const v: unknown = Array.isArray(list) ? list[i] : 0;
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0;
}

/** The stored track, each value checked on its own, with what `chapters` shows added: it never takes anything away. */
export function readStages(raw: unknown, chapters: ChapterTrack): StageTrack {
  const { stars, times, claimed } = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const old = fromChapters(chapters);
  const best = old.stars.map((s, i) => Math.max(s, at(stars, i, 3)));
  return {
    stars: best,
    times: best.map((s, i) => (s ? at(times, i, Number.MAX_SAFE_INTEGER) : 0)),
    // a newer build's extra bits are cut off, not read as all set
    claimed: old.claimed.map((bits, i) => bits | (at(claimed, i, Number.MAX_SAFE_INTEGER) % 2 ** PER)),
  };
}

/** What the open field's normal chapters show; a best wave counts up to the first uncleared chapter, the last one that could be played. */
export function normalChapters({ cleared, best, stars, opened }: Pick<SaveData, 'cleared' | 'best' | 'stars' | 'opened'>): ChapterTrack {
  return { best: best.map((b, i) => (i > cleared ? 0 : b)), stars, opened };
}

/** The save with what its chapter fields show in its stages, as its next read would give it: for whatever writes those fields. */
export function withChapters(save: SaveData): SaveData {
  return { ...save, stages: readStages(save.stages, normalChapters(save)),
    hardStages: readStages(save.hardStages, { best: save.hardBest, stars: save.hardStars, opened: save.hardOpened }) };
}

/** One mode's stages of a save. */
export const stageTrack = (save: SaveData, hard: boolean): StageTrack => (hard ? save.hardStages : save.stages);

/** The number of a chapter's stage `k` (1 to 5). */
export function stageNumber(chapter: number, k: number): number {
  return (chapter - 1) * PER + k;
}

/** The chapter stage `n` belongs to. */
function chapterOf(n: number): number {
  return Math.ceil(n / PER);
}

export function stageCleared(save: SaveData, n: number, hard: boolean): boolean {
  return (stageTrack(save, hard).stars[n - 1] ?? 0) > 0;
}

/** The first uncleared stage, the one lost tries gather grit on (`save.grit`); null once all are cleared. */
export function firstUncleared(save: SaveData): number | null {
  const i = save.stages.stars.indexOf(0);
  return i < 0 ? null : i + 1;
}

/** Whether a chapter is cleared: its last stage is. */
export function chapterCleared(save: SaveData, chapter: number, hard: boolean): boolean {
  return stageCleared(save, stageNumber(chapter, PER), hard);
}

/** The normal stages' stars in all, 300 at most. */
export function stageStars(save: SaveData): number {
  return save.stages.stars.reduce((sum, s) => sum + s, 0);
}

/** Whether a chapter's hard mode is open: BALANCE.stages.hardStars of its 15 stars. */
export function hardStagesOpen(save: Pick<SaveData, 'stages'>, chapter: number): boolean {
  const from = stageNumber(chapter, 1) - 1;
  return save.stages.stars.slice(from, from + PER).reduce((sum, s) => sum + s, 0) >= BALANCE.stages.hardStars;
}

/** Whether stage `n` can be played: the one before it is cleared; in hard mode, within a chapter whose hard mode is open. */
export function stageOpen(save: SaveData, n: number, hard: boolean): boolean {
  if (n < 1 || n > STAGES) return false;
  if (stageCleared(save, n, hard)) return true;
  if (!hard) return n === 1 || stageCleared(save, n - 1, false);
  const chapter = chapterOf(n);
  return hardStagesOpen(save, chapter) && (n === stageNumber(chapter, 1) || stageCleared(save, n - 1, true));
}

/** Whether stage `n`'s first-clear chest waits: the stage is cleared and its chest not claimed. */
export function stageChestWaiting(save: SaveData, n: number, hard: boolean): boolean {
  const chapter = chapterOf(n);
  return stageCleared(save, n, hard) && !(stageTrack(save, hard).claimed[chapter - 1] & (1 << (n - stageNumber(chapter, 1))));
}

/** How many of BALANCE.blessings the stages' stars have earned, one every BALANCE.stages.blessingStars. */
export function stageBlessings(save: SaveData): number {
  return Math.min(BALANCE.blessings.length, Math.floor(stageStars(save) / BALANCE.stages.blessingStars));
}
