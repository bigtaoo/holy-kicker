import type { ChapterPath, PathStage } from './stagePath';

// Dev only: ?path (new, half, done or hard; half when left bare) shows the lobby's chapter card as
// its five stages with made-up progress, until the save keeps the real one (docs/yard-design.md
// section 9). Whatever chapter the card shows gets the same; picks and opened chests last until the
// page is loaded again. A release never calls setPathDemo, and its lobby never asks.

type Row = [PathStage['state'], number, PathStage['chest']];

const locked: Row = ['locked', 0, 'none'];
const KINDS: Record<string, Row[]> = {
  new: [['next', 0, 'none'], locked, locked, locked, locked],
  half: [['cleared', 3, 'taken'], ['cleared', 2, 'waiting'], ['next', 0, 'none'], locked, locked],
  done: [['cleared', 3, 'taken'], ['cleared', 2, 'taken'], ['cleared', 3, 'taken'], ['cleared', 1, 'taken'], ['cleared', 2, 'waiting']],
  hard: [['cleared', 3, 'taken'], ['cleared', 1, 'taken'], ['cleared', 2, 'waiting'], ['cleared', 1, 'taken'], ['next', 0, 'none']],
};

interface DemoPath {
  path: ChapterPath;
  /** The player's pick, null until there is one. */
  picked: number | null;
}

let kind: Row[] | null = null;
let shown: DemoPath | null = null;

/** Turns the demo on (`null`: off). */
export function setPathDemo(name: string | null): void {
  kind = name === null ? null : KINDS[name] ?? KINDS.half;
  shown = null;
}

/** The made-up path of the shown chapter, or null without the switch; `?path=hard` is always in hard mode. */
export function pathDemo(chapter: number, saveHard: boolean): DemoPath | null {
  if (!kind) return null;
  const hard = saveHard || kind === KINDS.hard;
  if (shown?.path.chapter !== chapter || shown.path.hard !== hard) {
    shown = { path: { chapter, hard, stages: kind.map(([state, stars, chest]) => ({ state, stars, chest })) }, picked: null };
  }
  return shown;
}
