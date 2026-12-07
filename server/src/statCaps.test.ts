import { fileURLToPath } from 'node:url';
import { DEFAULT_RUN, STATS, type RunConfig, type StatBonus } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { LIMITS } from './protocol';
import { CURRENT_ENGINE, chapterConfig, rankedConfig, resimulate } from './resim';
import { CHALLENGE_CAPS, CHAPTER_CAPS, FIRST_CHAPTER_CAPS, chapterCaps, withinCap, type StatCaps } from './statCaps';
import { play } from './testPlay';

// The caps against the client's own sums of a save that has everything, and a forged run that
// claims one point more than that refused where an honest one passes.

/** Only the engine's stats of `caps` (training also lists copper, which is no run stat). */
const asBonus = (caps: StatCaps): StatBonus => Object.fromEntries(STATS.filter((s) => (caps[s] ?? 0) > 0).map((s) => [s, caps[s]]));

// the client's modules, by a path the server's typecheck does not follow (they reach for its DOM types)
const meta = (name: string) => import(/* @vite-ignore */ fileURLToPath(new URL(`../../client/src/meta/${name}`, import.meta.url)));

describe('the stat caps', () => {
  it('are what the client sums for a save with every item at its best tier, the whole training line and every blessing', async () => {
    const { itemStats } = await meta('gear.ts');
    const { trainNode } = await meta('training.ts');
    const { BALANCE } = await meta('balance.ts');
    const want: Record<string, number> = {};
    const add = (stat: string, n: number) => (want[stat] = (want[stat] ?? 0) + n);
    for (const slot of Object.keys(BALANCE.gear.items)) {
      const item = slot === 'relic' ? 'staff' : slot;
      const top = BALANCE.gear.items[slot].main[Object.keys(BALANCE.gear.items[slot].main)[0]].length - 1;
      for (const [stat, n] of Object.entries(itemStats(item, top) as Record<string, number>)) add(stat, n);
    }
    for (let n = 1; n <= BALANCE.training.nodes; n++) {
      const node = trainNode(n);
      if (node.stat !== 'revive') add(node.stat, node.value);
    }
    for (const b of BALANCE.blessings) add(b.stat, b.n);
    expect(CHALLENGE_CAPS).toEqual(want);
    for (const [stat, n] of Object.entries(BALANCE.grit.bonus as Record<string, number>)) add(stat, n * BALANCE.grit.max);
    expect(CHAPTER_CAPS).toEqual(want);
    for (const [stat, n] of Object.entries(BALANCE.novice.bonus as Record<string, number>)) add(stat, n);
    expect(FIRST_CHAPTER_CAPS).toEqual(want);
  });

  it('give the novice\'s head start to chapter 1 in normal mode only', () => {
    expect(chapterCaps(1, false)).toBe(FIRST_CHAPTER_CAPS);
    expect(chapterCaps(1, true)).toBe(CHAPTER_CAPS);
    expect(chapterCaps(7, false)).toBe(CHAPTER_CAPS);
    expect(FIRST_CHAPTER_CAPS.attack).toBeGreaterThan(CHAPTER_CAPS.attack);
    expect(CHAPTER_CAPS.attack).toBeGreaterThan(CHALLENGE_CAPS.attack);
  });

  it('take whole numbers from 0 to the cap, and nothing on a stat no save raises', () => {
    expect(withinCap(CHALLENGE_CAPS, 'attack', CHALLENGE_CAPS.attack)).toBe(true);
    expect(withinCap(CHALLENGE_CAPS, 'attack', 0)).toBe(true);
    expect(withinCap(CHALLENGE_CAPS, 'attack', CHALLENGE_CAPS.attack + 1)).toBe(false);
    expect(withinCap(CHALLENGE_CAPS, 'attack', -1)).toBe(false);
    expect(withinCap(CHALLENGE_CAPS, 'attack', 2.5)).toBe(false);
    expect(withinCap(CHALLENGE_CAPS, 'attack', '5')).toBe(false);
    const none = STATS.find((s) => !(s in CHAPTER_CAPS));
    if (none) {
      expect(withinCap(CHAPTER_CAPS, none, 0)).toBe(true);
      expect(withinCap(CHAPTER_CAPS, none, 1)).toBe(false);
    }
  });
});

describe('a run with the most a save can carry', () => {
  const config = (bonus: StatBonus, o: Partial<RunConfig> = {}): RunConfig =>
    ({ ...DEFAULT_RUN, seed: 4242, waves: LIMITS.waves, revives: 1, firstRun: false, mutator: null, chapter: 1, bonus, ...o });
  const MAXED = play(config(asBonus(FIRST_CHAPTER_CAPS)), 1800);

  it('passes the chapter board\'s re-simulation', () => {
    expect(resimulate(MAXED.replay, MAXED.run, CURRENT_ENGINE, chapterConfig).ok).toBe(true);
  });

  it('is refused with one point more on any stat', () => {
    for (const stat of Object.keys(asBonus(FIRST_CHAPTER_CAPS))) {
      const bonus = { ...(MAXED.replay.config.bonus as Record<string, number>), [stat]: FIRST_CHAPTER_CAPS[stat] + 1 };
      const forged = { ...MAXED.replay, config: { ...MAXED.replay.config, bonus } };
      expect(resimulate(forged, MAXED.run, CURRENT_ENGINE, chapterConfig), stat).toEqual({ ok: false, why: 'config' });
    }
  });

  it('is refused the novice\'s head start in hard mode or on a later chapter', () => {
    const c = MAXED.replay.config as unknown as Record<string, unknown>;
    expect(chapterConfig({ ...c, hard: true }, { ...MAXED.run, hard: true })).toBeNull();
    expect(chapterConfig({ ...c, chapter: 2 }, { ...MAXED.run, chapter: 2 })).toBeNull();
    const plain = { ...c, bonus: asBonus(CHAPTER_CAPS) };
    expect(chapterConfig({ ...plain, hard: true }, { ...MAXED.run, hard: true })).not.toBeNull();
    expect(chapterConfig({ ...plain, chapter: 2 }, { ...MAXED.run, chapter: 2 })).not.toBeNull();
  });

  it('on a challenge or in the arena, carries no grit or head start', () => {
    const c = { ...(MAXED.replay.config as unknown as Record<string, unknown>), revives: 0 };
    expect(rankedConfig({ ...c, bonus: asBonus(CHALLENGE_CAPS) })).not.toBeNull();
    expect(rankedConfig({ ...c, bonus: asBonus(CHAPTER_CAPS) })).toBeNull();
    const arena = { ...c, arena: true, waves: LIMITS.arenaWaves };
    const run = { ...MAXED.run, arena: true };
    expect(chapterConfig({ ...arena, bonus: asBonus(CHALLENGE_CAPS) }, run)).not.toBeNull();
    expect(chapterConfig({ ...arena, bonus: asBonus(CHAPTER_CAPS) }, run)).toBeNull();
  });

  it('is refused a negative stat', () => {
    const c = MAXED.replay.config as unknown as Record<string, unknown>;
    expect(chapterConfig({ ...c, bonus: { attack: -5 } }, MAXED.run)).toBeNull();
  });
});
