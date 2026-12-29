import { mergeCodex } from './codex';
import { mergeDaily } from './daily';
import { grantRelics } from './gear';
import { mergeWeekly } from './goals';
import { mergeMerit } from './merit';
import { readSave, type SaveData } from './save';
import { unlockedRelics } from './unlocks';
import { arenaBetter } from './arena';
import { mergeMastery } from './mastery';
import { mergeFoes } from './foes';
import { mergePrefs } from './prefs';
import { mergeDyes } from './dyes';
import { mergeTrial } from './trial';
import { mergeBack } from './back';
import { keepCodes } from './codes';
import { mergeEvents, schedule } from './events';
import { lampsCost } from './lamps';
import { trainCost } from './training';
import type { StageTrack } from './stages';

// Two saves of the same player into one (docs/cloud-save.md "Merging two saves"): the cloud
// save's copy and this device's. Progress takes the furthest of the two field by field, so a
// sync never loses a clear, a star or a run; what cannot be added up (the wallet, the gear, the
// selections, fields this build does not know) follows the save that played more; today's,
// this week's and this season's counters keep the most of both, so nothing of the day or week is paid twice.

/** Whether `a` has played further than `b`: more runs, then more clears, then level and xp. */
function ahead(a: SaveData, b: SaveData): boolean {
  if (a.runs !== b.runs) return a.runs > b.runs;
  if (a.cleared !== b.cleared) return a.cleared > b.cleared;
  if (a.level !== b.level) return a.level > b.level;
  return a.xp > b.xp;
}

/** A save with no run yet, the only kind an experiment enrolls (experiments.ts enroll). */
const fresh = (s: SaveData) => s.runs === 0 && !s.firstRunDone;

/** The save the other fields come from: `other` only when it is ahead (a tie keeps `mine`). */
export function leaderOf(mine: SaveData, other: SaveData): 'mine' | 'other' {
  return ahead(other, mine) ? 'other' : 'mine';
}

const most = (a: readonly number[], b: readonly number[]) => a.map((v, i) => Math.max(v, b[i] ?? 0));
/** Bit fields word by word, as long as the longer (achievements' words trail off when none is set). */
const either = (a: readonly number[], b: readonly number[]) => (a.length >= b.length ? a : b).map((_, i) => (a[i] ?? 0) | (b[i] ?? 0));
const earliest = (a: number, b: number) => (a && b ? Math.min(a, b) : a || b);
/** Per chapter the faster of two clear times, 0 (none) losing to any time. */
const fastest = (a: readonly number[], b: readonly number[]) => a.map((v, i) => earliest(v, b[i] ?? 0));
/** Per yard stage the best of both; what only the chapter fields of an older build's save show comes with readSave below. */
const stagesOf = (a: StageTrack, b: StageTrack): StageTrack => ({ stars: most(a.stars, b.stars), times: fastest(a.times, b.times),
  claimed: either(a.claimed, b.claimed) });
/** The streak of the save that played the daily last; the same day keeps the longer one. */
const streakOf = (a: SaveData, b: SaveData) => (b.streakDay > a.streakDay || (b.streakDay === a.streakDay && b.streak > a.streak) ? b : a);
/** The later daily's best (ids sort by date); the same daily keeps the more waves. */
const dailyOf = (a: SaveData['dailyBest'], b: SaveData['dailyBest']) => (b.id > a.id || (b.id === a.id && b.waves > a.waves) ? b : a);

/** `mine` and `other` merged at `now`; the result reads as a valid save of this build (readSave). */
export function mergeSaves(mine: SaveData, other: SaveData, now: number = Date.now()): SaveData {
  const lead = leaderOf(mine, other) === 'mine' ? mine : other;
  const trail = lead === mine ? other : mine;
  const higher = trail.level > lead.level || (trail.level === lead.level && trail.xp > lead.xp) ? trail : lead;
  const gifted = trail.gifts > lead.gifts ? trail : lead;
  const streaked = streakOf(lead, trail);
  const merged: SaveData = {
    ...lead,
    // a relic the other save unlocked by its copy alone (the old gates, unlocks.ts) stays unlocked
    gear: grantRelics(lead.gear, unlockedRelics(trail)),
    firstRunDone: lead.firstRunDone || trail.firstRunDone,
    level: higher.level,
    xp: higher.xp,
    cleared: Math.max(lead.cleared, trail.cleared),
    best: most(lead.best, trail.best),
    stars: most(lead.stars, trail.stars),
    hardBest: most(lead.hardBest, trail.hardBest),
    hardStars: most(lead.hardStars, trail.hardStars),
    chests: either(lead.chests, trail.chests),
    opened: either(lead.opened, trail.opened),
    hardChests: either(lead.hardChests, trail.hardChests),
    hardOpened: either(lead.hardOpened, trail.hardOpened),
    times: fastest(lead.times, trail.times),
    hardTimes: fastest(lead.hardTimes, trail.hardTimes),
    stages: stagesOf(lead.stages, trail.stages),
    hardStages: stagesOf(lead.hardStages, trail.hardStages),
    runs: Math.max(lead.runs, trail.runs),
    kills: Math.max(lead.kills, trail.kills),
    // a node trained on either device stays (charged with the lamps below)
    trained: Math.max(lead.trained, trail.trained),
    codex: mergeCodex(lead.codex, trail.codex),
    // the technique is a selection (as the relic, from the save that played more); the first run's lesson is kept from either
    technique: lead.technique,
    lesson: lead.lesson ?? trail.lesson,
    // stored sutras are ones earned under goals since moved (unlocks.ts OLD_SUTRAS): never lost
    sutras: lead.sutras | trail.sutras,
    seen: lead.seen | trail.seen,
    monks: lead.monks | trail.monks,
    achieved: either(lead.achieved, trail.achieved),
    gifts: gifted.gifts,
    giftDay: lead.gifts === trail.gifts ? Math.max(lead.giftDay, trail.giftDay) : gifted.giftDay,
    firstDay: earliest(lead.firstDay, trail.firstDay),
    dice: lead.dice || trail.dice,
    streak: streaked.streak,
    streakDay: streaked.streakDay,
    bestStreak: Math.max(lead.bestStreak, trail.bestStreak),
    daily: mergeDaily(lead.daily, trail.daily),
    weekly: mergeWeekly(lead.weekly, trail.weekly),
    merit: mergeMerit(lead.merit, trail.merit),
    dailyBest: dailyOf(lead.dailyBest, trail.dailyBest),
    arena: lead.arena,
    arenaBest: arenaBetter(trail.arenaBest, lead.arenaBest) ? trail.arenaBest : lead.arenaBest,
    endlessBest: arenaBetter(trail.endlessBest, lead.endlessBest) ? trail.endlessBest : lead.endlessBest,
    // an experiment the save that played more was offered keeps its arm; one only the other was offered comes
    // along, unless the other is a fresh save meeting an older one: a new device enrolled before the cloud
    // answered (boot.ts CLOUD_WAIT_MS) must not carry its arm onto a returning player (docs/experiments.md)
    arms: fresh(trail) && !fresh(lead) ? lead.arms : { ...trail.arms, ...lead.arms },
    // the forms picked follow the lead (selections); the waves keep the larger count per relic
    mastery: mergeMastery(lead.mastery, trail.mastery),
    tester: lead.tester || trail.tester,
    foes: mergeFoes(lead.foes, trail.foes),
    // the choices made last win, whichever save played more
    prefs: mergePrefs(lead.prefs, trail.prefs),
    // every dye either save owns; the worn ones, like the prefs, from the later change
    dyes: mergeDyes(lead.dyes, trail.dyes),
    trial: mergeTrial(lead.trial, trail.trial),
    lastDay: Math.max(lead.lastDay, trail.lastDay),
    back: mergeBack(lead.back, trail.back),
    // a code either save was paid is paid: the lead's in order, then the other's it lacks
    codes: keepCodes([...lead.codes, ...trail.codes]),
    // a lamp lit on either device stays lit (charged below when the lead lacks it)
    lamps: Math.max(lead.lamps, trail.lamps),
    // the wallet is the lead's, so what the other save paid for lamps and nodes the lead lacks is
    // paid again from it (to 0 at most): the other device's copper is not kept, and taking those
    // from it for free would make them free
    copper: Math.max(0, lead.copper - lampsCost(lead.lamps, trail.lamps) - trainCost(lead.trained, trail.trained)),
  };
  // an ended track one save drops is paid its steps still waiting (and remembered as paid)
  const withEvent = mergeEvents(merged, lead.event, trail.event, schedule(), now);
  // the same checks as a stored save: relics the clears unlock are owned, the shown chapter is open
  return readSave(JSON.parse(JSON.stringify(withEvent)) as Record<string, unknown>);
}
