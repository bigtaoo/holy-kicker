import type { MonkId } from '@hk/engine';
import { playChapter, type RunStats } from '@hk/engine/bot/balance';
import type { BotStyle } from '@hk/engine/bot/bot';
import { BALANCE } from './balance';
import { noteRun } from './daily';
import { claimAll, describe, gained, HOUR, lobby, mulberry, spend, type Tally, withMonk } from './journeyLobby';
import { loadout } from './loadout';
import { bestChapter, doubleCopper, earnedSutras, frontier, settleRun } from './progress';
import { newSave, type SaveData } from './save';
import { gearFull } from './shop';
import { runTally } from './taskPool';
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
  /** Minutes in runs so far. */
  minutes: number;
}

export interface Journey {
  clears: ChapterClear[];
  threeStars: ThreeStars[];
  days: DayLedger[];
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
  let seconds = 0;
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
        seconds += st.seconds;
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
    days.push({ day, copper: s.copper, jade: s.jade, jadeIn: t.jade, copperIn: t.copper, gearFull: gearFull(s), dyes, lamps: s.lamps,
      minutes: Math.round(seconds / 60) });
    const full = gearFull(s) ? ' gear full' : '';
    log(
      `day ${day}: best ch${bestChapter(s)}, ${runs} runs, ${
        Math.round(seconds / 60)
      } min, copper ${s.copper} (+${t.copper}), jade ${s.jade} (+${t.jade}), dyes ${dyes}, lamps ${s.lamps}${full}, trained ${s.trained} | ${d.bonus}`,
    );
  }
  return { clears, threeStars, days };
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
