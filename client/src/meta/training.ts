import type { Stat } from '@hk/engine';
import { BALANCE } from './balance';
import type { SaveData } from './save';

// Training (docs/design.md "Meta progression"): a single fixed line of nodes, bought in order
// with copper; node n opens at player level n + unlocks.trainLevel - 1 (the first one right
// after the first run). Plain stats on a repeating cycle, with an extra free revive on a few nodes. `copper`
// (more copper from runs) and `revive` act outside the engine; the rest are engine stats.

export type TrainStat = Stat | 'copper' | 'revive';

export interface TrainingBalance {
  nodes: number;
  /** Every this many nodes the cycle's values grow by their first amount again (node 51 adds twice what node 1 does). */
  valueStep: number;
  /** The stats the line repeats, with what each node adds. */
  cycle: [TrainStat, number][];
  /** Nodes (1-based) that give a free revive instead of their cycle stat. */
  reviveNodes: number[];
  /** What the first nodes cost, so a first run that dies early still buys one; the formula takes over after them. */
  introCosts: number[];
  costBase: number;
  costStep: number;
}

export interface TrainNode {
  /** 1-based place on the line. */
  n: number;
  stat: TrainStat;
  value: number;
  cost: number;
  /** The player level that opens it. */
  level: number;
}

const TRAIN = BALANCE.training;

/** How many times its cycle value node n adds: 1 up to valueStep, 2 after it, and so on (a revive node gives one revive whatever). */
export function valueTimes(n: number): number {
  return 1 + Math.floor((n - 1) / TRAIN.valueStep);
}

export function trainNode(n: number): TrainNode {
  const [stat, base]: [TrainStat, number] = TRAIN.reviveNodes.includes(n) ? ['revive', 1] : TRAIN.cycle[(n - 1) % TRAIN.cycle.length];
  const value = stat === 'revive' ? base : base * valueTimes(n);
  return { n, stat, value, cost: TRAIN.introCosts[n - 1] ?? TRAIN.costBase + TRAIN.costStep * (n - 1),
    level: n + BALANCE.unlocks.trainLevel - 1 };
}

/** The next node to buy, or null once the line is done. */
export function nextNode(save: SaveData): TrainNode | null {
  return save.trained < TRAIN.nodes ? trainNode(save.trained + 1) : null;
}

export type TrainBlock = 'done' | 'level' | 'copper' | null;

/** Why the next node cannot be bought now, or null when it can. */
export function trainBlock(save: SaveData): TrainBlock {
  const node = nextNode(save);
  if (!node) return 'done';
  if (save.level < node.level) return 'level';
  return save.copper < node.cost ? 'copper' : null;
}

/** The copper nodes `from`+1 to `to` cost together (a merge charges the nodes one save bought and the other did not). */
export function trainCost(from: number, to: number): number {
  let sum = 0;
  for (let n = from + 1; n <= to; n++) sum += trainNode(n).cost;
  return sum;
}

export function train(save: SaveData): SaveData {
  const node = nextNode(save);
  if (!node || trainBlock(save)) return save;
  return { ...save, copper: save.copper - node.cost, trained: save.trained + 1 };
}

/** What the bought nodes add up to. */
export function trainingStats(save: Pick<SaveData, 'trained'>): Partial<Record<TrainStat, number>> {
  const out: Partial<Record<TrainStat, number>> = {};
  for (let n = 1; n <= save.trained; n++) {
    const node = trainNode(n);
    out[node.stat] = (out[node.stat] ?? 0) + node.value;
  }
  return out;
}
