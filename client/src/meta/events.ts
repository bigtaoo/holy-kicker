import { MONK_IDS } from '@hk/engine';
import { addDays, daysBetween, mergeSchedule, utcDay, type Game, type LiveEvent, type LiveTemplate } from '@hk/protocol';
import { THEME } from '../theme';
import { BALANCE } from './balance';
import { dyeIndex, ownsDye } from './dyes';
import { rollItems } from './gear';
import { payHaul, type Haul } from './haul';
import { bestChapter, chapterMul } from './progress';
import type { SaveData } from './save';
import { unlockedRelics } from './unlocks';

// Limited-time events (docs/live-ops.md "Events"): a template the game knows (its rules and rewards
// in balance.json `events.templates`) on UTC days from a schedule. The schedule is the one shipped
// in balance.json with the server's (GET /v1/live, net/live.ts) laid over it by id, so the operator
// can move, end or add one without a release; offline hosts keep the shipped one. Every device and
// time zone agrees when an event starts and ends, as with the merit path.
//   lanterns: a run's results earn lanterns by the waves cleared, at most `dayCap` a UTC day; the
//     track pays each step once its lanterns are reached, still for `graceDays` after the event.
//   bounty: while it runs, one lobby income (`copper` at the results, or `patrol`) pays `percent`.
// Pure: functions take what they need and `now` (ms) and return new values.

export type EventDef = LiveEvent;

export interface EventStep {
  /** Lanterns that open the step. */
  at: number;
  /** Copper, times the copper multiplier of the highest cleared stage (as the merit path). */
  copper?: number;
  jade?: number;
  /** Gear items, rolled one chapter past the highest cleared. */
  drops?: number;
  /** A robe dye (dyes.ts, never on sale) for every monk; the step pays its `jade` instead where it
   *  has none to give: the corgi build (no dye shop), or every monk owns it from an earlier event. */
  dye?: string;
}

/** A lantern track's progress, kept in the save for one event at a time. */
export interface EventProgress {
  /** The event's id; '' none yet. */
  id: string;
  /** Lanterns earned in all. */
  points: number;
  /** Bit i: step i was paid. */
  claimed: number;
  /** The UTC day (yyyymmdd) of `today`. */
  day: number;
  /** Lanterns earned that day, against the day's cap. */
  today: number;
  /** The track this one replaced and the steps it paid, so a merge with a device still on it never pays them twice (mergeEvents). */
  past?: PastTrack;
}

/** A replaced lantern track: its event and the steps paid (bit i, as `claimed`). */
export interface PastTrack {
  id: string;
  claimed: number;
}

export interface EventsBalance {
  /** Days a lantern track still pays after its event ends. */
  graceDays: number;
  /** A bounty pays at most this percent. */
  bountyMax: number;
  templates: {
    lanterns: { perWave: number; hardPercent: number; clearBonus: number; dayCap: number; steps: EventStep[] };
    bounty: { what: 'copper' | 'patrol'; percent: number };
  };
  /** The schedule each build ships; the server's lies over it (scheduleOf). */
  schedule: LiveEvent[];
}

const E = BALANCE.events;
const L = E.templates.lanterns;

export function newProgress(id = ''): EventProgress {
  return { id, points: 0, claimed: 0, day: 0, today: 0 };
}

/** The shipped schedule with the server's laid over it by id, only `game`'s, sorted by start. */
export function scheduleOf(server: readonly LiveEvent[] | null, game: Game): EventDef[] {
  return mergeSchedule(E.schedule, server ?? []).filter((e) => e.game === undefined || e.game === game);
}

/** The schedule this device goes by: the shipped one until boot lays the server's over it (setSchedule). */
let current: readonly EventDef[] = E.schedule.filter((e) => e.game === undefined);

export function schedule(): readonly EventDef[] {
  return current;
}

/** Sets the schedule the lobby, the results and the waiting counts go by (boot.ts, from scheduleOf). */
export function setSchedule(list: readonly EventDef[]): void {
  current = [...list];
}

/**
 * The lantern track shown on the day of `now` and this save's progress in it; null while none is. An ended
 * track the save holds steps of to claim comes first, through its grace days, so a new event never hides
 * them.
 */
export function lanternTrack(save: SaveData, now: number, list: readonly EventDef[] = current): { e: EventDef; p: EventProgress } | null {
  const held = heldInGrace(save.event, list, now);
  if (held) return { e: held, p: save.event };
  const e = eventNow(list, now, 'lanterns');
  return e ? { e, p: progressFor(save.event, e.id) } : null;
}

/** The ended lantern event `p` belongs to while still in its grace days with steps waiting; null otherwise. */
function heldInGrace(p: EventProgress, list: readonly EventDef[], now: number): EventDef | null {
  const e = p.id ? list.find((x) => x.id === p.id && x.template === 'lanterns') : undefined;
  const today = utcDay(now);
  return e && today > e.to && today <= addDays(e.to, E.graceDays) && eventWaiting(p).length ? e : null;
}

/** Whether `e` runs on the day of `now`. */
export function isOn(e: EventDef, now: number): boolean {
  const today = utcDay(now);
  return e.from <= today && today <= e.to;
}

/** The days left after today while `e` runs (0 on its last day); its grace days left once it ended. */
export function daysLeft(e: EventDef, now: number): number {
  const today = utcDay(now);
  return Math.max(0, daysBetween(today, today <= e.to ? e.to : addDays(e.to, E.graceDays)));
}

/** The event of `template` to show on the day of `now`: one running, else one still in its grace days; the latest started. */
export function eventNow(list: readonly EventDef[], now: number, template: LiveTemplate): EventDef | null {
  const today = utcDay(now);
  const grace = template === 'lanterns' ? E.graceDays : 0;
  const shown = list.filter((e) => e.template === template && e.from <= today && today <= addDays(e.to, grace));
  shown.sort((a, b) => Number(isOn(b, now)) - Number(isOn(a, now)) || b.from - a.from);
  return shown[0] ?? null;
}

/** The progress for event `id`: the stored one, or a fresh one for another event. */
export function progressFor(stored: EventProgress, id: string): EventProgress {
  return stored.id === id ? stored : newProgress(id);
}

/** Lanterns a run earns: its waves cleared, more in hard mode, a bonus for a clear. */
export function lanternsOf(run: { waves: number; hard: boolean; won: boolean }): number {
  const base = Math.max(0, Math.floor(run.waves)) * L.perWave;
  return Math.floor((base * (run.hard ? L.hardPercent : 100)) / 100) + (run.won ? L.clearBonus : 0);
}

/** `p` with `n` lanterns more for `e`, up to the day's cap; nothing outside its days. */
export function earnLanterns(p: EventProgress, e: EventDef, n: number, now: number): { progress: EventProgress; gained: number } {
  const cur = progressFor(p, e.id);
  if (!isOn(e, now) || n <= 0) return { progress: cur, gained: 0 };
  const day = utcDay(now);
  const today = cur.day === day ? cur.today : 0;
  const gained = Math.max(0, Math.min(n, L.dayCap - today));
  return { progress: { ...cur, points: cur.points + gained, day, today: today + gained }, gained };
}

/** What a chapter run's end did for the events: the lanterns it added and the bounty's extra copper, in percent. */
export interface EventRun {
  save: SaveData;
  lanterns: number;
  /** The copper the bounty added to the run's `copper`, and its rate in percent (100 with none). */
  bonus: number;
  percent: number;
  /** An ended track's steps still waiting in its grace days, paid into the save as the run's lanterns
   *  went to the new one, with the `claim` analytics event the lobby sends for a claim; null when none. */
  carried: { haul: Haul; track: { what: 'event'; event: string; steps: string } } | null;
}

/**
 * A chapter run that ended at `now` (`copper` what it paid) put through the running events: a lantern
 * track's lanterns (to its day's cap) and a copper bounty's extra, both paid into the save. The save
 * keeps one track, so when the first lanterns of a new event replace an ended one whose steps still
 * wait in its grace days, those steps are paid first rather than lost.
 */
export function eventRun(save: SaveData, now: number, run: { waves: number; hard: boolean; won: boolean; copper: number },
  list: readonly EventDef[] = current, rand: () => number = Math.random): EventRun {
  let next = save;
  let lanterns = 0;
  let carried: EventRun['carried'] = null;
  const track = eventNow(list, now, 'lanterns');
  if (track) {
    const r = earnLanterns(save.event, track, lanternsOf(run), now);
    lanterns = r.gained;
    if (r.gained > 0) {
      const old = save.event.id !== track.id && heldInGrace(save.event, list, now) ? claimEvent(save, save.event, rand) : null;
      if (old) {
        carried = { haul: old.haul, track: { what: 'event', event: save.event.id, steps: eventWaiting(save.event).join(',') } };
        next = payHaul(next, old.haul);
      }
      const replaced = save.event.id && save.event.id !== track.id;
      next = { ...next,
        event: replaced
          ? { ...r.progress, past: { id: save.event.id, claimed: old ? old.progress.claimed : save.event.claimed } }
          : r.progress };
    }
  }
  const percent = bountyPercent(list, now, 'copper');
  const bonus = Math.floor((Math.max(0, run.copper) * (percent - 100)) / 100);
  if (bonus > 0) next = { ...next, copper: next.copper + bonus };
  return { save: next, lanterns, bonus, percent, carried };
}

/** Steps reached and not yet paid. */
export function eventWaiting(p: EventProgress): number[] {
  return L.steps.flatMap((s, i) => (s.at <= p.points && !(p.claimed & (1 << i)) ? [i] : []));
}

/** The copper step `i` pays this save. */
export function eventStepCopper(save: SaveData, i: number): number {
  return Math.round((L.steps[i].copper ?? 0) * chapterMul(bestChapter(save)));
}

/**
 * The dye step `i` gives this save (a BALANCE.dyes.list index), -1 when it pays its jade. A `claimed`
 * step keeps its dye: the claim itself made every monk own it.
 */
export function eventStepDye(save: SaveData, i: number, dyes = THEME !== 'corgi', claimed = false): number {
  const id = L.steps[i].dye;
  const d = dyes && id ? dyeIndex(id) : -1;
  return d >= 0 && (claimed || MONK_IDS.some((monk) => !ownsDye(save, monk, d))) ? d : -1;
}

/** Every step of `p` reached and not yet paid, as one haul, with `p` marked paid; null when none waits. */
export function claimEvent(save: SaveData, p: EventProgress, rand: () => number = Math.random, dyes = THEME !== 'corgi'): {
  progress: EventProgress;
  haul: Haul;
} | null {
  const steps = eventWaiting(p);
  if (!steps.length) return null;
  const all = L.steps;
  const drops = steps.reduce((n, i) => n + (all[i].drops ?? 0), 0);
  const chapter = Math.min(BALANCE.chapters, bestChapter(save) + 1);
  // every dye claimed together is paid, and the step paying it gives none of its jade; a step whose
  // dye an earlier step of this claim already gives pays its jade instead
  const dyeOf = steps.map((i) => eventStepDye(save, i, dyes));
  const pays = dyeOf.map((d, k) => d >= 0 && dyeOf.indexOf(d) === k);
  const given = dyeOf.filter((_, k) => pays[k]);
  const haul: Haul = {
    copper: steps.reduce((n, i) => n + eventStepCopper(save, i), 0),
    jade: steps.reduce((n, i, k) => n + (pays[k] ? 0 : all[i].jade ?? 0), 0),
    drops: drops ? rollItems(chapter, drops, unlockedRelics(save), rand) : [],
    ...(given.length ? { dyes: given } : {}),
  };
  return { progress: { ...p, claimed: steps.reduce((bits, i) => bits | (1 << i), p.claimed) }, haul };
}

/** What a bounty running on the day of `now` makes lobby income `what` pay, in percent; 100 with none. */
export function bountyPercent(list: readonly EventDef[], now: number, what: 'copper' | 'patrol'): number {
  const B = E.templates.bounty;
  if (B.what !== what || !eventNow(list, now, 'bounty')) return 100;
  return Math.min(B.percent, E.bountyMax);
}

const count = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

/** A valid EventProgress from whatever a save held. */
export function parseProgress(v: unknown): EventProgress {
  if (v === null || typeof v !== 'object') return newProgress();
  const r = v as Record<string, unknown>;
  const id = typeof r.id === 'string' && /^[a-z][a-z0-9]{2,23}$/.test(r.id) ? r.id : '';
  if (!id) return newProgress();
  const p: EventProgress = { id, points: count(r.points, 999999), claimed: count(r.claimed, 2 ** L.steps.length - 1),
    day: count(r.day, 21001231), today: count(r.today, L.dayCap) };
  const past = r.past !== null && typeof r.past === 'object' ? parseProgress({ ...r.past, past: undefined }) : null;
  return past?.id && past.id !== id ? { ...p, past: { id: past.id, claimed: past.claimed } } : p;
}

/** Two saves' progress merged (saveMerge.ts): the same event keeps the more lanterns and every claim; another keeps the later one's. */
export function mergeProgress(lead: EventProgress, other: EventProgress, list: readonly EventDef[]): EventProgress {
  if (lead.id !== other.id) {
    // an event the list does not hold (the server's, on a device without it) began no later than its last earning day
    const from = (p: EventProgress) => (p.id ? (list.find((e) => e.id === p.id)?.from ?? p.day) : -1);
    return from(other) > from(lead) ? other : lead;
  }
  const today = lead.day === other.day ? Math.max(lead.today, other.today) : lead.day > other.day ? lead.today : other.today;
  const past = lead.past && other.past?.id === lead.past.id
    ? { id: lead.past.id, claimed: lead.past.claimed | other.past.claimed }
    : (lead.past ?? other.past);
  return { id: lead.id, points: Math.max(lead.points, other.points), claimed: lead.claimed | other.claimed,
    day: Math.max(lead.day, other.day), today, ...(past && { past }) };
}

/**
 * Two saves' tracks merged into `save` (saveMerge.ts). Holding different events, the later one stays
 * (mergeProgress); the other's steps still waiting in its grace days are paid into the save, less
 * those the later one's `past` says its device paid, and remembered as paid there, so neither a merge
 * loses them nor a second merge pays them again.
 */
export function mergeEvents(save: SaveData, a: EventProgress, b: EventProgress, list: readonly EventDef[], now: number,
  rand: () => number = Math.random): SaveData {
  const kept = mergeProgress(a, b, list);
  const gone = a.id === b.id ? null : kept === a ? b : a;
  if (!gone?.id) return { ...save, event: kept };
  const known = { ...gone, claimed: gone.claimed | (kept.past?.id === gone.id ? kept.past.claimed : 0) };
  const old = heldInGrace(known, list, now) ? claimEvent(save, known, rand) : null;
  const past = { id: gone.id, claimed: old ? old.progress.claimed : known.claimed };
  return { ...(old ? payHaul(save, old.haul) : save), event: { ...kept, past } };
}
