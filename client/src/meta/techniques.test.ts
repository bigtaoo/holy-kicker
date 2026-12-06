import { describe, expect, it } from 'vitest';
import { sutraBits } from './unlocks';
import { mergeSaves } from './saveMerge';
import { newSave, parseSave, type SaveData } from './save';
import { chooseTechnique, lessonCards, lessonOf, openTechniques, runTechnique, takeLesson, techniqueOf } from './techniques';

const save = (over: Partial<SaveData>): SaveData => ({ ...newSave(), firstRunDone: true, ...over });

describe('open techniques', () => {
  it('opens none on a new save', () => {
    expect(openTechniques(newSave())).toEqual([]);
  });

  it("opens every spell the Codex has evolved, not the relics' awakenings, in spell order", () => {
    expect(openTechniques(save({ codex: ['staff', 'bomb', 'palm'] }))).toEqual(['palm', 'bomb']);
  });

  it("opens a sutra's spell only with the sutra earned", () => {
    expect(openTechniques(save({ codex: ['halo'] }))).toEqual([]);
    expect(openTechniques(save({ codex: ['halo'], sutras: sutraBits(['halo']) }))).toEqual(['halo']);
  });

  it("adds the first run's lesson", () => {
    expect(openTechniques(save({ codex: ['palm'], lesson: 'knives' }))).toEqual(['palm', 'knives']);
    expect(openTechniques(save({ lesson: 'palm', codex: ['palm'] }))).toEqual(['palm']);
  });

  it('keeps a technique only while it is open', () => {
    expect(techniqueOf('bomb', ['bomb'])).toBe('bomb');
    expect(techniqueOf('bolt', ['bomb'])).toBeNull();
    expect(techniqueOf(7, ['bomb'])).toBeNull();
    expect(lessonOf('bomb')).toBe('bomb');
    expect(lessonOf('staff')).toBeNull();
    expect(runTechnique(save({ codex: ['bolt'], technique: 'bolt' }))).toBe('bolt');
    expect(runTechnique(save({ technique: 'bolt' }))).toBeNull();
  });
});

describe('first run lesson cards', () => {
  it('offers the two spells raised highest, the earlier one first on a tie', () => {
    expect(lessonCards([{ id: 'bomb', level: 2 }, { id: 'incense', level: 4 }, { id: 'knives', level: 2 }])).toEqual(['incense', 'bomb']);
  });

  it('fills a gap from incense, then cymbals', () => {
    expect(lessonCards([])).toEqual(['incense', 'cymbal']);
    expect(lessonCards([{ id: 'bolt', level: 3 }])).toEqual(['bolt', 'incense']);
    expect(lessonCards([{ id: 'incense', level: 3 }])).toEqual(['incense', 'cymbal']);
  });

  it("never offers a sutra's spell", () => {
    expect(lessonCards([{ id: 'halo', level: 5 }, { id: 'palm', level: 1 }])).toEqual(['palm', 'incense']);
  });
});

describe('picking a technique', () => {
  it("takes the first run's lesson as the next run's technique", () => {
    const after = takeLesson(newSave(), 'knives');
    expect(after).toMatchObject({ lesson: 'knives', technique: 'knives' });
    expect(openTechniques(after)).toEqual(['knives']);
    expect(runTechnique(takeLesson(after, 'bomb'))).toBe('bomb');
  });

  it('chooses an open technique or none, never a closed one', () => {
    const s = save({ codex: ['palm', 'bomb'], technique: 'palm' });
    expect(chooseTechnique(s, 'bomb').technique).toBe('bomb');
    expect(chooseTechnique(s, null).technique).toBeNull();
    expect(chooseTechnique(s, 'bolt').technique).toBeNull();
  });
});

describe('techniques in the save', () => {
  it('reads an old save without the fields as none, and keeps valid ones', () => {
    const old = JSON.parse(JSON.stringify(save({ codex: ['palm'] }))) as Record<string, unknown>;
    delete old.technique;
    delete old.lesson;
    expect(parseSave(JSON.stringify(old))).toMatchObject({ technique: null, lesson: null });
    expect(parseSave(JSON.stringify({ ...old, technique: 'palm', lesson: 'bomb' }))).toMatchObject({ technique: 'palm', lesson: 'bomb' });
    expect(parseSave(JSON.stringify({ ...old, technique: 'bolt', lesson: 'nope' }))).toMatchObject({ technique: null, lesson: null });
  });

  it('merges two saves with the technique of the one that played more and either lesson', () => {
    const mine = save({ codex: ['palm', 'bomb'], technique: 'palm', lesson: 'knives', runs: 1 });
    const other = save({ codex: ['bomb'], technique: 'bomb', runs: 5 });
    expect(mergeSaves(mine, other)).toMatchObject({ technique: 'bomb', lesson: 'knives' });
  });
});
