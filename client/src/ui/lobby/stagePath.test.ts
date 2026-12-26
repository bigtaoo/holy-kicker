import { describe, expect, it } from 'vitest';
import { newSave } from '../../meta/save';
import { newStages, stageNumber } from '../../meta/stages';
import { along, ARCH, BOSS, canPick, CHEST, cords, firstPick, FLAT, LANTERN_H, LANTERN_W, openedBy, PATH_W, pathOf, pickOf, PICKED, STAGES,
  stageName, stageSpot, STAR, STARS_MAX, starsWon, type ChapterPath, type PathStage } from './stagePath';

const stage = (state: PathStage['state'], stars = 0, chest: PathStage['chest'] = 'none'): PathStage => ({ state, stars, chest });
const locked = stage('locked');
const path = (stages: PathStage[], patch: Partial<ChapterPath> = {}): ChapterPath => ({
  chapter: 3,
  hard: false,
  stages: [...stages, ...Array<PathStage>(STAGES - stages.length).fill(locked)],
  ...patch,
});

describe('the chapter path', () => {
  it('reads a chapter off the save, on either track', () => {
    const track = newStages();
    track.stars.fill(3, 0, 10);
    [3, 1].forEach((n, i) => (track.stars[stageNumber(3, i + 1) - 1] = n));
    track.claimed[2] = 0b01;
    const save = { ...newSave(), stages: track };
    expect(pathOf(save, 3, false)).toEqual(path([stage('cleared', 3, 'taken'), stage('cleared', 1, 'waiting'), stage('next')]));
    // hard mode opens with twelve stars of a chapter's fifteen
    expect(pathOf(save, 3, true)).toEqual(path([], { hard: true }));
    expect(pathOf(save, 2, true)).toEqual(path([stage('next')], { chapter: 2, hard: true }));
    expect(pathOf(save, 4, false)).toEqual(path([], { chapter: 4 }));
  });

  it('picks the next stage first, then an open one', () => {
    expect(firstPick(path([stage('next')]))).toBe(0);
    expect(firstPick(path([stage('cleared', 1), stage('open'), stage('next')]))).toBe(2);
    expect(firstPick(path([stage('cleared', 1), stage('open')]))).toBe(1);
    expect(firstPick(path([]))).toBeNull();
  });

  it('picks what is left to win in a finished chapter, else its boss', () => {
    const three = stage('cleared', 3);
    expect(firstPick(path([three, three, stage('cleared', 2), three, stage('cleared', 1)]))).toBe(2);
    expect(firstPick(path([three, three, three, three, three]))).toBe(BOSS);
  });

  it('keeps a pick while it can be played', () => {
    const p = path([stage('cleared', 2), stage('next')]);
    expect(pickOf(p, 0)).toBe(0);
    expect(pickOf(p, null)).toBe(1);
    expect(pickOf(p, 2)).toBe(1);
    expect(pickOf(p, 9)).toBe(1);
    expect(canPick(p.stages[2])).toBe(false);
  });

  it('names the stages and what opens a locked one', () => {
    expect(stageName(3, 1, false)).toBe('3-2');
    expect(stageName(3, 1, true)).toBe('H3-2');
    expect(openedBy(path([]), BOSS)).toBe('3-4');
    expect(openedBy(path([], { hard: true }), 1)).toBe('H3-1');
    expect(openedBy(path([]), 0)).toBe('2-5');
    expect(openedBy(path([], { chapter: 1 }), 0)).toBeNull();
  });

  it('counts the stars', () => {
    expect(starsWon(path([stage('cleared', 3), stage('cleared', 2), stage('next')]))).toBe(5);
    expect(STARS_MAX).toBe(15);
  });

  it('lights a cord once the stage before it is cleared', () => {
    expect(cords(ARCH, path([stage('cleared', 1), stage('next')])).map((c) => c.lit)).toEqual([true, false, false]);
  });

  it.each([['arch', ARCH], ['flat', FLAT]])('hangs each cord of the %s from knot to knot, its beads clear of them', (_, form) => {
    cords(form, path([])).forEach((c, i) => {
      expect(c.line[0]).toEqual(stageSpot(form, i).at);
      expect(c.line.at(-1)).toEqual(stageSpot(form, i + 1).at);
      for (const b of c.beads)
        for (const end of [c.line[0], c.line.at(-1)!]) expect(Math.hypot(b.x - end.x, b.y - end.y)).toBeGreaterThan(18);
    });
  });

  it('spreads beads evenly, none on a line too short', () => {
    expect(along([{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 120, y: 0 }], 40, 20).map((p) => p.x)).toEqual([20, 60, 100]);
    expect(along([{ x: 0, y: 0 }, { x: 30, y: 0 }], 10, 20)).toEqual([]);
  });

  it.each([['arch', ARCH], ['flat', FLAT]])('keeps the pieces of the %s inside the card and off each other', (_, form) => {
    const boxes = Array.from({ length: STAGES }, (_, i) => {
      const s = stageSpot(form, i);
      const half = i === BOSS
        ? { x: form.gateR + form.gateRing, y: form.gateR + form.gateRing }
        : { x: (LANTERN_W / 2) * PICKED, y: (LANTERN_H / 2) * PICKED };
      const pic = { l: s.mid.x - half.x, r: s.mid.x + half.x, t: s.mid.y - half.y, b: s.mid.y + half.y };
      const row = { l: s.stars.x - STAR * 1.6, r: s.stars.x + STAR * 1.6, t: s.stars.y - STAR / 2, b: s.stars.y + STAR / 2 };
      const chest = { l: s.chest.x - CHEST / 2, r: s.chest.x + CHEST / 2, t: s.chest.y - CHEST / 2, b: s.chest.y + CHEST / 2 };
      return { pic, row, chest };
    });
    const apart = (a: { l: number; r: number; t: number; b: number }, b: typeof a) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
    boxes.forEach((a, i) => {
      for (const p of [a.pic, a.row, a.chest]) {
        expect(Math.abs(p.l)).toBeLessThan(PATH_W / 2);
        expect(Math.abs(p.r)).toBeLessThan(PATH_W / 2);
        // above the rule's line of 48, or inside the card's rim
        expect(p.b).toBeLessThan(form.rule === null ? form.h - 20 : form.rule - 24);
        // off the total and the leaderboard's button
        for (const [at, w, h] of [[form.total, 200, 48], [form.ranks, 200, 80]] as const)
          expect(apart(p, { l: at.x - w / 2, r: at.x + w / 2, t: at.y - h / 2, b: at.y + h / 2 })).toBe(true);
      }
      expect(apart(a.pic, a.row)).toBe(true);
      expect(apart(a.chest, a.row)).toBe(true);
      for (const b of boxes.slice(i + 1)) {
        for (const p of [a.pic, a.row, a.chest]) for (const q of [b.pic, b.row, b.chest]) expect(apart(p, q)).toBe(true);
      }
    });
  });
});
