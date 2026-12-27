import type { MonkId } from '@hk/engine';
import type { AchievementGoal } from './achievements';
import type { Stat } from '@hk/engine';
import data from './balance.json';
import type { ArenaBalance } from './arena';
import type { ChallengeBalance } from './challenge';
import type { BackBalance } from './back';
import type { DailyBalance } from './daily';
import type { DyeBalance } from './dyes';
import type { EventsBalance } from './events';
import type { GoalsBalance } from './goals';
import type { MeritBalance } from './merit';
import type { MasteryBalance } from './mastery';
import type { LowHealthBalance } from '../game/lowHealth';
import type { GearBalance } from './gear';
import type { InscriptionBalance } from './inscriptions';
import type { LampBalance } from './lamps';
import type { PatrolBalance } from './patrol';
import type { ReminderBalance } from './reminders';
import type { ShopBalance } from './shop';
import type { TrainingBalance } from './training';
import type { TrialBalance } from './trial';
import type { WelcomeGift } from './welcome';

// Balance numbers live in balance.json, never in code, so they can move to remote config
// later (docs/platforms.md "Platforms, saves and server"). All values are starting points.

export interface Chest {
  wave: number;
  copper: number;
  jade: number;
}

export interface Balance {
  chapters: number;
  /** How many chapters on a hard chapter pays and drops as (progress.ts stage). */
  hardStage: number;
  /** A run's third star: the hero's health never under `lowest` percent (progress.ts runStars). */
  stars: { lowest: number };
  /**
   * The stages of a chapter (docs/yard-design.md "Meta progress"): the stars of its fifteen that open their hard mode,
   * the stars from one blessing to the next, the waves of a chapter run a cleared yard (or the hall) pays like
   * (stagePay.ts), the yards a lost try must have cleared to give grit, and what each such
   * try adds to the next (less than a chapter run's: a stage is won in fewer tries).
   */
  stages: { perChapter: number; hardStars: number; blessingStars: number; yardWaves: number; gritYards: number;
    grit: Partial<Record<Stat, number>> };
  waves: number;
  /** Rewarded-ad revives per run; wave length and the wave plan are engine rules (engine/config.ts). */
  revives: number;
  /** At most one interstitial every this many minutes of play, on every host (platform/adPacing.ts). */
  ads: { interstitialMinutes: number };
  /** The low-health warning (game/lowHealth.ts): when the heart beats and how fast. */
  lowHealth: LowHealthBalance;
  grit: GritBalance;
  novice: NoviceBalance;
  /**
   * Seconds the level-up cards stand open untouched before a hand taps the suggested one; `soon` for the
   * first run's first hand pick (ui/cards/cardNudge.ts).
   */
  cardNudge: { after: number; soon: number };
  /**
   * A run's level-up card actions (the engine's RunConfig.cards): free rerolls, rerolls a rewarded ad buys
   * after them, bans, skips, and the health a skip heals, percent of max.
   */
  cards: { rerolls: number; adRerolls: number; bans: number; skips: number; skipHealPercent: number };
  copperPerWave: number;
  copperChapterStep: number;
  chests: Chest[];
  /** Extra copper per shrine offering the run won, percent of the wave copper. */
  offeringPercent: number;
  /** Each incense altar the run kept burning to its end (act 2's map 1) pays the copper of this many waves. */
  altarWaves: number;
  /**
   * A curse stele's pay (engine 67, docs/run-variety.md): this percent of a wave's copper for every wave
   * cleared after a curse was taken, per curse, all of it at most `curseCapPercent` of the waves' copper.
   */
  curseWavePercent: number;
  curseCapPercent: number;
  xpPerWave: number;
  levelXpBase: number;
  levelXpStep: number;
  /**
   * The level the first training node opens at (each next node one level later), the codex's
   * chapter, and the chapter to clear for each relic (RELIC_IDS order) and before each monk can be
   * bought (unlocks.ts, docs/unlocks.md).
   */
  unlocks: { trainLevel: number; codexChapter: number; relics: number[]; monks: Record<MonkId, number> };
  /** Where each inscription opens and the gear tier that opens a slot's socket (inscriptions.ts). */
  inscriptions: InscriptionBalance;
  /** Star blessings (unlocks.ts): a permanent bonus of `n` to `stat` once the normal chapters' stars total `stars`. */
  blessings: Blessing[];
  /** What earns each sutra (progress.ts sutraGoal), in SUTRA_IDS order. */
  sutras: SutraGoal[];
  gear: GearBalance;
  training: TrainingBalance;
  shop: ShopBalance;
  patrol: PatrolBalance;
  /** The iOS app's local reminders (reminders.ts): when they are offered and when they ring. */
  reminders: ReminderBalance;
  daily: DailyBalance;
  goals: GoalsBalance;
  /** The merit path's seasons, points and track (merit.ts). */
  merit: MeritBalance;
  /** Relic mastery's ranks and jade (mastery.ts, docs/mastery.md Part 2). */
  mastery: MasteryBalance;
  /** A new player's welcome gifts (welcome.ts), one a day from the first run's day. */
  welcome: WelcomeGift[];
  /** The long-term goals and the jade each pays once (achievements.ts), one bit of `achieved` each; new ones go last. */
  achievements: AchievementGoal[];
  /** Jade price of each monk (monks.ts); the kicker is free. */
  monks: Record<MonkId, number>;
  /** The robe dyes (dyes.ts): where the shop opens, prices by tier, the list in save order. */
  dyes: DyeBalance;
  /** The season trial (trial.ts): the mutators by season and the milestones. */
  trial: TrialBalance;
  /** The offering lamps (lamps.ts): where they open, their prices, titles and dyes. */
  lamps: LampBalance;
  fall: FallBalance;
  firstRun: FirstRunBalance;
  /** The daily challenge (challenge.ts): the player level it opens at and its milestones. */
  challenge: ChallengeBalance;
  /** The arena (arena.ts): the clears it opens after and its copper per minute survived. */
  arena: ArenaBalance;
  /** The most a gift code may pay (the server's caps, server/src/codes.ts), and how many redeemed ids a save keeps. */
  codes: { max: { copper: number; jade: number; drops: number }; kept: number; retryMinutes: number };
  /** Limited-time events (events.ts): their templates' rules and rewards and the shipped schedule. */
  events: EventsBalance;
  /** The return gift (back.ts) for a player who stayed away. */
  back: BackBalance;
}

/**
 * A beat of slow motion, real seconds: the sim stands still for `stop`, runs at `scale` for `hold`,
 * then eases back up to full speed over `ease`; the camera punches in to `zoom` and back meanwhile.
 */
export interface SlowBeat {
  stop: number;
  hold: number;
  ease: number;
  scale: number;
  zoom: number;
}

/**
 * A new player's first run: the engine seed it always plays (so its card deals are known), and
 * how many level-ups take a card by themselves (ui/shell/run/runWatch.ts autoPick). Seed 146 was picked
 * (2026-10-24, engine 50, was 92) with the balance bots following the suggested card: on it the
 * standing-still bot gets the healing pool and the casual one evolves by wave 6.
 * client/src/game/firstRun.test.ts locks its first cards, so an engine change that reshuffles
 * them fails there and wants the seed search run again.
 */
interface FirstRunBalance {
  seed: number;
  autoPicks: number;
  /**
   * Its length: it ends on the chapter's first mid-boss (progress.ts runWaves), a first win in
   * about 8 minutes that opens the lobby; it is no clear, the full chapter comes next.
   */
  waves: number;
  /** The wave whose clearing pays its first chest (BALANCE.chests[0]), earlier than a later run's (progress.ts chestWaves). */
  chestWave: number;
  /**
   * The beats after its first hand-picked card and its first elite down (game/slowMo.ts), and the one under the
   * kick's first hint in the `kickhint` experiment's `spot` arm (ui/hud/kickHint.ts kickSpot).
   */
  slowMo: { card: SlowBeat; elite: SlowBeat; kick: SlowBeat };
  /** Its camera starts this much closer and eases out to 1 from `hold` seconds over `ease` more (game/slowMo.ts openingZoom). */
  zoom: { scale: number; hold: number; ease: number };
}

/**
 * The death panel's "under-levelled" verdict (ui/hud/deathInfo.ts): `levels[i]` is the level a hero
 * normally has on wave `levelEvery * (i + 1)` (straight between, level 1 on wave 0), and a death
 * at least `levelGap` levels below it blames the level. Measured with the balance bots (casual
 * and skilled, chapter 1, seeds 1-8, no meta upgrades, 2026-10-16): both medians, which agree
 * within a level; the standing-still bot sits 4-6 levels below from wave 5 on.
 */
interface FallBalance {
  levelEvery: number;
  levels: number[];
  levelGap: number;
}

/**
 * Grit (loadout.ts): every lost run on the first uncleared chapter that got at least `minWaves`
 * far adds `bonus` to the next tries there, up to `max` times; clearing it starts over. It
 * turns the long tail of unlucky tries into a few.
 */
/**
 * A new player's first `runs` runs of chapter 1, before it is ever cleared, get `bonus` on top of
 * any grit (loadout.ts), so the first runs reach the twenties and a clear comes within a few tries.
 */
interface NoviceBalance {
  runs: number;
  bonus: Partial<Record<Stat, number>>;
}

interface GritBalance {
  max: number;
  minWaves: number;
  bonus: Partial<Record<Stat, number>>;
}

export interface Blessing {
  stars: number;
  stat: Stat;
  n: number;
}

/**
 * An achievement that grants a sutra: reach wave `n` in any chapter, record `n` Codex entries,
 * finish `n` runs, or clear chapter `n`.
 */
export interface SutraGoal {
  kind: 'wave' | 'codex' | 'runs' | 'clear';
  n: number;
}

export const BALANCE: Balance = data as unknown as Balance;
