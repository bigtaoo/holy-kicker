import { VARIETY, type CurseId } from '../config';
import type { SimState } from '../state';

// The stele's curses (variety.ts, engine 67), each a percent laid on one number of the run from the
// wave it was taken. Without a variety run (s.variety missing) every one returns its value unchanged.

/** True when the run carries curse `id`. */
export function cursed(s: SimState, id: CurseId): boolean {
  return !!s.variety && s.variety.curses.some((c) => c.id === id);
}

function scale(s: SimState, id: CurseId, value: number, pct: number): number {
  return cursed(s, id) ? Math.trunc((value * pct) / 100) : value;
}

/** A mob's health under Iron hide. */
export function curseHp(s: SimState, hp: number): number {
  return Math.max(1, scale(s, 'iron', hp, VARIETY.curse.ironPercent));
}

/** A blow to a hero under Sharp fangs. */
export function curseHurt(s: SimState, dealt: number): number {
  return scale(s, 'fangs', dealt, VARIETY.curse.fangsPercent);
}

/** A wave's horde under the Swarm. */
export function curseHorde(s: SimState, n: number): number {
  return scale(s, 'swarm', n, VARIETY.curse.swarmPercent);
}

/** A mob's speed under the Restless dead. */
export function curseSpeed(s: SimState, speed: number): number {
  return scale(s, 'restless', speed, VARIETY.curse.restlessPercent);
}

/** Healing a hero gets under Withering. */
export function curseHeal(s: SimState, heal: number): number {
  return scale(s, 'wither', heal, VARIETY.curse.witherPercent);
}
