import { PEAK } from '../config';
import type { Mob, SimState } from '../state';

// Chapter 5's Demon Peak mobs (docs/content.md "Enemies"; tuning in PEAK). The drum demon beats
// (`t` ticks to the next beat) and the mobs around it run fast. The eye pillar walks in, then
// stands for good (`t` 1) sweeping a beam (`vx` its angle in brads, `vy` its turn, 1 or -1). The
// soul hook stops at range, fixes its line on the hero (`t` from PEAK.hook.warn down to 0, `vx`,
// `vy` the line's direction per TRIG_ONE), then throws: a hero on the line is pulled to it (`t`
// below 0). A planted pillar and a staring or pulling hook keep out of the horde step.
// Their per-tick steps live in peakStep.ts.

/** Ticks to a drum demon's next beat. */
export function drumTimer(s: SimState): number {
  return PEAK.drum.beat + s.ai.int(PEAK.drum.spread + 1);
}

/** Ticks to a soul hook's next stare. */
export function hookTimer(s: SimState): number {
  return PEAK.hook.cooldown + s.ai.int(PEAK.hook.spread + 1);
}

/** Whether mob `m` keeps out of the horde step: a planted eye pillar, a soul hook staring or pulling. */
export function peakStill(m: Mob): boolean {
  if (m.kind === 'eyepillar') return m.t === 1;
  return m.kind === 'hook' && (m.t < 0 || (m.t > 0 && m.t <= PEAK.hook.warn));
}

/** An eye pillar's beam angle (brads) while it sweeps, else null (walking in, stunned or fallen). */
export function beamOf(m: Mob): number | null {
  return m.kind === 'eyepillar' && m.t === 1 && m.hp > 0 && m.stun === 0 ? m.vx : null;
}

/** A soul hook's line (direction per TRIG_ONE) while it stares or pulls, else null. */
export function hookLine(m: Mob): { dx: number; dy: number; pulling: boolean } | null {
  if (m.kind !== 'hook' || m.hp <= 0 || !peakStill(m)) return null;
  return { dx: m.vx, dy: m.vy, pulling: m.t < 0 };
}




