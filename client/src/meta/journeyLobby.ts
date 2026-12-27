import { MONK_IDS, type MonkId } from '@hk/engine';
import { BALANCE } from './balance';
import { claimBonus, claimTask, rollDay } from './daily';
import { buyDye, dyePrice } from './dyes';
import { bestTier, mergeAll, type ItemId } from './gear';
import { claimGoal, claimWeekBonus, thisWeek } from './goals';
import { lightLamp } from './lamps';
import { loadout } from './loadout';
import { collectPatrol, patrolOpen, quickLeft, quickPatrol, startPatrol } from './patrol';
import type { SaveData } from './save';
import { chestBlock, chestsLeft, gearFull, jadeTargeted, openChest, targetItems } from './shop';
import { train, trainBlock } from './training';

// A dev tool, not shipped: what the journey bots (journey.ts, stageJourney.ts) do in the lobby between runs.

/** Whether the bot uses the patrol, the shop and the daily tasks, and watches every rewarded ad on offer. */
export interface LobbyPlan {
  lobby: boolean;
  ads: boolean;
}

/** What came in over a day (a step that spends adds nothing). */
export interface Tally {
  jade: number;
  copper: number;
}
export function gained(t: Tally, before: SaveData, after: SaveData): SaveData {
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

export const HOUR = 3600 * 1000;

/** A seeded [0, 1) source, so a journey replays. */
export function mulberry(seed: number): () => number {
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
export function spend(s: SaveData, now: number, plan: LobbyPlan, rand: () => number): SaveData {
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
export function lobby(s: SaveData, now: number, plan: LobbyPlan, rand: () => number): SaveData {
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

export function claimAll(s: SaveData, now: number, rand: () => number): SaveData {
  for (let i = 0; i < s.daily.tasks.length; i++) s = claimTask(s, now, i);
  s = claimBonus(s, now);
  for (let i = 0; i < thisWeek(s, now).tasks.length; i++) s = claimGoal(s, now, i);
  return claimWeekBonus(s, now, rand)?.save ?? s;
}

export function describe(s: SaveData): { bonus: string; gear: string } {
  const bonus = Object.entries(loadout(s).bonus).map(([k, v]) => `${k}:${v}`).join(',');
  const gear = Object.entries(s.gear).map(([id, n]) => `${id}${n.map((c) => c || '.').join('')}`).join(' ');
  return { bonus, gear };
}

/** The save playing as `monk`, owned (the save as it is when left out). */
export function withMonk(s: SaveData, monk: MonkId | undefined): SaveData {
  return monk ? { ...s, monk, monks: s.monks | (1 << MONK_IDS.indexOf(monk)) } : s;
}
