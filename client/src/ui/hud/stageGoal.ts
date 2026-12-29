import { hallWave, isEliteWave, YARD, yardProgress, type BossKind, type SimState } from '@hk/engine';
import { SIGN_YARD } from '@hk/engine/doors';
import { hallTwins } from '../../game/eliteBar';
import { t, type Key } from '../../i18n';

// What the HUD says of a stage's run (docs/yard-design.md sections 2 and 5), the pure part: the bar under
// the yard counter, the line below that and whose hall it is. A stage counts yards and kills: its waves
// are the engine's word and never shown.

/** The bosses who come back stronger under another name; the rest keep theirs. */
const EMPOWERED: Partial<Record<BossKind, Key>> = {
  abbot: 'boss.empowered',
  carp: 'boss.carpEmpowered',
  witch: 'boss.witchEmpowered',
  judge: 'boss.judgeEmpowered',
};

/** How far the horde is felled towards the doors, 0 to 100; null in the hall, which ends with its foe. */
export function stageBar(s: SimState): number | null {
  return hallWave(s.config, s.wave) ? null : yardProgress(s);
}

/** The kills until the next elite comes: known on the wave before its own, in the same yard; null otherwise. */
export function eliteKills(s: SimState): number | null {
  const { yard, wave } = s;
  if (!yard || wave <= 0 || yard.pause > 0 || yard.quota <= 0 || wave % YARD.waves === 0) return null;
  // the Elite's sign brings one more on a wave of its own
  const signed = yard.stage?.sign === 'elite' && wave % YARD.waves === SIGN_YARD.eliteWave - 1;
  return signed || isEliteWave(wave + 1, s.config.waves) ? Math.max(0, yard.quota - s.waveKills) : null;
}

/** The count to the elite steps in tens and goes one by one from ten, so the line turns over a few times, not on every kill. */
export function goalStep(kills: number): number {
  return kills > 10 ? Math.ceil(kills / 10) * 10 : kills;
}

/** The line under the counter: which way on while doors stand open, else how near the elite is; `n` the number it counts down. */
export function stageGoal(s: SimState): { line: string; n: number | null } | null {
  const doors = s.yard?.stage?.doors ?? [];
  if (doors.length > 0) {
    const key: Key = doors[0].sign === 'hall' ? 'run.toHall' : doors.length > 1 ? 'run.doors' : 'run.door';
    return { line: t(key), n: null };
  }
  const left = eliteKills(s);
  if (left === null) return null;
  const n = goalStep(left);
  return { line: t('run.eliteKills', { n }), n };
}

/** The names of whoever holds the hall, once in it. */
export function hallFoes(s: SimState): string {
  if (s.boss) return t((s.boss.empowered && EMPOWERED[s.boss.kind]) || `boss.${s.boss.kind}`);
  if (hallTwins(s)) return t('boss.twins');
  return [...new Set(s.elites.map((e) => t(`foe.${e.kind}.name`)))].join(' · ');
}
