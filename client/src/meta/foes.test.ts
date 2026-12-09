import { CHAPTER_BOSSES, CHAPTER_ELITES, CHAPTER_MOBS, CHAPTER_PACKS, MOB_KINDS, NIGHT_KINDS, WAVES } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { FOE_HOME, FOE_IDS, foeEntries, foeRank, mergeFoes, metBefore, noteFoes, type FoeId } from './foes';

describe('FOE_HOME', () => {
  it('names every mob, elite and boss of the engine, each once (the puppets are the puppeteer)', () => {
    const all = new Set<string>([...Object.keys(MOB_KINDS).filter((k) => k !== 'puppet'), ...CHAPTER_ELITES, ...CHAPTER_BOSSES,
      ...NIGHT_KINDS]);
    expect(new Set(FOE_IDS)).toEqual(all);
  });

  it('puts each enemy on a map no later than the first one it walks', () => {
    CHAPTER_MOBS.forEach((mobs, m) => mobs.forEach((k) => expect(FOE_HOME[k.kind as FoeId], k.kind).toBeLessThanOrEqual(m + 1)));
    CHAPTER_PACKS.forEach((p, m) => expect(FOE_HOME[p.kind as FoeId], p.kind).toBeLessThanOrEqual(m + 1));
    CHAPTER_ELITES.forEach((e, m) => expect(FOE_HOME[e], e).toBeLessThanOrEqual(m + 1));
    CHAPTER_BOSSES.forEach((b, m) => expect(FOE_HOME[b], b).toBe(m + 1));
  });

  it('lists the maps in order', () => {
    const homes = FOE_IDS.map((id) => FOE_HOME[id]);
    expect(homes).toEqual([...homes].sort((a, b) => a - b));
  });
});

describe('foeRank and foeEntries', () => {
  it('tells mobs, elites and bosses apart', () => {
    expect(foeRank('chaser')).toBe('mob');
    expect(foeRank('doorGod')).toBe('elite');
    expect(foeRank('demon')).toBe('boss');
    expect(foeRank('puppeteer')).toBe('boss');
  });

  it('gives every entry with whether it was met', () => {
    const e = foeEntries(['crow']);
    expect(e).toHaveLength(FOE_IDS.length);
    expect(e.find((x) => x.id === 'crow')).toEqual({ id: 'crow', seen: true, map: 1, rank: 'mob' });
    expect(e.filter((x) => x.seen)).toHaveLength(1);
  });
});

describe('mergeFoes', () => {
  it('joins lists in codex order, unknown ids and repeats dropped', () => {
    expect(mergeFoes(['demon', 'crow', 'x', 7], ['chaser', 'crow'], undefined)).toEqual(['chaser', 'crow', 'demon']);
    expect(mergeFoes(['toString', '__proto__'])).toEqual([]);
  });
});

describe('metBefore', () => {
  const best = (...b: number[]) => [...b, ...new Array<number>(20 - b.length).fill(0)];

  it('knows nothing of a save that never played', () => {
    expect(metBefore(0, best())).toEqual([]);
  });

  it('gives a reached map the mobs that join by the best wave', () => {
    expect(metBefore(0, best(4))).toEqual(['chaser', 'runner']);
    const late = metBefore(0, best(WAVES.eliteEvery));
    expect(late).toContain('charger');
    expect(late).not.toContain('abbot');
  });

  it('gives a cleared map every enemy at home there', () => {
    const one = metBefore(1, best(50, 3));
    // no old save met a late mob before its chapter, nor any night boss
    const late = ['mask', 'fuse', 'serpent', 'bell'];
    expect(one).toEqual(expect.arrayContaining(FOE_IDS.filter((id) => FOE_HOME[id] === 1 && !late.includes(id))));
    expect(one).toContain('emerger');
    expect(one).not.toContain('clam');
    expect(one).not.toContain('mask');
    expect(metBefore(20, best(...new Array<number>(20).fill(50)))).not.toContain('puppeteer');
  });

  it('gives a late mob only once its first chapter is cleared', () => {
    const fifty = (n: number) => best(...new Array<number>(n).fill(50));
    expect(metBefore(11, fifty(11))).toContain('mask');
    expect(metBefore(11, fifty(11))).not.toContain('fuse');
    expect(metBefore(12, fifty(12))).not.toContain('serpent');
    expect(metBefore(16, fifty(16))).toEqual(expect.arrayContaining(['mask', 'serpent', 'fuse']));
  });

  it('takes the further of two chapters on one map, and no elite on map 5', () => {
    const b = best(50, 50, 50, 50, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, WAVES.eliteEvery);
    const m = metBefore(4, b);
    expect(m).toContain('monk');
    expect(m).not.toContain('demon');
    expect(m.filter((id) => FOE_HOME[id] === 5)).not.toContain('doorGod');
  });
});

describe('noteFoes', () => {
  const mob = (kind: string, more: object = {}) => ({ kind, t: 0, hp: 10, ...more }) as never;
  it('adds the horde, elites and boss on the field, not an emerger still under the ground or a fallen mob', () => {
    const seen = new Set<FoeId>(['chaser']);
    noteFoes({ mobs: [mob('chaser'), mob('jar'), mob('emerger', { t: 5 }), mob('rat', { hp: 0 })], elites: [{ kind: 'charger' } as never],
      boss: { kind: 'abbot' } as never }, seen);
    expect([...seen].sort()).toEqual(['abbot', 'charger', 'chaser', 'jar']);
    noteFoes({ mobs: [mob('emerger')], elites: [], boss: null }, seen);
    expect(seen.has('emerger')).toBe(true);
  });
});
