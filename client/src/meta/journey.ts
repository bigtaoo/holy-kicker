import { playChapter, type RunStats } from '@hk/engine/bot/balance';
import type { BotStyle } from '@hk/engine/bot/bot';
import { MONK_IDS, type MonkId } from '@hk/engine';
import { BALANCE } from './balance';
import { claimBonus, claimTask, noteRun, rollDay } from './daily';
import { buyDye, dyePrice } from './dyes';
import { lightLamp } from './lamps';
import { runTally } from './taskPool';
import { bestTier, mergeAll, type ItemId } from './gear';
import { claimGoal, claimWeekBonus, thisWeek } from './goals';
import { loadout } from './loadout';
import { collectPatrol, patrolOpen, quickLeft, quickPatrol, startPatrol } from './patrol';
import { bestChapter, doubleCopper, earnedSutras, frontier, settleRun } from './progress';
import { newSave, type SaveData } from './save';
import { chestBlock, chestsLeft, gearFull, jadeTargeted, openChest, targetItems } from './shop';
import { train, trainBlock } from './training';
import { claimTrial, recordTrial, trialOpen, trialSetup } from './trial';

// A dev tool, not shipped: a whole player journey through the meta game (`npm run journey`,
// build/journey.mjs). A bot plays every run with the stats its save gives it, and between runs
// the player does what the lobby offers: merges, trains, opens the shop's chests, collects the
// patrol and claims the daily tasks. It tells how many days and runs each chapter takes and
// what the gear is worth when it falls, which the chapter balance is checked against, and the
// stars: each session gives `stars` runs to the first cleared chapter still short of three (all of
// them once every chapter is cleared), so it tells when each chapter's hard mode opens. The bot
// plays without revives, so a clear's stars come from its lowest health alone.
// Once chapter 20 is cleared it plays the season trial as a day's first run (hard, the trial's
// chapter; the bot has no mutator, so it plays the hard chapter without it), and with gear full
// it spends on the dye shop: copper dyes first, then jade dyes cheapest first, for every monk it
// owns (it never buys a monk, so only the dyes of the monk it plays, and the kicker's, are for sale to it). Once training no longer
// waits on copper either, the copper left lights the offering lamps (lamps.ts), one at a time.
// Each day's line carries the jade ledger the economy is checked against (docs/economy.md "Economy").

export interface JourneyPlan {
  style: BotStyle;
  /** Two sessions a day, 12 hours apart; this many runs in each. */
  runsPerSession: number;
  /** Watches every rewarded ad on offer. */
  ads: boolean;
  days: number;
  seed: number;
  /** Uses the patrol, the shop and the daily tasks (false: runs, merging and training only). */
  lobby: boolean;
  /** Runs a session spends replaying a cleared chapter for its stars, while the frontier is open. */
  stars: number;
  /** The save to start from (a new one when left out). */
  from?: SaveData;
  /** Waves a run plays (BALANCE.waves when left out); a win still counts as a clear. Tests play short runs. */
  waves?: number;
  /** Plays the run variety (engine 67; on when left out, as the game's chapter runs); false plays engine 66's runs. */
  variety?: boolean;
  /** The monk every run is played as, owned from the start (the kicker when left out). */
  monk?: MonkId;
}

interface ChapterClear {
  chapter: number;
  hard: boolean;
  day: number;
  runs: number;
  /** Runs played on this chapter, and the waves each reached. */
  tries: number[];
  /** The clear's stars. */
  stars: number;
  bonus: string;
  trained: number;
  gear: string;
}

/** A chapter's third star, which opens its hard mode. */
interface ThreeStars {
  chapter: number;
  day: number;
  runs: number;
  /** Runs played on the chapter since its first clear, and the stars each earned. */
  tries: number[];
}

/** A day's wallets after its second session, and what came in that day. */
interface DayLedger {
  day: number;
  copper: number;
  jade: number;
  /** Jade and copper that came in this day (runs, tasks, chests, patrol), before spending. */
  jadeIn: number;
  copperIn: number;
  gearFull: boolean;
  /** Dyes owned over every monk. */
  dyes: number;
  /** Offering lamps lit. */
  lamps: number;
}

export interface Journey {
  clears: ChapterClear[];
  threeStars: ThreeStars[];
  days: DayLedger[];
}

/** What came in over a day (a step that spends adds nothing). */
interface Tally {
  jade: number;
  copper: number;
}
function gained(t: Tally, before: SaveData, after: SaveData): SaveData {
  t.jade += Math.max(0, after.jade - before.jade);
  t.copper += Math.max(0, after.copper - before.copper);
  return after;
}

/** The dyes the bot buys in its order: copper ones first, then jade ones cheapest first. */
const DYE_ORDER = BALANCE.dyes.list.map((_, d) => d).sort((a, b) => {
  const pa = dyePrice(a);
  const pb = dyePrice(b);
  return (pa.copper !== undefined ? 0 : 1) - (pb.copper !== undefined ? 0 : 1) || (pa.jade ?? 0) - (pb.jade ?? 0) || a - b;
});

function buyDyes(s: SaveData, now: number): SaveData {
  for (const d of DYE_ORDER) for (const monk of MONK_IDS) s = buyDye(s, now, monk, d) ?? s;
  return s;
}

const HOUR = 3600 * 1000;

/** A seeded [0, 1) source, so a journey replays. */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The item a targeted jade chest is opened on, as a player would pick: the lowest-tier one it can raise
 * (undefined before the chapter 20 clear).
 */
function jadePick(s: SaveData): ItemId | undefined {
  if (!jadeTargeted(s)) return undefined;
  const items = targetItems(s);
  return items.reduce((a, b) => (bestTier(s.gear, b) < bestTier(s.gear, a) ? b : a), items[0]);
}

/**
 * Spends what the lobby lets spend: merges first, then training, then the copper left over on
 * the copper chests, then jade on the jade chest; then the dye shop and the offering lamps.
 */
function spend(s: SaveData, now: number, plan: JourneyPlan, rand: () => number): SaveData {
  s = mergeAll(s).save;
  for (let next = train(s); next !== s; next = train(s)) s = next;
  while (plan.lobby && patrolOpen(s) && !chestBlock(s, now, 'copper')) s = openChest(s, now, 'copper', rand)!.save;
  // full gear closes both chests (chestBlock; shopFull.test.ts)
  while (plan.lobby && patrolOpen(s) && !chestBlock(s, now, 'jade')) s = openChest(s, now, 'jade', rand, jadePick(s))!.save;
  s = mergeAll(s).save;
  if (!plan.lobby) return s;
  s = buyDyes(s, now);
  // the lamps take only copper nothing else in the lobby waits on (build/journey.mjs fails a
  // journey that keeps them open two weeks with the gear full and lights none)
  if (gearFull(s) && trainBlock(s) !== 'copper') { for (let lit = lightLamp(s); lit; lit = lightLamp(s)) s = lit.save; }
  return s;
}

/** The lobby between runs at the start of a session: patrol, chests, quick patrols. */
function lobby(s: SaveData, now: number, plan: JourneyPlan, rand: () => number): SaveData {
  s = startPatrol(rollDay(s, now), now);
  if (!plan.lobby || !patrolOpen(s)) return s;
  s = collectPatrol(s, now, plan.ads, rand)?.save ?? s;
  if (chestsLeft(s, now, 'free')) s = openChest(s, now, 'free', rand)?.save ?? s;
  if (plan.ads) {
    while (chestsLeft(s, now, 'ad')) s = openChest(s, now, 'ad', rand)?.save ?? s;
    while (quickLeft(s, now, 'ad') > 0) s = quickPatrol(s, now, 'ad', rand)!.save;
  }
  return s;
}

function claimAll(s: SaveData, now: number, rand: () => number): SaveData {
  for (let i = 0; i < s.daily.tasks.length; i++) s = claimTask(s, now, i);
  s = claimBonus(s, now);
  for (let i = 0; i < thisWeek(s, now).tasks.length; i++) s = claimGoal(s, now, i);
  return claimWeekBonus(s, now, rand)?.save ?? s;
}

function describe(s: SaveData): { bonus: string; gear: string } {
  const bonus = Object.entries(loadout(s).bonus).map(([k, v]) => `${k}:${v}`).join(',');
  const gear = Object.entries(s.gear).map(([id, n]) => `${id}${n.map((c) => c || '.').join('')}`).join(' ');
  return { bonus, gear };
}

/** The first cleared chapter short of three stars, or null. */
function starChase(s: SaveData): number | null {
  for (let c = 1; c <= s.cleared; c++) if ((s.stars[c - 1] ?? 0) < 3) return c;
  return null;
}

/** The chapter run r of a session plays: the star chase first, then the frontier. */
function nextChapter(s: SaveData, r: number, plan: JourneyPlan): number | null {
  const chase = starChase(s);
  const open = frontier(s);
  if (chase !== null && (open === null || r < plan.stars)) return chase;
  return open;
}

export function journey(plan: JourneyPlan, log: (line: string) => void = () => {}): Journey {
  const rand = mulberry(plan.seed);
  let s = withMonk(plan.from ?? newSave(), plan.monk);
  let now = new Date(2026, 9, 5, 8).getTime();
  let runs = 0;
  let tries: number[] = [];
  const replays = new Map<number, number[]>();
  const clears: ChapterClear[] = [];
  const threeStars: ThreeStars[] = [];
  const days: DayLedger[] = [];
  const more = () => nextChapter(s, 0, plan) !== null || trialOpen(s);
  for (let day = 1; day <= plan.days && more(); day++) {
    const t: Tally = { jade: 0, copper: 0 };
    for (let session = 0; session < 2; session++) {
      s = spend(gained(t, s, lobby(s, now, plan, rand)), now, plan, rand);
      for (let r = 0; r < plan.runsPerSession; r++) {
        if (session === 0 && r === 0 && trialOpen(s)) {
          s = spend(gained(t, s, trialDay(s, now, plan, runs++, rand)), now, plan, rand);
          now += 15 * 60 * 1000;
          continue;
        }
        // everything cleared and starred: the last chapter farmed, the intended loop (docs/economy.md "Economy")
        const chapter = nextChapter(s, r, plan) ?? (trialOpen(s) ? bestChapter(s) : null);
        if (chapter === null) break;
        const hard = false;
        const st: RunStats = playChapter(
          plan.seed * 1000 + runs,
          plan.style,
          plan.waves ?? BALANCE.waves,
          30,
          s.relic,
          earnedSutras(s),
          chapter,
          loadout(s).bonus,
          hard,
          s.monk,
          false,
          null,
          undefined,
          [],
          undefined,
          0,
          plan.variety ?? true,
        );
        const waves = st.outcome === 'won' ? BALANCE.waves : st.wave - 1;
        runs++;
        const replay = chapter <= s.cleared;
        if (!replay) tries.push(waves);
        const settled = settleRun(
          s,
          { chapter, hard, waves, lowest: st.lowest, revived: false, wayside: st.wayside, curses: st.curses },
          rand,
        );
        s = gained(t, s, plan.ads ? doubleCopper(settled.save, settled.reward) : settled.save);
        // the bot's stats have no elite or boss count: an elite every fifth wave, the boss at the end
        const won = st.outcome === 'won';
        s = noteRun(s, now,
          runTally({ waves, kills: st.kills, elites: Math.floor(waves / 5), bosses: won ? 1 : 0, stars: settled.reward.stars,
            relic: s.relic, monk: s.monk }));
        s = spend(gained(t, s, plan.lobby ? claimAll(s, now, rand) : s), now, plan, rand);
        const { stars } = settled.reward;
        if (settled.reward.firstClear) {
          const d = describe(s);
          clears.push({ chapter, hard, day, runs, tries, stars, trained: s.trained, ...d });
          // the bonus the next chapter's first try plays with (a balance run's chapter gear)
          log(
            `ch${chapter} cleared on day ${day} after ${runs} runs (${tries.length} on it: ${
              tries.join(' ')
            }), ${stars} stars | ${d.bonus}`,
          );
          tries = [];
          replays.set(chapter, []);
        } else if (replay) replays.get(chapter)?.push(stars);
        if (settled.reward.hardUnlocked) {
          const on = replays.get(chapter) ?? [];
          threeStars.push({ chapter, day, runs, tries: on });
          log(`ch${chapter} three stars on day ${day} after ${runs} runs (${on.length} replays: ${on.join(' ')}): hard opens`);
        }
        now += 15 * 60 * 1000;
      }
      now += 12 * HOUR - plan.runsPerSession * 15 * 60 * 1000;
    }
    const d = describe(s);
    const dyes = s.dyes.owned.reduce((n, words) => n + words.reduce((m, w) => m + bitCount(w), 0), 0);
    days.push({ day, copper: s.copper, jade: s.jade, jadeIn: t.jade, copperIn: t.copper, gearFull: gearFull(s), dyes, lamps: s.lamps });
    const full = gearFull(s) ? ' gear full' : '';
    log(
      `day ${day}: best ch${
        bestChapter(s)
      }, ${runs} runs, copper ${s.copper} (+${t.copper}), jade ${s.jade} (+${t.jade}), dyes ${dyes}, lamps ${s.lamps}${full}, trained ${s.trained} | ${d.bonus}`,
    );
  }
  return { clears, threeStars, days };
}

/** The save playing as `monk`, owned (the save as it is when left out). */
function withMonk(s: SaveData, monk: MonkId | undefined): SaveData {
  return monk ? { ...s, monk, monks: s.monks | (1 << MONK_IDS.indexOf(monk)) } : s;
}

function bitCount(w: number): number {
  let n = 0;
  for (let v = w >>> 0; v; v &= v - 1) n++;
  return n;
}

/** The day's trial run: played, recorded, its milestones claimed and the run's tasks noted. */
function trialDay(s: SaveData, now: number, plan: JourneyPlan, run: number, rand: () => number): SaveData {
  const tr = trialSetup(s, now);
  const st = playChapter(plan.seed * 1000 + run, plan.style, plan.waves ?? BALANCE.waves, 30, s.relic, earnedSutras(s), tr.chapter,
    loadout(s).bonus, true, s.monk);
  const won = st.outcome === 'won';
  const waves = won ? BALANCE.waves : st.wave - 1;
  s = recordTrial({ ...s, runs: s.runs + 1 }, now, waves);
  s = noteRun(s, now,
    runTally({ waves, kills: st.kills, elites: Math.floor(waves / 5), bosses: won ? 1 : 0, stars: 0, relic: s.relic, monk: s.monk }));
  return plan.lobby ? claimAll(claimTrial(s, now)?.save ?? s, now, rand) : s;
}
