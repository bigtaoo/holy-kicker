import { median } from './median';
import { LIMITS, STAGES, stageLabel, type PropValue } from './protocol';

// The stage part of the operator's numbers (GET /v1/stats `stages`, the /dash "Stages" section): per
// stage of a chapter, "3-2" and in hard mode "H3-2", the runs finished, won and given up, how long they
// took, how far they came and the doors chosen. A store tallies the window's `run_end`s that name a stage
// and its `door`s (stageWire.ts), the same rule for the memory store and MongoDB; the open field's runs
// stay in the boards' rows (stats.ts boardsOf), which a stage run never enters.

/** The props tallyStage reads: MongoDB groups on them. */
export const STAGE_PROPS = ['chapter', 'hard', 'stage', 'trial', 'won', 'gaveUp', 'tenths', 'yards', 'signs', 'took'] as const;

interface Tallied {
  runs: number;
  won: number;
  gaveUp: number;
  /** [tenths, runs] of the runs won and of the ones lost. */
  wonTenths: [number, number][];
  lostTenths: [number, number][];
  yards: number[];
  /** By `signs|took`. */
  doors: Map<string, number>;
}

/** What a store counts of each stage, by its label. */
export type StageTally = Map<string, Tallied>;

export interface StageRow {
  /** `3-2`, in hard mode `H3-2`; a season trial's runs apart, `H3-2 trial`. */
  stage: string;
  /** Runs finished, those won and those given up. */
  runs: number;
  won: number;
  gaveUp: number;
  /** Median length in seconds of the runs won and of the ones lost (given up too); 0 for none. */
  wonSecs: number;
  lostSecs: number;
  /** Runs by the yards they cleared, 0 to 4, of the runs that said so: with 4 the run reached the hall's doors. */
  yards: number[];
  /** The doors walked through: the signs offered (in the alphabet's order, one alone on a first run), the one taken, how often. */
  doors: { signs: string; took: string; n: number }[];
}

const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && Number(v) >= min && Number(v) <= max;

/** Adds `n` of event `e` to the tally: a stage run's `run_end` or a `door`, nothing for any other. */
export function tallyStage(t: StageTally, e: string, p: Partial<Record<string, PropValue>> | undefined, n = 1): void {
  if (!p || (e !== 'run_end' && e !== 'door') || !int(p.stage, 1, STAGES.count) || !int(p.chapter, 1, LIMITS.chapters)) return;
  const label = stageLabel(p.chapter, p.stage, p.hard === true) + (p.trial === true ? ' trial' : '');
  const row = t.get(label) ??
    { runs: 0, won: 0, gaveUp: 0, wonTenths: [], lostTenths: [], yards: Array.from({ length: STAGES.yards + 1 }, () => 0),
      doors: new Map<string, number>() };
  t.set(label, row);
  if (e === 'door') {
    const key = `${String(p.signs).split(',').sort().join(',')}|${String(p.took)}`;
    row.doors.set(key, (row.doors.get(key) ?? 0) + n);
    return;
  }
  row.runs += n;
  if (p.won === true) row.won += n;
  if (p.gaveUp === true) row.gaveUp += n;
  if (typeof p.tenths === 'number') (p.won === true ? row.wonTenths : row.lostTenths).push([p.tenths, n]);
  if (int(p.yards, 0, STAGES.yards)) row.yards[p.yards] += n;
}

/** Stage labels in play order: normal before hard, then by chapter and stage. */
export const byStageLabel = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

/** The rows of a tally, in play order. */
export function stagesOf(t: StageTally): StageRow[] {
  const secs = (xs: [number, number][]) => Math.round(median(xs) / 10);
  return [...t].sort(([a], [b]) => byStageLabel(a, b)).map(([stage, r]) => ({
    stage,
    runs: r.runs,
    won: r.won,
    gaveUp: r.gaveUp,
    wonSecs: secs(r.wonTenths),
    lostSecs: secs(r.lostTenths),
    yards: r.yards,
    doors: [...r.doors]
      .map(([key, n]) => ({ signs: key.split('|')[0], took: key.split('|')[1], n }))
      .sort((a, b) => b.n - a.n || a.signs.localeCompare(b.signs) || a.took.localeCompare(b.took)),
  }));
}
