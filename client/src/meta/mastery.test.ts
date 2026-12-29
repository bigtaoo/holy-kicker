import { describe, expect, it } from 'vitest';
import { arenaSetup } from './arenaRun';
import { BALANCE } from './balance';
import { challengeSetup } from './challenge';
import { chooseForm, chosenForm, formChoices, formOf, formOpen, mastered, masteryProgress, mergeMastery, newMastery, noteMastery,
  parseForms, parseMastery, rankFor, rankOf, rankUps, rankWaves } from './mastery';
import { settleRun } from './progress';
import { newSave, parseSave, type SaveData } from './save';
import { newUnlocks } from './unlocks';

const [R1, R2, R3] = BALANCE.mastery.ranks;

function played(staff: number, extra: Partial<SaveData> = {}): SaveData {
  const s = newSave();
  return { ...s, ...extra, mastery: { ...s.mastery, staff } };
}

describe('relic mastery', () => {
  it('ranks a relic by the waves cleared with it', () => {
    expect(rankFor(0)).toBe(0);
    expect(rankFor(R1 - 1)).toBe(0);
    expect(rankFor(R1)).toBe(1);
    expect(rankFor(R2)).toBe(2);
    expect(rankFor(R3 - 1)).toBe(2);
    expect(rankFor(R3 + 1000)).toBe(3);
    expect([1, 2, 3].map(rankWaves)).toEqual([R1, R2, R3]);
    expect(rankOf(played(R2), 'staff')).toBe(2);
    expect(rankOf(played(R2), 'ball')).toBe(0);
    expect(mastered(played(R3), 'staff')).toBe(true);
    expect(mastered(played(R3 - 1), 'staff')).toBe(false);
  });

  it('opens form A at rank 1 and form B at rank 2; the base relic always', () => {
    expect(formOpen(newSave(), 'staff', 0)).toBe(true);
    expect(formOpen(played(R1 - 1), 'staff', 1)).toBe(false);
    expect(formOpen(played(R1), 'staff', 1)).toBe(true);
    expect(formOpen(played(R1), 'staff', 2)).toBe(false);
    expect(formOpen(played(R2), 'staff', 2)).toBe(true);
  });

  it('keeps the picked form per relic and plays it only while it is open', () => {
    const locked = chooseForm(played(R1), 'staff', 2);
    expect(locked.forms.staff).toBe(0);
    const a = chooseForm(played(R1), 'staff', 1);
    expect(a.forms.staff).toBe(1);
    expect(chooseForm(a, 'staff', 1)).toBe(a);
    expect(chosenForm(a, 'staff')).toBe(1);
    expect(chosenForm(a, 'ball')).toBeUndefined();
    // a form picked on a save whose count later shrank (another device's) plays as the base relic
    expect(chosenForm({ ...a, mastery: newMastery() }, 'staff')).toBeUndefined();
    expect(formOf({ ...a, relic: 'staff' })).toEqual({ form: 1 });
    expect(formOf({ ...a, relic: 'ball' })).toEqual({});
    expect(formOf(a, 'staff')).toEqual({ form: 1 });
    expect(chooseForm(a, 'staff', 0).forms.staff).toBe(0);
  });

  it('counts waves and pays the mastery jade once', () => {
    const s = played(R3 - 5);
    expect(noteMastery(s, 'staff', 0)).toBe(s);
    expect(noteMastery(s, 'staff', -3)).toBe(s);
    const near = noteMastery(s, 'staff', 4);
    expect(near.mastery.staff).toBe(R3 - 1);
    expect(near.jade).toBe(s.jade);
    const done = noteMastery(near, 'staff', 3.9);
    expect(done.mastery.staff).toBe(R3 + 2);
    expect(done.jade).toBe(s.jade + BALANCE.mastery.jade);
    expect(noteMastery(done, 'staff', 50).jade).toBe(done.jade);
    expect(s.mastery.staff).toBe(R3 - 5);
  });

  it('lists every rank crossed, lowest first, and shows them as unlocks', () => {
    expect(rankUps(played(0), played(R2))).toEqual([{ relic: 'staff', rank: 1 }, { relic: 'staff', rank: 2 }]);
    expect(rankUps(played(R2), played(R2 + 1))).toEqual([]);
    expect(newUnlocks(played(R1 - 1), played(R1))).toContainEqual({ kind: 'rank', relic: 'staff', rank: 1 });
  });

  it('reads stored counts and forms, anything odd as none, and merges the larger count', () => {
    expect(parseMastery({ staff: 12.7, ball: -4, fish: 'x', beads: Infinity, bowl: 3, sword: 9 })).toEqual({ ball: 0, staff: 12, fish: 0,
      beads: 0, bowl: 3 });
    expect(parseMastery(null)).toEqual(newMastery());
    expect(parseMastery([4])).toEqual(newMastery());
    expect(parseForms({ staff: 2, ball: 3, fish: '1', bowl: 1 })).toEqual({ ball: 0, staff: 2, fish: 0, beads: 0, bowl: 1 });
    expect(mergeMastery({ ...newMastery(), staff: 9, ball: 1 }, { ...newMastery(), staff: 4, fish: 7 })).toEqual({ ball: 1, staff: 9,
      fish: 7, beads: 0, bowl: 0 });
    // an old save has no mastery and plays every relic in its base form
    const old = JSON.parse(JSON.stringify(newSave())) as Record<string, unknown>;
    delete old.mastery;
    delete old.forms;
    const read = parseSave(JSON.stringify(old));
    expect(read.mastery).toEqual(newMastery());
    expect(read.forms.staff).toBe(0);
    const kept = parseSave(JSON.stringify(chooseForm(played(R2), 'staff', 2)));
    expect(kept.mastery.staff).toBe(R2);
    expect(kept.forms.staff).toBe(2);
  });

  it('counts chapter runs with their relic, none without one', () => {
    const s = played(10);
    expect(settleRun(s, { chapter: 1, waves: 7, relic: 'staff' }, () => 0.5).save.mastery.staff).toBe(17);
    expect(settleRun(s, { chapter: 1, waves: 7 }, () => 0.5).save.mastery.staff).toBe(10);
  });

  it('gives the daily and the arena the worn form, never the weekly', () => {
    const s = chooseForm(played(R2, { relic: 'staff', level: 99, cleared: 3, firstRunDone: true }), 'staff', 2);
    const daily = { id: 'd1', seed: 7, waves: 20, chapter: 'furthest' as const, mutator: null, engine: 1, end: 0 };
    expect(challengeSetup(s, daily as never).form).toBe(2);
    expect(arenaSetup(s).form).toBe(2);
    const weekly = { ...daily, loadout: { relic: 'bowl', monk: 'novice', sutras: [], chapter: 2 } };
    expect(challengeSetup(s, weekly as never)).not.toHaveProperty('form');
    expect(challengeSetup({ ...s, relic: 'ball' }, daily as never)).not.toHaveProperty('form');
  });
});

describe('the form picker', () => {
  it('lists the base relic and both forms, the one in play marked', () => {
    const s = chooseForm(played(R1), 'staff', 1);
    expect(formChoices(s, 'staff')).toEqual([
      { form: 0, open: true, chosen: false },
      { form: 1, open: true, chosen: true },
      { form: 2, open: false, chosen: false },
    ]);
    expect(formChoices(newSave(), 'staff').map((c) => c.chosen)).toEqual([true, false, false]);
    expect(masteryProgress(s, 'staff')).toEqual({ rank: 1, waves: R1, goal: R2 });
    expect(masteryProgress(played(R3), 'staff')).toEqual({ rank: 3, waves: R3, goal: null });
  });
});
