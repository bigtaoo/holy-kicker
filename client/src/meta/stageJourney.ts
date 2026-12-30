import type { MonkId, RelicId, StatBonus, SutraId } from '@hk/engine';
import type { BotStyle } from '@hk/engine/bot/bot';
import { playYard } from '@hk/engine/bot/yardProbe';
import { BALANCE } from './balance';
import { noteRun } from './daily';
import { addDrops, grantRelics } from './gear';
import { claimAll, describe, gained, HOUR, lobby, type LobbyPlan, mulberry, spend, type Tally, withMonk } from './journeyLobby';
import { loadout } from './loadout';
import { doubleCopper, earnedSutras, unlockedRelics, xpToNext } from './progress';
import { newSave, type SaveData } from './save';
import { gearFull } from './shop';
import { stagePay } from './stagePay';
import { runTally } from './taskPool';
import { sutraBits } from './unlocks';

// A dev tool, not shipped: a player's journey through the hundred stages (`npm run journey -- stages`,
// build/stageJourney.mjs; docs/yard-design.md P9). As journey.ts, with stages for runs: two sessions a day, in each
// the first `stars` runs replay the first cleared stage short of three stars, the others try the first uncleared one.
// The runs are the bot's own (`botPlays`), or drawn from win rates (`modelPlays`), which takes no time at all and
// tells what a journey comes to if the stages are as hard as they should be.
// The save's own stages (save v11, stages.ts) are not used here yet: the stages' stars are kept here, and
// put into the save as a chapter's share of them, so that blessings come as they should; see `mirror`.

const PER = BALANCE.stages.perChapter;
export const STAGES = BALANCE.chapters * PER;
/** A cleared stage stands for this many of a chapter's waves wherever a rule still asks for waves (the sutras', the tasks'). */
const STAGE_WAVES = BALANCE.waves / PER;
/** What a run takes besides its fight: results, lobby, loading. */
const BETWEEN = 1;

/** A run to be played: stage `stage` of `chapter` with what the save brings; `tries`: the losses there so far. */
export interface StageTry {
  seed: number;
  chapter: number;
  stage: number;
  tries: number;
  first: boolean;
  bonus: StatBonus;
  sutras: SutraId[];
  relic: RelicId;
  monk: MonkId;
}

export interface StageOutcome {
  won: boolean;
  /** The yards cleared, the hall among them. */
  yards: number;
  seconds: number;
  lowest: number;
  kills: number;
  elites: number;
  bosses: number;
  /** Waves of copper his doors paid, less what the Merchant took. */
  wayside: number;
}

export interface StagePlan extends LobbyPlan {
  runsPerSession: number;
  /** Runs a session spends on the first cleared stage short of three stars. */
  stars: number;
  days: number;
  seed: number;
  monk?: MonkId;
}

/** A stage's first clear, and what the player brought to his first try at it. */
interface StageClear {
  chapter: number;
  stage: number;
  day: number;
  runs: number;
  minutes: number;
  tries: number;
  stars: number;
  bonus: StatBonus;
  sutras: SutraId[];
}

export interface StageJourney {
  clears: StageClear[];
  days: { day: number; runs: number; minutes: number; copper: number; jade: number; jadeIn: number; copperIn: number; gearFull: boolean;
    trained: number; stars: number }[];
}

/** The bot plays the run for real. */
export function botPlays(style: BotStyle): (run: StageTry) => StageOutcome {
  return ({ seed, chapter, stage, first, bonus, sutras, relic, monk }) => {
    const r = playYard('stage', style, seed, false, { chapter, stage, ...(first ? { first } : { bonus, sutras }), relic, monk });
    return { won: r.won, yards: r.won ? PER : Math.max(0, r.yard - 1), seconds: r.seconds, lowest: r.lowest, kills: r.kills,
      elites: r.elites, bosses: r.bosses, wayside: r.wayside };
  };
}

/** The win rates of `modelPlays`, in percent; what a run is like comes from the bots' runs (docs/yard.md). */
export interface StageModel {
  /** A first try at each stage, a row a chapter. */
  win: readonly (readonly number[])[];
  /** More for each loss there: the grit. */
  grit: number;
  /** The clears that keep his health at half. */
  clean: number;
}

/** Draws the run from win rates. */
export function modelPlays(model: StageModel, seed: number): (run: StageTry) => StageOutcome {
  const rand = mulberry(seed ^ 0x5bd1e995);
  return ({ chapter, stage, tries, first }) => {
    const won = rand() * 100 < (first ? 95 : model.win[chapter - 1][stage - 1] + model.grit * tries);
    // a lost run ends in the last two yards or the hall more often than not
    const yards = won ? PER : Math.min(4, Math.floor(1 + 4 * Math.sqrt(rand())));
    return { won, yards, seconds: won ? 325 : 45 + yards * 65, lowest: won && rand() * 100 < model.clean ? 60 : 20, kills: 160 * yards,
      elites: 1 + Math.floor(yards / 2), bosses: won ? 1 : 0, wayside: 0 };
  };
}

/** The first cleared stage short of three stars, or null. */
function starChase(stars: readonly number[]): number | null {
  const n = stars.findIndex((v) => v > 0 && v < 3);
  return n < 0 ? null : n + 1;
}

/** The save with the chapters the stages come to: the clears, the waves and the stars (300 in all, a chapter's being 60). */
function mirror(s: SaveData, stars: readonly number[]): SaveData {
  const total = (n: number) => stars.slice(0, n * PER).reduce((a, b) => a + b, 0);
  const done = (c: number) => stars.slice((c - 1) * PER, c * PER).filter((v) => v > 0).length;
  const each = (of: (c: number) => number) => Array.from({ length: BALANCE.chapters }, (_, i) => of(i + 1));
  const next = {
    ...s,
    cleared: each(done).filter((n) => n === PER).length,
    best: each((c) => done(c) * STAGE_WAVES),
    stars: each((c) => Math.floor(total(c) / PER) - Math.floor(total(c - 1) / PER)),
  };
  next.sutras = sutraBits(earnedSutras(next));
  next.gear = grantRelics(next.gear, unlockedRelics(next));
  return next;
}

export function stageJourney(plan: StagePlan, play: (run: StageTry) => StageOutcome, log: (line: string) => void = () => {}): StageJourney {
  const rand = mulberry(plan.seed);
  const stars = Array<number>(STAGES).fill(0);
  let s = withMonk(newSave(), plan.monk);
  let now = new Date(2026, 9, 5, 8).getTime();
  let runs = 0;
  let minutes = 0;
  let tries = 0;
  let brought: Pick<StageClear, 'bonus' | 'sutras'> | null = null;
  const out: StageJourney = { clears: [], days: [] };
  const open = () => stars.findIndex((v) => v === 0) + 1;
  for (let day = 1; day <= plan.days && open(); day++) {
    const t: Tally = { jade: 0, copper: 0 };
    for (let session = 0; session < 2; session++) {
      const began = now;
      // a new player's save goes straight into his first run, and sees the lobby after it
      const visit = () => spend(gained(t, s, lobby(s, now, plan, rand)), now, plan, rand);
      if (s.firstRunDone) s = visit();
      for (let r = 0; r < plan.runsPerSession && open(); r++) {
        const chase = r < plan.stars ? starChase(stars) : null;
        const n = chase ?? open();
        const [chapter, stage] = [Math.ceil(n / PER), ((n - 1) % PER) + 1];
        const fresh = chase === null;
        // the grit is the first uncleared stage's alone
        const { bonus } = loadout(fresh ? s : { ...s, grit: 0 }, chapter, false, BALANCE.stages.grit);
        const sutras = earnedSutras(s);
        const first = !s.firstRunDone;
        // what he brings to the stage, without what the losses there will add and the newcomer's head start of one run
        if (fresh) brought ??= { bonus: loadout({ ...s, grit: 0, firstRunDone: false }, chapter, false).bonus, sutras };
        const o = play({ seed: plan.seed * 10007 + runs, chapter, stage, tries: fresh ? tries : 0, first, bonus, sutras, relic: s.relic,
          monk: s.monk });
        runs++;
        minutes += o.seconds / 60;
        const pay = stagePay(s, { chapter, stage, hard: false, won: o.won, yards: o.yards, lowest: o.lowest, revived: false, fresh,
          wayside: o.wayside }, rand);
        const relics = unlockedRelics(s);
        let { level, xp } = s;
        for (xp += pay.xp; xp >= xpToNext(level); level++) xp -= xpToNext(level);
        const paid: SaveData = {
          ...s,
          level,
          xp,
          copper: s.copper + pay.copper + (pay.chest?.copper ?? 0),
          jade: s.jade + (pay.chest?.jade ?? 0),
          runs: s.runs + 1,
          kills: s.kills + o.kills,
          firstRunDone: true,
          gear: grantRelics(addDrops(s.gear, pay.drops), relics),
        };
        s = gained(t, s, plan.ads ? doubleCopper(paid, { copper: pay.copper }) : paid);
        stars[n - 1] = Math.max(stars[n - 1], pay.stars);
        if (fresh) {
          tries++;
          if (o.won) {
            out.clears.push({ chapter, stage, day, runs, minutes: Math.round(minutes), tries, stars: pay.stars, ...brought! });
            tries = 0;
            brought = null;
          }
          s = { ...s, grit: o.won ? 0 : Math.min(BALANCE.grit.max, s.grit + (pay.grit ? 1 : 0)) };
        }
        s = mirror(s, stars);
        s = noteRun(s, now,
          runTally({ waves: pay.waves, kills: o.kills, elites: o.elites, bosses: o.bosses, stars: pay.stars, relic: s.relic,
            monk: s.monk }));
        s = spend(gained(t, s, plan.lobby ? claimAll(s, now, rand) : s), now, plan, rand);
        if (first) s = visit();
        now += (o.seconds + BETWEEN * 60) * 1000;
      }
      now = began + 12 * HOUR;
    }
    const total = stars.reduce((a, b) => a + b, 0);
    out.days.push({ day, runs, minutes: Math.round(minutes), copper: s.copper, jade: s.jade, jadeIn: t.jade, copperIn: t.copper,
      gearFull: gearFull(s), trained: s.trained, stars: total });
    log(
      `day ${day}: next ${open() ? `${Math.ceil(open() / PER)}-${((open() - 1) % PER) + 1}` : 'none'}, ${runs} runs, ${
        Math.round(minutes)
      } min, ${total} stars, copper +${t.copper}, jade +${t.jade}, trained ${s.trained} | ${describe(s).bonus}`,
    );
  }
  return out;
}
