import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { MONK_IDS } from '@hk/engine';
import { newerBuild, play, rand, randomSave, type Rand } from './saveArb';
import { readSave, type SaveData } from './save';
import { keep } from './saveKeep';
import { lampsCost } from './lamps';
import { leaderOf, mergeSaves } from './saveMerge';
import { trainCost } from './training';
import { MemoryStore, SAVE_KEY, SaveStore } from './saveStore';
import { hardOpenAt, isCleared } from './progress';
import { chapterCleared, hardStagesOpen, stageBlessings, stageChestWaiting, stageCleared, stageNumber, type StageTrack } from './stages';
import { earnedSutras, starTotal, unlockedRelics } from './unlocks';

// Properties of the cloud merge (docs/cloud-save.md "Merging two saves") and of writing a save
// back past a newer build's fields ("Older builds"), over random saves from saveArb. Each case
// runs from its own seed, and a failure names it: `forSeeds` replays one with HK_SEED=<seed>.

const CASES = Number(process.env.HK_CASES) || 300;
const only = process.env.HK_SEED;
const seeds = only ? [Number(only)] : Array.from({ length: CASES }, (_, i) => 0x5eed + i * 7919);

function forSeeds(test: (r: Rand) => void): void {
  for (const seed of seeds) {
    try {
      test(rand(seed));
    } catch (e) {
      if (e instanceof Error) e.message = `seed ${seed} (HK_SEED=${seed}): ${e.message}`;
      throw e;
    }
  }
}

type Pair = { a: SaveData; b: SaveData; mode: string };

/** Two copies of one player: unrelated saves, a tie on the leader's keys, or one played on from the other. */
function pair(r: Rand): Pair {
  const a = randomSave(r);
  switch (r.int(3)) {
    case 0:
      return { a, b: randomSave(r), mode: 'apart' };
    case 1: {
      const b = randomSave(r);
      return { a, b: readSave({ ...b, runs: a.runs, cleared: a.cleared, level: a.level, xp: a.xp, chapter: 1 }), mode: 'tie' };
    }
    default:
      return r.chance(0.5) ? { a, b: play(r, a), mode: 'later' } : { a: play(r, a), b: a, mode: 'earlier' };
  }
}

const bitsOf = (n: number) => Array.from({ length: 31 }, (_, i) => n & (1 << i)).filter(Boolean);
const covers = (big: number, small: number) => (big & small) === small;
const atLeast = (m: readonly number[], x: readonly number[]) => x.every((v, i) => (m[i] ?? 0) >= v);
const wordsCover = (m: readonly number[], x: readonly number[]) => x.every((v, i) => covers(m[i] ?? 0, v));

/** What a merge may never lose from `x`, one side of it. */
function keepsProgress(m: SaveData, x: SaveData): void {
  for (const k of ['runs', 'kills', 'trained', 'cleared', 'gifts', 'bestStreak'] as const) expect(m[k], k).toBeGreaterThanOrEqual(x[k]);
  expect(m.level > x.level || (m.level === x.level && m.xp >= x.xp), 'level and xp').toBe(true);
  if (x.firstRunDone) expect(m.firstRunDone).toBe(true);
  if (x.firstDay) expect(m.firstDay).toBeGreaterThan(0);
  if (x.firstDay) expect(m.firstDay).toBeLessThanOrEqual(x.firstDay);
  for (const k of ['best', 'stars', 'hardBest', 'hardStars'] as const) expect(atLeast(m[k], x[k]), k).toBe(true);
  for (const k of ['times', 'hardTimes'] as const) x[k].forEach((t, i) => t && expect(m[k][i], `${k}[${i}]`).toBeGreaterThan(0));
  for (const k of ['times', 'hardTimes'] as const) x[k].forEach((t, i) => t && expect(m[k][i], `${k}[${i}]`).toBeLessThanOrEqual(t));
  for (const k of ['chests', 'opened', 'hardChests', 'hardOpened', 'achieved'] as const) expect(wordsCover(m[k], x[k]), k).toBe(true);
  for (const k of ['monks', 'seen'] as const) expect(covers(m[k], x[k]), k).toBe(true);
  for (const k of ['stages', 'hardStages'] as const) {
    expect(atLeast(m[k].stars, x[k].stars), `${k} stars`).toBe(true);
    expect(wordsCover(m[k].claimed, x[k].claimed), `${k} chests`).toBe(true);
    x[k].times.forEach((t, i) => t && expect(m[k].times[i], `${k} time ${i}`).toBeGreaterThan(0));
    x[k].times.forEach((t, i) => t && expect(m[k].times[i], `${k} time ${i}`).toBeLessThanOrEqual(t));
  }
  expect(m.codex).toEqual(expect.arrayContaining(x.codex));
  expect(m.foes).toEqual(expect.arrayContaining(x.foes));
  x.dyes.owned.forEach((words, i) => expect(wordsCover(m.dyes.owned[i], words), `dyes ${i}`).toBe(true));
  expect(m.dyes.at, 'dyes').toBeGreaterThanOrEqual(x.dyes.at);
  expect(m.trial.cleared).toEqual(expect.arrayContaining(x.trial.cleared));
  if (m.trial.season === x.trial.season) expect(m.trial.best, 'trial').toBeGreaterThanOrEqual(x.trial.best);
  if (m.trial.season === x.trial.season) expect(m.trial.stages ?? 0, 'trial stages').toBeGreaterThanOrEqual(x.trial.stages ?? 0);
  expect(m.trial.season, 'trial').toBeGreaterThanOrEqual(x.trial.season);
  expect(m.prefs.at, 'prefs').toBeGreaterThanOrEqual(x.prefs.at);
  // a code either save was paid stays paid (the newest CODES_KEPT), the same event's lanterns never drop
  for (const id of x.codes.slice(-8)) expect(m.codes, 'codes').toContain(id);
  if (m.event.id === x.event.id) expect(m.event.points, 'lanterns').toBeGreaterThanOrEqual(x.event.points);
  expect(m.lastDay).toBeGreaterThanOrEqual(x.lastDay);
  expect(unlockedRelics(m), 'relics').toEqual(expect.arrayContaining(unlockedRelics(x)));
  expect(earnedSutras(m), 'sutras').toEqual(expect.arrayContaining(earnedSutras(x)));
  expect(Object.keys(m.arms)).toEqual(expect.arrayContaining(Object.keys(x.arms)));
  if (x.tester) expect(m.tester).toBe(true);
  if (x.dice) expect(m.dice).toBeGreaterThan(0);
  for (const [id, n] of Object.entries(x.mastery)) expect(m.mastery[id as never], `mastery ${id}`).toBeGreaterThanOrEqual(n);
}

/** The copper the leader's wallet holds after paying for the lamps and nodes only `trail` had (docs/cloud-save.md). */
function ledCopper(lead: SaveData, trail: SaveData): number {
  return Math.max(0, lead.copper - lampsCost(lead.lamps, trail.lamps) - trainCost(lead.trained, trail.trained));
}

/** The fields the leader decides (docs/cloud-save.md): the wallet, the gear, the selections. */
const LED = ['copper', 'jade', 'relic', 'chapter', 'monk', 'hard', 'patrol', 'grit', 'challenge', 'weeks', 'forms'] as const;

describe('mergeSaves, over random pairs', () => {
  it('never loses progress, an unlock or a purchase from either side', () => {
    forSeeds((r) => {
      const { a, b } = pair(r);
      const m = mergeSaves(a, b);
      keepsProgress(m, a);
      keepsProgress(m, b);
    });
  });

  it('takes the wallet, the gear and the selections from the save that played more', () => {
    forSeeds((r) => {
      const { a, b } = pair(r);
      const m = mergeSaves(a, b);
      const lead = leaderOf(a, b) === 'mine' ? a : b;
      expect(m.copper).toBe(ledCopper(lead, lead === a ? b : a));
      for (const k of LED) {
        // a selection the merged progress no longer allows is checked again, as on load; the copper pays for the trail's lamps and nodes
        if (k === 'chapter' || k === 'hard' || k === 'relic' || k === 'copper') continue;
        expect(m[k], k).toEqual(lead[k]);
      }
      expect(m.chapter).toBe(Math.min(lead.chapter, m.cleared + 1));
      expect(m.relic).toBe(lead.relic);
      // every copy the leader owns is still there (a relic the trail unlocked may add its first copy)
      for (const [item, counts] of Object.entries(lead.gear)) expect(atLeast(m.gear[item as never], counts), item).toBe(true);
    });
  });

  it("keeps the later day's counters, and of the same day the most of each and every claim", () => {
    forSeeds((r) => {
      const { a, b } = pair(r);
      const m = mergeSaves(a, b).daily;
      if (a.daily.day !== b.daily.day) {
        expect(m).toEqual(a.daily.day > b.daily.day ? a.daily : b.daily);
        return;
      }
      for (const k of ['free', 'adChests', 'copperChests', 'quickAds', 'quickJade'] as const)
        expect(m[k], k).toBe(Math.max(a.daily[k], b.daily[k]));
      if (JSON.stringify(a.daily.tasks) !== JSON.stringify(b.daily.tasks)) return;
      expect(m.claimed).toBe(a.daily.claimed | b.daily.claimed);
      m.progress.forEach((p, i) => expect(p).toBe(Math.max(a.daily.progress[i], b.daily.progress[i])));
    });
  });

  it('is the same both ways round when one save played more, and a tie keeps this device', () => {
    forSeeds((r) => {
      const { a, b, mode } = pair(r);
      const ab = mergeSaves(a, b);
      const ba = mergeSaves(b, a);
      if (leaderOf(a, b) !== leaderOf(b, a)) {
        expect(ab, mode).toEqual(ba);
        return;
      }
      // a tie: each device keeps its own wallet and selections; all the progress agrees
      expect(ab.copper).toBe(ledCopper(a, b));
      expect(ba.copper).toBe(ledCopper(b, a));
      for (const k of LED) {
        if (k === 'chapter' || k === 'hard' || k === 'copper') continue;
        expect(ab[k], k).toEqual(a[k]);
        expect(ba[k], k).toEqual(b[k]);
      }
      const progress = ['cleared', 'best', 'stars', 'chests', 'opened', 'runs', 'kills', 'codex', 'monks', 'achieved', 'times',
        'bestStreak', 'firstDay', 'stages', 'hardStages'] as const;
      for (const k of progress) expect(ab[k], k).toEqual(ba[k]);
    });
  });

  it('changes nothing merged again with either side, or with itself', () => {
    forSeeds((r) => {
      const { a, b } = pair(r);
      const m = mergeSaves(a, b);
      expect(mergeSaves(m, m)).toEqual(m);
      expect(mergeSaves(m, a)).toEqual(m);
      expect(mergeSaves(m, b)).toEqual(m);
    });
  });

  it('merges three devices to the same progress in any order', () => {
    forSeeds((r) => {
      const a = randomSave(r);
      const b = play(r, a);
      const c = play(r, a);
      const one = mergeSaves(mergeSaves(a, b), c);
      const two = mergeSaves(a, mergeSaves(c, b));
      for (const k of ['cleared', 'best', 'stars', 'chests', 'opened', 'runs', 'kills', 'monks', 'achieved', 'stages',
        'hardStages'] as const)
        expect(one[k], k).toEqual(two[k]);
      expect([...one.codex].sort()).toEqual([...two.codex].sort());
      expect(earnedSutras(one)).toEqual(earnedSutras(two));
      expect(unlockedRelics(one)).toEqual(unlockedRelics(two));
    });
  });
});

describe('an older save, from before the yard stages', () => {
  /** `s` as the version 10 build stored it: the same player, its stages unknown to that build. */
  const before = (s: SaveData) => readSave({ ...s, version: 10, stages: undefined, hardStages: undefined });

  it('loses no star blessing, no hard mode and no waiting chest', () => {
    forSeeds((r) => {
      const s = before(randomSave(r));
      expect(stageBlessings(s)).toBeGreaterThanOrEqual(BALANCE.blessings.filter((b) => starTotal(s) >= b.stars).length);
      for (let c = 1; c <= BALANCE.chapters; c++) {
        expect(chapterCleared(s, c, false), `chapter ${c}`).toBe(isCleared(s, c));
        expect(chapterCleared(s, c, true), `hard ${c}`).toBe(isCleared(s, c, true));
        expect(hardStagesOpen(s, c), `hard mode ${c}`).toBe(hardOpenAt(s, c));
        for (let k = 1; k <= BALANCE.stages.perChapter; k++) {
          const waits = !(s.opened[c - 1] & (1 << (k - 1)));
          if (stageCleared(s, stageNumber(c, k), false))
            expect(stageChestWaiting(s, stageNumber(c, k), false), `chest ${c}-${k}`).toBe(waits);
        }
      }
      expect([...s.stages.times, ...s.hardStages.times].some(Boolean)).toBe(false);
    });
  });

  it('merges with a save of this version into the union of both, both ways round', () => {
    forSeeds((r) => {
      const { a, b } = pair(r);
      const old = before(a);
      const m = mergeSaves(old, b);
      keepsProgress(m, old);
      keepsProgress(m, b);
      for (const k of ['stages', 'hardStages'] as const) expect(mergeSaves(b, old)[k], k).toEqual(m[k]);
    });
  });
});

/** The save `raw` stored, read, changed to `data` and written back, as SaveStore does. */
function writeBack(data: SaveData, seen: SaveData, raw: Record<string, unknown>): Record<string, unknown> {
  return keep(data, seen, raw) as Record<string, unknown>;
}

describe('keep, over saves a newer build wrote', () => {
  it('writes an unchanged save back exactly as stored', () => {
    forSeeds((r) => {
      const raw = newerBuild(r, randomSave(r));
      const seen = readSave(raw);
      expect(writeBack(seen, seen, raw)).toEqual(raw);
    });
  });

  it('reads back what this build changed, whatever the newer build had added', () => {
    forSeeds((r) => {
      const raw = newerBuild(r, randomSave(r));
      const seen = readSave(raw);
      const data = play(r, seen);
      expect(readSave(writeBack(data, seen, raw))).toEqual(data);
    });
  });

  it("keeps the newer build's chapters, bits, items, keys and evolutions", () => {
    forSeeds((r) => {
      const raw = newerBuild(r, randomSave(r));
      const seen = readSave(raw);
      const out = writeBack(play(r, seen), seen, raw);
      for (const [k, v] of Object.entries(raw)) {
        expect(out, k).toHaveProperty([k]);
        if (Array.isArray(v) && typeof v[0] !== 'object' && k !== 'codex' && k !== 'foes' && k !== 'weeks')
          expect((out[k] as unknown[]).length, k).toBeGreaterThanOrEqual(v.length);
      }
      const width = (k: string, n: number) => (raw[k] as number) - ((raw[k] as number) % 2 ** n);
      expect(covers(out.monks as number, width('monks', MONK_IDS.length)), 'monks').toBe(true);
      expect(covers(out.seen as number, width('seen', 8)), 'seen').toBe(true);
      for (const k of ['chests', 'opened', 'hardChests', 'hardOpened']) {
        (raw[k] as number[]).forEach((v, i) => {
          for (const bit of bitsOf(v))
            if (bit >= 2 ** BALANCE.chests.length) expect(covers((out[k] as number[])[i], bit), `${k}[${i}]`).toBe(true);
        });
      }
      if ((raw.codex as string[]).includes('someday-evolution')) expect(out.codex).toContain('someday-evolution');
      if ((raw.foes as string[]).includes('someday-foe')) expect(out.foes).toContain('someday-foe');
      if ('subtitles' in (raw.prefs as object)) expect(out.prefs).toHaveProperty('subtitles');
      const dyes = raw.dyes as { owned: number[][] } & Record<string, unknown>;
      const keptDyes = out.dyes as { owned: number[][] } & Record<string, unknown>;
      for (const bit of bitsOf(dyes.owned[0][0] ?? 0))
        if (bit >= 2 ** BALANCE.dyes.list.length) expect(covers(keptDyes.owned[0][0], bit), 'dyes').toBe(true);
      expect(keptDyes.owned[0].length, 'dyes').toBeGreaterThanOrEqual(dyes.owned[0].length);
      if ('shine' in dyes) expect(keptDyes).toHaveProperty('shine');
      const stages = raw.stages as StageTrack;
      const keptStages = out.stages as StageTrack;
      expect(Object.keys(keptStages)).toEqual(expect.arrayContaining(Object.keys(stages)));
      expect(keptStages.stars.length, 'stages').toBe(stages.stars.length);
      expect(wordsCover(keptStages.claimed, stages.claimed), 'stage chests').toBe(true);
      const gear = raw.gear as Record<string, number[]>;
      const kept = out.gear as Record<string, number[]>;
      if (gear.hat) expect(kept.hat).toEqual(gear.hat);
      for (const [item, counts] of Object.entries(gear)) expect(kept[item].length, item).toBeGreaterThanOrEqual(counts.length);
    });
  });

  it('keeps all of it over many sessions in the store', () => {
    forSeeds((r) => {
      const raw = newerBuild(r, randomSave(r));
      const kv = new MemoryStore();
      kv.setItem(SAVE_KEY, JSON.stringify(raw));
      let last = readSave(raw);
      for (let n = 0; n < 4; n++) {
        const store = new SaveStore(kv);
        expect(store.load()).toEqual(last);
        last = play(r, last);
        store.save(last);
      }
      const out = JSON.parse(kv.getItem(SAVE_KEY) as string) as Record<string, unknown>;
      expect(readSave(out)).toEqual(last);
      for (const k of Object.keys(raw)) expect(out, k).toHaveProperty([k]);
      if ((raw.gear as Record<string, unknown>).hat)
        expect((out.gear as Record<string, unknown>).hat).toEqual((raw.gear as Record<string, unknown>).hat);
    });
  });
});
