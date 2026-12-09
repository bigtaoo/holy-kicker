import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { bountyPercent, claimEvent, eventRun, eventStepDye, daysLeft, earnLanterns, eventNow, eventWaiting, isOn, lanternTrack, lanternsOf,
  mergeEvents, mergeProgress, newProgress, parseProgress, progressFor, scheduleOf, type EventDef } from './events';
import { MONK_IDS } from '@hk/engine';
import { dyeIndex, grantDye, ownsDye } from './dyes';
import { payHaul } from './haul';
import { newSave } from './save';

const at = (iso: string) => Date.parse(`${iso}T12:00:00Z`);
const E = BALANCE.events;
const L = E.templates.lanterns;
const fair: EventDef = { id: 'fair', template: 'lanterns', from: 20261221, to: 20270104 };

describe('the schedule', () => {
  it('ships the lantern fair, and the server moves, adds or keeps one from a game', () => {
    const shipped = scheduleOf(null, 'monk');
    expect(shipped.map((e) => e.template)).toContain('lanterns');
    const first = shipped[0];
    const moved = scheduleOf([{ ...first, from: 20270201, to: 20270215 }, { id: 'bounty1', template: 'bounty', from: 20270101,
      to: 20270103 }], 'monk');
    expect(moved.find((e) => e.id === first.id)).toMatchObject({ from: 20270201, to: 20270215 });
    // sorted by start
    expect(moved.map((e) => e.from)).toEqual([...moved.map((e) => e.from)].sort((a, b) => a - b));
    // the server's corgi-only copy of a shipped event takes it off the monk's schedule
    expect(scheduleOf([{ ...first, game: 'corgi' }], 'monk').some((e) => e.id === first.id)).toBe(false);
    expect(scheduleOf([{ ...first, game: 'corgi' }], 'corgi').some((e) => e.id === first.id)).toBe(true);
  });

  it('runs on UTC days, shows a lantern track through its grace days, picks the one running', () => {
    expect(isOn(fair, at('2026-12-20'))).toBe(false);
    expect(isOn(fair, Date.parse('2026-12-21T00:00:00Z'))).toBe(true);
    expect(isOn(fair, Date.parse('2027-01-04T23:59:59Z'))).toBe(true);
    expect(daysLeft(fair, at('2026-12-21'))).toBe(14);
    expect(daysLeft(fair, at('2027-01-04'))).toBe(0);
    expect(daysLeft(fair, at('2027-01-05'))).toBe(E.graceDays - 1);
    const next: EventDef = { id: 'fair2', template: 'lanterns', from: 20270105, to: 20270110 };
    expect(eventNow([fair], at('2027-01-06'), 'lanterns')).toBe(fair);
    expect(eventNow([fair, next], at('2027-01-06'), 'lanterns')).toBe(next);
    expect(eventNow([fair], at(`2027-01-0${4 + E.graceDays + 1}`), 'lanterns')).toBeNull();
    expect(eventNow([fair], at('2026-12-25'), 'bounty')).toBeNull();
  });
});

describe('the lantern track', () => {
  it('earns by waves cleared, more in hard mode and for a clear', () => {
    expect(lanternsOf({ waves: 0, hard: false, won: false })).toBe(0);
    expect(lanternsOf({ waves: 12, hard: false, won: false })).toBe(12 * L.perWave);
    expect(lanternsOf({ waves: 12, hard: true, won: false })).toBe(Math.floor((12 * L.perWave * L.hardPercent) / 100));
    expect(lanternsOf({ waves: 30, hard: false, won: true })).toBe(30 * L.perWave + L.clearBonus);
  });

  it('caps a UTC day, earns nothing outside the days, starts afresh for another event', () => {
    let p = newProgress();
    ({ progress: p } = earnLanterns(p, fair, 50, at('2026-12-20')));
    expect(p).toEqual(newProgress('fair'));
    let gained: number;
    ({ progress: p, gained } = earnLanterns(p, fair, L.dayCap - 10, at('2026-12-22')));
    expect(gained).toBe(L.dayCap - 10);
    ({ progress: p, gained } = earnLanterns(p, fair, 50, at('2026-12-22')));
    expect(gained).toBe(10);
    ({ progress: p, gained } = earnLanterns(p, fair, 50, at('2026-12-22')));
    expect(gained).toBe(0);
    ({ progress: p, gained } = earnLanterns(p, fair, 50, at('2026-12-23')));
    expect([gained, p.points, p.today, p.day]).toEqual([50, L.dayCap + 50, 50, 20261223]);
    // in the grace days nothing more is earned
    expect(earnLanterns(p, fair, 50, at('2027-01-05')).gained).toBe(0);
    expect(progressFor(p, 'other')).toEqual(newProgress('other'));
  });

  it('pays every step reached once, in one haul', () => {
    const save = newSave();
    const p = { ...newProgress('fair'), points: L.steps[2].at };
    expect(eventWaiting(p)).toEqual([0, 1, 2]);
    const paid = claimEvent(save, p, () => 0.5)!;
    const want = L.steps.slice(0, 3) as { copper?: number; jade?: number; drops?: number }[];
    expect(paid.haul.jade).toBe(want.reduce((n, s) => n + (s.jade ?? 0), 0));
    expect(paid.haul.drops.length).toBe(want.reduce((n, s) => n + (s.drops ?? 0), 0));
    expect(paid.haul.copper).toBeGreaterThanOrEqual(want.reduce((n, s) => n + (s.copper ?? 0), 0));
    expect(eventWaiting(paid.progress)).toEqual([]);
    expect(claimEvent(save, paid.progress)).toBeNull();
  });

  it("gives the last step's dye to every monk, and its jade where there is no dye to give", () => {
    const last = L.steps.length - 1;
    const lantern = dyeIndex(L.steps[last].dye!);
    expect(lantern).toBeGreaterThanOrEqual(0);
    const p = { ...newProgress('fair'), points: L.steps[last].at, claimed: 2 ** last - 1 };
    const save = newSave();
    const paid = claimEvent(save, p, () => 0.5, true)!;
    expect(paid.haul).toMatchObject({ jade: 0, dyes: [lantern] });
    const after = payHaul(save, paid.haul);
    for (const monk of MONK_IDS) expect(ownsDye(after, monk, lantern), monk).toBe(true);
    // a second fair, every monk owning it: the jade
    expect(eventStepDye(after, last, true)).toBe(-1);
    expect(claimEvent(after, p, () => 0.5, true)!.haul).toEqual({ copper: 0, jade: L.steps[last].jade, drops: [] });
    // one monk without it still gets it
    const most = MONK_IDS.slice(1).reduce((s, monk) => grantDye(s, monk, lantern), save);
    expect(claimEvent(most, p, () => 0.5, true)!.haul.dyes).toEqual([lantern]);
    // the corgi build has no dye shop: the jade
    expect(claimEvent(save, p, () => 0.5, false)!.haul).toEqual({ copper: 0, jade: L.steps[last].jade, drops: [] });
  });

  it('pays every dye of the steps claimed together, none of their jade', () => {
    const last = L.steps.length - 1;
    const step = L.steps[last - 1] as { dye?: string; jade?: number };
    const other = BALANCE.dyes.list.find((d) => d.id !== L.steps[last].dye)!.id;
    const kept = step.dye;
    step.dye = other;
    try {
      const p = { ...newProgress('fair'), points: L.steps[last].at, claimed: 2 ** (last - 1) - 1 };
      const paid = claimEvent(newSave(), p, () => 0.5, true)!;
      expect(paid.haul.dyes).toEqual([dyeIndex(other), dyeIndex(L.steps[last].dye!)]);
      expect(paid.haul.jade).toBe(0);
      const after = payHaul(newSave(), paid.haul);
      for (const monk of MONK_IDS)
        expect([ownsDye(after, monk, dyeIndex(other)), ownsDye(after, monk, dyeIndex(L.steps[last].dye!))], monk).toEqual([true, true]);
    } finally {
      step.dye = kept;
    }
  });

  it('reads a save safely and merges two devices', () => {
    expect(parseProgress(null)).toEqual(newProgress());
    expect(parseProgress({ id: 'Bad id', points: 5 })).toEqual(newProgress());
    expect(parseProgress({ id: 'fair', points: -3, claimed: 2 ** 30, day: 20261222, today: 9999 })).toEqual({ id: 'fair', points: 0,
      claimed: 2 ** L.steps.length - 1, day: 20261222, today: L.dayCap });
    const a = { id: 'fair', points: 300, claimed: 0b101, day: 20261222, today: 40 };
    const b = { id: 'fair', points: 250, claimed: 0b011, day: 20261223, today: 10 };
    expect(mergeProgress(a, b, [fair])).toEqual({ id: 'fair', points: 300, claimed: 0b111, day: 20261223, today: 10 });
    const later = { ...newProgress('fair2'), points: 5 };
    const list = [fair, { ...fair, id: 'fair2', from: 20270201, to: 20270215 }];
    expect(mergeProgress(a, later, list)).toBe(later);
    expect(mergeProgress(later, a, list)).toBe(later);
    expect(mergeProgress(newProgress(), a, list)).toBe(a);
  });
});

describe('the end of a run', () => {
  it('pays a chapter run its lanterns and a bounty its copper into the save, and leaves it alone otherwise', () => {
    const bounty: EventDef = { id: 'bounty1', template: 'bounty', from: 20270101, to: 20270103 };
    const run = { waves: 10, hard: false, won: false, copper: 1000 };
    const save = newSave();
    const lit = eventRun(save, at('2026-12-22'), run, [fair]);
    expect(lit.lanterns).toBe(Math.min(lanternsOf(run), L.dayCap));
    expect(lit.save.event.points).toBe(lit.lanterns);
    expect([lit.bonus, lit.percent, lit.save.copper]).toEqual([0, 100, save.copper]);
    const paid = eventRun(save, at('2027-01-02'), run, [bounty]);
    const percent = bountyPercent([bounty], at('2027-01-02'), 'copper');
    expect(paid.lanterns).toBe(0);
    expect(paid.bonus).toBe(Math.floor((1000 * (percent - 100)) / 100));
    expect(paid.save.copper).toBe(save.copper + paid.bonus);
    // no event, or a run that earned nothing: the same save, another event's track untouched
    expect(eventRun(save, at('2027-03-01'), run, [fair]).save).toBe(save);
    const kept = { ...save, event: { ...newProgress('old'), points: 50 } };
    expect(eventRun(kept, at('2026-12-22'), { ...run, waves: 0 }, [fair]).save.event).toBe(kept.event);
    expect(lit.carried).toBeNull();
  });

  it("keeps an ended track's waiting steps through a new event in its grace days", () => {
    // the next fair starts the day after this one ends, inside its grace days
    const next: EventDef = { id: 'fair2', template: 'lanterns', from: 20270105, to: 20270120 };
    const list = [fair, next];
    const held = { ...newSave(), event: { ...newProgress('fair'), points: L.steps[1].at, claimed: 1 } };
    const graceDay = at('2027-01-06');
    // the lobby shows the old track first while its step waits, the new one once nothing does
    expect(lanternTrack(held, graceDay, list)?.e.id).toBe('fair');
    expect(lanternTrack({ ...held, event: { ...held.event, claimed: 3 } }, graceDay, list)?.e.id).toBe('fair2');
    // and after the grace days the new one, the old steps gone as before
    expect(lanternTrack(held, at('2027-01-10'), list)?.e.id).toBe('fair2');
    // a run's first lanterns for the new event pay the old step first instead of wiping it
    const run = eventRun(held, graceDay, { waves: 10, hard: false, won: false, copper: 0 }, list, () => 0.5);
    expect(run.save.event.id).toBe('fair2');
    expect(run.carried?.haul.jade).toBe(L.steps[1].jade ?? 0);
    // told to the dashboard as the lobby's claim of that step would be
    expect(run.carried?.track).toEqual({ what: 'event', event: 'fair', steps: '1' });
    expect(run.save.jade).toBe(held.jade + (L.steps[1].jade ?? 0));
    // nothing waiting, nothing carried
    expect(
      eventRun({ ...held, event: { ...held.event, claimed: 3 } }, graceDay, { waves: 10, hard: false, won: false, copper: 0 }, list)
        .carried,
    ).toBeNull();
    // the new track remembers the old one's steps as paid, and a save keeps that
    expect(run.save.event.past).toEqual({ id: 'fair', claimed: 0b11 });
    expect(parseProgress(JSON.parse(JSON.stringify(run.save.event)))).toEqual(run.save.event);
    expect(parseProgress({ ...run.save.event, past: { id: 'fair2', claimed: 1 } })).not.toHaveProperty('past');
  });

  it('pays a dye once a claim, and a step repeating it its jade', () => {
    const last = L.steps.length - 1;
    const step = L.steps[last - 1] as { dye?: string; jade?: number };
    const was = { ...step };
    try {
      // two steps giving the same dye: the first grants it, the other pays its jade rather than nothing
      step.dye = L.steps[last].dye;
      const p = { ...newProgress('fair'), points: L.steps[last].at, claimed: (1 << (last - 1)) - 1 };
      const paid = claimEvent(newSave(), p, () => 0.5, true)!;
      expect(paid.haul.dyes).toEqual([dyeIndex(L.steps[last].dye!)]);
      expect(paid.haul.jade).toBe(L.steps[last].jade);
    } finally {
      delete step.dye;
      Object.assign(step, was);
    }
  });

  it("pays a merge the ended track's waiting steps one device dropped, once", () => {
    const next: EventDef = { id: 'fair2', template: 'lanterns', from: 20270105, to: 20270120 };
    const list = [fair, next];
    const graceDay = at('2027-01-06');
    const old = { ...newProgress('fair'), points: L.steps[1].at, claimed: 1 };
    const fresh = { ...newProgress('fair2'), points: 5 };
    const save = newSave();
    // a device that never held the old track: its waiting step is paid, and the track kept is the new one
    const merged = mergeEvents(save, fresh, old, list, graceDay, () => 0.5);
    expect(merged.event).toMatchObject({ id: 'fair2', points: 5, past: { id: 'fair', claimed: 0b11 } });
    expect(merged.jade).toBe(save.jade + (L.steps[1].jade ?? 0));
    // merged again with the same old copy: nothing more
    expect(mergeEvents(merged, merged.event, old, list, graceDay).jade).toBe(merged.jade);
    // a device that moved on after paying the step (eventRun's carry) pays nothing either
    const moved = eventRun({ ...save, event: old }, graceDay, { waves: 10, hard: false, won: false, copper: 0 }, list, () => 0.5).save;
    expect(mergeEvents(moved, moved.event, old, list, graceDay).jade).toBe(moved.jade);
    // after the grace days the steps are gone, as on one device
    expect(mergeEvents(save, fresh, old, list, at('2027-01-10')).jade).toBe(save.jade);
    // the same event merges as before
    expect(mergeEvents(save, old, { ...old, claimed: 2 }, list, graceDay).event).toEqual({ ...old, claimed: 3 });
  });
});

describe('a bounty', () => {
  it('raises one lobby income while it runs, never past the cap', () => {
    const bounty: EventDef = { id: 'bounty1', template: 'bounty', from: 20270101, to: 20270103 };
    const B = E.templates.bounty;
    const other = B.what === 'copper' ? 'patrol' : 'copper';
    expect(bountyPercent([bounty], at('2027-01-02'), B.what as 'copper' | 'patrol')).toBe(Math.min(B.percent, E.bountyMax));
    expect(bountyPercent([bounty], at('2027-01-02'), other)).toBe(100);
    expect(bountyPercent([bounty], at('2027-01-04'), B.what as 'copper' | 'patrol')).toBe(100);
  });
});
