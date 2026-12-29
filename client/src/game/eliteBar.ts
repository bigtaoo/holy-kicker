import { hallWave, isMidBoss, twinHp, type SimState } from '@hk/engine';
import type { Key } from '../i18n';

// What the elites' one health bar shows (eliteView.ts EliteCrowd), the pure part: the mid-boss twins
// share it, a first run's lone elite has it to itself, and so has whoever holds a stage's hall.

export interface EliteBar {
  name: Key;
  /** The health the full bar stands for; null for that of every elite seen since the last ones fell. */
  hp: number | null;
  /** They stand as a boss: drawn bigger. */
  boss: boolean;
}

/** The bar over the elites of `s`, or null for none. */
export function eliteBar(s: SimState): EliteBar | null {
  const { config: c, elites } = s;
  if (elites.length === 0) return null;
  if (hallWave(c, s.wave)) return { name: hallTwins(s) ? 'boss.twins' : 'run.eliteBar', hp: null, boss: true };
  if (isMidBoss(s.wave, c.waves)) return { name: 'boss.twins', hp: 2 * twinHp(c.chapter, s.wave, c.hard), boss: true };
  return c.firstRun && elites.length === 1 ? { name: 'run.eliteBar', hp: elites[0].maxHp, boss: false } : null;
}

/** The hall of a chapter 1 stage that another chapter's mid-boss would hold is the twins'. */
export function hallTwins(s: SimState): boolean {
  const { chapter, stage } = s.config;
  return chapter === 1 && (stage === 2 || stage === 4) && hallWave(s.config, s.wave);
}
