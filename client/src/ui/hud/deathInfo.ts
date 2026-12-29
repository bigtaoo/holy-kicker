import { isShrineWave, type HurtSource, type MonkId, type SimState } from '@hk/engine';
import { BALANCE } from '../../meta/balance';
import type { RunPast } from '../../meta/falls';
import { chestWaves } from '../../meta/progress';

// What the death panel says about a fall (docs/design.md "Flow"): what killed the hero, read
// from the last blow that hurt him, and the nearest goal he fell short of. Pure.

/**
 * Why the hero fell: overrun by the horde, an elite's or boss's touch, a charge, a slam, an
 * emerger, a bullet, a ground zone, a late mob's blow (harder the longer he ran), or too few levels
 * for the wave whatever the last blow was.
 */
export type DeathCause = 'crowd' | 'touch' | 'charge' | 'slam' | 'emerge' | 'bullet' | 'zone' | 'chase' | 'level';

/**
 * The goal a fall came closest to, `n` more waves to clear away: wave `wave`'s chest, the shrine on
 * wave `wave`, the clear (`wave` the last), beating the best (`wave` the furthest wave reached), or
 * (`record`, n 0) a new best, `wave` the wave reached. Waves are named as the HUD and the lobby name
 * them: the wave reached, not the count cleared.
 */
export interface Goal {
  kind: 'record' | 'chest' | 'shrine' | 'clear' | 'best';
  wave: number;
  n: number;
}

/** What the death panel shows besides the revive offer. */
export interface DownInfo {
  cause: DeathCause;
  goal: Goal | null;
  /** The monk who fell, for the picture (the kicker when unknown). */
  monk?: MonkId;
}

function causeOf(src: HurtSource | null): Exclude<DeathCause, 'level'> {
  switch (src) {
    case 'elite':
    case 'boss':
      return 'touch';
    case 'charge':
    case 'slam':
    case 'emerge':
    case 'bullet':
    case 'zone':
      return src;
    // the late mobs hunt a hero who keeps running (their blows grow with it): the tip is to stop
    case 'mask':
    case 'serpent':
    case 'fuse':
      return 'chase';
    // the map's hazards land as marked ground, and the night bosses' blows (engine night.ts) as the marks that warned of them
    case 'map':
    case 'toll':
    case 'ice':
    case 'gale':
      return 'zone';
    case 'drop':
      return 'slam';
    case 'shell':
      return 'charge';
    case 'puppet':
      return 'bullet';
    default:
      return 'crowd';
  }
}

/** The level a hero normally has on `wave` (BALANCE.fall), straight between the measured waves. */
export function expectedLevel(wave: number): number {
  const { levelEvery, levels } = BALANCE.fall;
  const at = (i: number) => (i <= 0 ? 1 : levels[Math.min(i, levels.length) - 1]);
  const i = Math.floor(wave / levelEvery);
  if (i >= levels.length) return levels[levels.length - 1];
  return at(i) + ((at(i + 1) - at(i)) * (wave - i * levelEvery)) / levelEvery;
}

/** The cause of a fall on `wave` at `level`, from the last blow's source (null if none was seen). */
export function deathCause(src: HurtSource | null, level: number, wave: number): DeathCause {
  return level <= expectedLevel(wave) - BALANCE.fall.levelGap ? 'level' : causeOf(src);
}

/** The wave a fall is judged by; 0 on a stage, which shows no waves and has levels of its own. */
export function fallWave(s: SimState): number {
  return s.yard?.stage ? 0 : s.wave;
}

/** Order among goals equally near: the chapter clear first, the shrine last. */
const RANK: Goal['kind'][] = ['clear', 'chest', 'best', 'shrine'];

/**
 * The nearest goal of a run that fell on `wave` of a chapter of `last` waves: a new best when it
 * beat the chapter's, else whichever of the next unclaimed progress chest, beating the best, the
 * next shrine and the chapter clear is the fewest waves away (the short first run, `first`, pays
 * its first chest sooner: chestWaves). Null in the sandbox. The short run's last wave clears no
 * chapter, so there the chest it pays is named instead.
 */
export function nearestGoal(wave: number, last: number, past: RunPast, first = false): Goal | null {
  if (last <= 0) return null;
  const cleared = Math.max(0, wave - 1);
  if (past.best > 0 && cleared > past.best) return { kind: 'record', wave: Math.min(wave, last), n: 0 };
  // chests, the best and the clear count waves cleared; a shrine waits at the start of its wave
  const goals: Goal[] = first ? [] : [{ kind: 'clear', wave: last, n: last - cleared }];
  const chests = chestWaves(first);
  const chest = chests.findIndex((w, k) => !(past.chests & (1 << k)) && w > cleared);
  if (chest >= 0) goals.push({ kind: 'chest', wave: chests[chest], n: chests[chest] - cleared });
  if (past.best > 0) goals.push({ kind: 'best', wave: Math.min(past.best + 1, last), n: past.best + 1 - cleared });
  for (let w = wave + 1; w < last; w++) {
    if (isShrineWave(w, last)) {
      goals.push({ kind: 'shrine', wave: w, n: w - wave });
      break;
    }
  }
  goals.sort((a, b) => a.n - b.n || RANK.indexOf(a.kind) - RANK.indexOf(b.kind));
  return goals[0] ?? null;
}
