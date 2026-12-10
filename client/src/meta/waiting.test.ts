import { describe, expect, it } from 'vitest';
import { newWeekly, weekKey } from './goals';
import { BALANCE } from './balance';
import { seasonOf } from './season';
import { lampsCost } from './lamps';
import { newSave } from './save';
import { trainNode } from './training';
import { openChest } from './shop';
import { affordableTraining, lobbyWaiting, lossStep, mergesReady, tabWaiting, takeStep, tasksWaiting, waitingCount } from './waiting';
import { claimGift } from './welcome';
import { newProgress } from './events';

const HOUR = 3600 * 1000;

const played = { ...newSave(), firstRunDone: true, level: 5 };

describe('lobby waiting', () => {
  it("counts only the Shop's free chest on a fresh save", () => {
    const w = lobbyWaiting(newSave(), 0);
    expect(w).toEqual({ chests: 0, tasks: 0, goals: 0, merit: 0, achievements: 0, trial: 0, lamps: false, train: false, shop: true,
      gift: false, event: 0, patrol: false });
    expect(waitingCount(w)).toBe(1);
    const taken = openChest(newSave(), 0, 'free', () => 0.5)!.save;
    expect(waitingCount(lobbyWaiting(taken, 0))).toBe(0);
  });

  it('counts a return gift waiting and the lantern steps reached on the Play tab', () => {
    const at = new Date(2026, 11, 22, 12).getTime();
    const done = { ...played, gifts: BALANCE.welcome.length };
    expect(lobbyWaiting(done, at).gift).toBe(false);
    const back = { ...done, back: { day: 20261222, tier: 0, given: 0, giftDay: 0 } };
    expect(lobbyWaiting(back, at).gift).toBe(true);
    const fair = BALANCE.events.schedule.find((e) => e.template === 'lanterns' && e.from <= 20261222 && 20261222 <= e.to)!;
    const lit = { ...done, event: { ...newProgress(fair.id), points: BALANCE.events.templates.lanterns.steps[1].at } };
    const w = lobbyWaiting(lit, Date.UTC(2026, 11, 22, 12));
    expect(w.event).toBe(2);
    expect(tabWaiting(w, 'play')).toBe(tabWaiting(lobbyWaiting(done, Date.UTC(2026, 11, 22, 12)), 'play') + 2);
    expect(lobbyWaiting({ ...lit, firstRunDone: false }, Date.UTC(2026, 11, 22, 12)).event).toBe(0);
  });

  it("counts today's welcome gift until it is claimed", () => {
    const at = new Date(2026, 9, 5, 12).getTime();
    const old = { ...played, runs: 12 };
    expect(lobbyWaiting(old, at).gift).toBe(true);
    expect(tabWaiting(lobbyWaiting(old, at), 'play')).toBe(tabWaiting(lobbyWaiting(claimGift(old, at)!.save, at), 'play') + 1);
    expect(lobbyWaiting(claimGift(old, at)!.save, at).gift).toBe(false);
    expect(lobbyWaiting({ ...old, firstRunDone: false }, at).gift).toBe(false);
  });

  it('counts the patrol once it is full, as its badge shows', () => {
    const now = new Date(2026, 9, 5, 12).getTime();
    const full = { ...played, patrol: now - BALANCE.patrol.capHours * HOUR };
    expect(lobbyWaiting(full, now).patrol).toBe(true);
    expect(lobbyWaiting({ ...full, patrol: now - HOUR }, now).patrol).toBe(false);
    expect(lobbyWaiting({ ...full, firstRunDone: false }, now).patrol).toBe(false);
  });

  it('counts the lamps on the Tasks button only when the copper reaches the next title', () => {
    const now = new Date(2026, 9, 5, 12).getTime();
    const L = BALANCE.lamps;
    const open = { ...played, level: 30, cleared: L.opens, copper: lampsCost(0, L.titleEvery) };
    const w = lobbyWaiting(open, now);
    expect(w.lamps).toBe(true);
    expect(tasksWaiting(w)).toBe(tasksWaiting({ ...w, lamps: false }) + 1);
    // one lamp affordable is not enough, and closed lamps never count
    expect(lobbyWaiting({ ...open, copper: lampsCost(0, 1) }, now).lamps).toBe(false);
    expect(lobbyWaiting({ ...open, cleared: L.opens - 1 }, now).lamps).toBe(false);
  });

  it("adds the tabs' badges up to the count the results screen names", () => {
    const now = new Date(2026, 9, 5, 12).getTime();
    const save = {
      ...played,
      runs: 12,
      copper: 1e6,
      patrol: now - BALANCE.patrol.capHours * HOUR,
      chests: [0b111, 0, 0, 0, 0],
      opened: [0b1, 0, 0, 0, 0],
      merit: { season: seasonOf(now), points: BALANCE.merit.steps[2].at, claimed: 1 },
    };
    const w = lobbyWaiting(save, now);
    // the Play tab: 2 chests, 2 merit steps (the Tasks button), the gift and the full patrol
    expect(tasksWaiting(w)).toBe(w.tasks + w.goals + 2 + w.achievements);
    expect(tabWaiting(w, 'play')).toBe(2 + tasksWaiting(w) + 1 + 1);
    expect(tabWaiting(w, 'shop')).toBe(1);
    expect(tabWaiting(w, 'train')).toBe(1);
    expect(waitingCount(w)).toBe(tabWaiting(w, 'play') + tabWaiting(w, 'shop') + tabWaiting(w, 'train'));
  });

  it('counts the weekly goals ready to claim once the tasks are open', () => {
    const now = new Date(2026, 9, 28, 12).getTime();
    const weekly = { ...newWeekly(weekKey(now), [{ kind: 'runs' as const, n: 1, id: '' }, { kind: 'kills' as const, n: 9, id: '' }]),
      progress: [1, 9] };
    expect(lobbyWaiting({ ...played, weekly }, now).goals).toBe(2);
    expect(lobbyWaiting({ ...newSave(), weekly }, now).goals).toBe(0);
  });

  it('counts the merit path steps reached and not paid', () => {
    const now = Date.UTC(2026, 10, 2);
    const merit = { season: seasonOf(now), points: BALANCE.merit.steps[2].at, claimed: 1 };
    expect(lobbyWaiting({ ...played, merit }, now).merit).toBe(2);
    expect(tasksWaiting(lobbyWaiting({ ...played, merit }, now))).toBe(2);
    expect(lobbyWaiting({ ...newSave(), merit }, now).merit).toBe(0);
  });

  it('counts every chest waiting, both tracks', () => {
    const save = { ...played, chests: [0b111, 0b1, 0, 0, 0], opened: [0b1, 0, 0, 0, 0], hardChests: [0b11, 0, 0, 0, 0] };
    expect(lobbyWaiting(save, 0).chests).toBe(5);
  });

  it('counts the training once, whatever the copper buys', () => {
    const rich = { ...played, copper: 1e6 };
    expect(lobbyWaiting(rich, 0).train).toBe(true);
    expect(tabWaiting(lobbyWaiting(rich, 0), 'train')).toBe(1);
    expect(lobbyWaiting({ ...rich, firstRunDone: false }, 0).train).toBe(false);
  });

  it('adds up the nodes the copper buys in a row, up to the level', () => {
    const [a, b] = [trainNode(1), trainNode(2)];
    const r = affordableTraining({ ...played, level: 2, copper: a.cost + b.cost + 1 });
    expect(r.n).toBe(2);
    expect(r.stats[a.stat]).toBe(a.value);
    expect(affordableTraining({ ...played, copper: a.cost - 1 }).n).toBe(0);
    expect(affordableTraining({ ...played, level: 1, copper: 1e6 }).n).toBe(1);
  });

  it('counts the merges Merge all would do', () => {
    const save = { ...played, copper: 1e6, gear: { ...played.gear, robe: played.gear.robe.map((_, i) => (i === 0 ? 10 : 0)) } };
    expect(mergesReady(save)).toBe(2);
    expect(mergesReady({ ...save, firstRunDone: false })).toBe(0);
  });

  it('points a loss to the training first, then the merges, else nowhere', () => {
    const robes = { ...played.gear, robe: played.gear.robe.map((_, i) => (i === 0 ? 10 : 0)) };
    const a = trainNode(1);
    expect(lossStep({ ...played, copper: a.cost, gear: robes })?.tab).toBe('train');
    // the training waits on the level: the copper goes to the merges
    expect(lossStep({ ...played, level: 0, copper: 1e6, gear: robes })).toEqual({ tab: 'gear', n: 2 });
    expect(lossStep({ ...played, copper: 0 })).toBeNull();
  });

  it('takes the step at once: every node the copper buys, or every merge', () => {
    const a = trainNode(1);
    const b = trainNode(2);
    const rich = { ...played, copper: a.cost + b.cost + 1 };
    const step = lossStep(rich)!;
    const done = takeStep(rich, step);
    expect(done.trained).toEqual([1, 2]);
    expect(done.save.trained).toBe(2);
    expect(done.save.copper).toBe(1);
    expect(done.spent).toBe(a.cost + b.cost);
    expect(lossStep(done.save)).toBeNull();
    const robes = { ...played.gear, robe: played.gear.robe.map((_, i) => (i === 0 ? 10 : 0)) };
    const gear = { ...played, level: 0, copper: 1e6, gear: robes };
    const merged = takeStep(gear, lossStep(gear)!);
    expect(merged.trained).toEqual([]);
    expect(mergesReady(merged.save)).toBe(0);
    expect(merged.spent).toBeGreaterThan(0);
  });
});
