import { RELIC_IDS } from '@hk/engine/relics';
import { BALANCE } from './balance';
import { ITEM_IDS, TIERS } from './gear';
import { openInscriptions } from './inscriptions';
import { mastered } from './mastery';
import { hardClears } from './progress';
import { ACHIEVED_BITS, type SaveData } from './save';
import { openTechniques } from './techniques';

// Achievements (docs/live-ops.md "Retention"): long-term goals that each pay jade once, claimed
// in the tasks panel. Progress is read from what the save already keeps (plus the lifetime
// kills), so a goal reached before the achievements existed simply waits to be claimed. Pure:
// functions take a save and return a new one. New goals go at the end of the list: a claim is
// the goal's index in `save.achieved`.

export type AchievementKind = 'runs' | 'kills' | 'clear' | 'hard' | 'codex' | 'level' | 'trained' | 'tier' | 'monks' | 'streak' | 'mastered'
  | 'inscriptions' | 'techniques';

/**
 * Finish `n` runs, defeat `n` enemies, clear chapter `n` (or hard chapter `n`), record `n` Codex
 * entries, reach level `n`, buy `n` training nodes, own an item of tier `n` (gear.ts Tier) or
 * own `n` monks, play the daily challenge `n` days in a row, master `n` relics, open `n`
 * inscriptions or `n` techniques (docs/mastery.md Part 4); it pays `jade` once.
 */
export interface AchievementGoal {
  kind: AchievementKind;
  n: number;
  jade: number;
}

export type AchievementState = 'open' | 'ready' | 'claimed';

const GOALS = BALANCE.achievements;

/** The best tier owned of any item, -1 for none. */
function bestTier(save: SaveData): number {
  let best = -1;
  for (const id of ITEM_IDS) for (let t = best + 1; t < TIERS; t++) if (save.gear[id][t] > 0) best = t;
  return best;
}

function bits(n: number): number {
  let c = 0;
  for (let v = n; v > 0; v >>= 1) c += v & 1;
  return c;
}

function claimed(achieved: readonly number[], i: number): boolean {
  return ((achieved[Math.floor(i / ACHIEVED_BITS)] ?? 0) & (1 << (i % ACHIEVED_BITS))) !== 0;
}

function withClaimed(achieved: readonly number[], i: number): number[] {
  const out = [...achieved];
  const w = Math.floor(i / ACHIEVED_BITS);
  while (out.length <= w) out.push(0);
  out[w] |= 1 << (i % ACHIEVED_BITS);
  return out;
}

/** Where the save stands on a goal's kind, in the goal's own unit. */
export function achievementProgress(save: SaveData, kind: AchievementKind): number {
  switch (kind) {
    case 'runs':
      return save.runs;
    case 'kills':
      return save.kills;
    case 'clear':
      return save.cleared;
    case 'hard':
      return hardClears(save);
    case 'codex':
      return save.codex.length;
    case 'level':
      return save.level;
    case 'trained':
      return save.trained;
    case 'tier':
      return Math.max(0, bestTier(save));
    case 'monks':
      return bits(save.monks);
    case 'streak':
      return save.bestStreak;
    case 'mastered':
      return RELIC_IDS.filter((r) => mastered(save, r)).length;
    case 'inscriptions':
      return openInscriptions(save).length;
    case 'techniques':
      return openTechniques(save).length;
  }
}

export function achievementState(save: SaveData, i: number): AchievementState {
  if (claimed(save.achieved, i)) return 'claimed';
  const g = GOALS[i];
  return achievementProgress(save, g.kind) >= g.n ? 'ready' : 'open';
}

/** Indexes of the achievements reached and not yet claimed. */
export function achievementsReady(save: SaveData): number[] {
  return GOALS.flatMap((_, i) => (achievementState(save, i) === 'ready' ? [i] : []));
}

/** Indexes in the order the panel lists them: ready first, then open, the claimed last. */
export function achievementOrder(save: SaveData): number[] {
  const rank = { ready: 0, open: 1, claimed: 2 };
  return GOALS.map((_, i) => i).sort((a, b) => rank[achievementState(save, a)] - rank[achievementState(save, b)] || a - b);
}

export function achievementsClaimed(save: SaveData): number {
  return save.achieved.reduce((n, w) => n + bits(w), 0);
}

/** Pays achievement `i` when it is reached and not yet claimed. */
export function claimAchievement(save: SaveData, i: number): SaveData {
  if (achievementState(save, i) !== 'ready') return save;
  return { ...save, jade: save.jade + GOALS[i].jade, achieved: withClaimed(save.achieved, i) };
}

/** Pays every reached achievement at once. */
export function claimAllAchievements(save: SaveData): SaveData {
  return achievementsReady(save).reduce(claimAchievement, save);
}

/** The jade every reached achievement would pay now. */
export function readyJade(save: SaveData): number {
  return achievementsReady(save).reduce((n, i) => n + GOALS[i].jade, 0);
}
