import type { SimEvent } from '../events';
import { BELL, OGRE, PUPPETEER, TURTLE } from '../night';
import type { Boss, SimState } from '../state';

// How the boss takes a hit (combat.ts): its health, and the night bosses' ways (night.ts): the
// turtle cannot be hurt in its shell, a stuck, flipped or winded one takes more, hits on the
// puppeteer cut his leash, and the relic will not pick him out from among his puppets. Its own
// module, without the boss steps, so combat does not import them.

/** Takes damage; true when this blow brings it down. */
export function hurtBoss(b: Boss, value: number): boolean {
  const was = b.hp;
  b.hp = Math.max(0, b.hp - value);
  return was > 0 && b.hp === 0;
}

/** The turtle in its shell: from the withdraw to the end of its last leg, no hit gets through. */
export function nightImmune(b: Boss): boolean {
  return b.night?.move === 'spin' && (b.phase === 'windup' || b.phase === 'act');
}

/** A hit of `value` on boss `b`, more while it is open (stuck, flipped, winded). */
export function nightTakes(b: Boss, value: number): number {
  if (!b.night || b.night.weak <= 0) return value;
  const pct = b.kind === 'bell' ? BELL.weakPct : b.kind === 'turtle' ? TURTLE.weakPct : b.kind === 'ogre' ? OGRE.weakPct : 100;
  return Math.trunc((value * pct) / 100);
}

/** Whether the puppeteer holds the heroes on his leash. */
export function leashed(b: Boss | null): boolean {
  return !!b && b.night?.move === 'leash' && b.phase === 'act';
}

/** A hit landed on boss `b`: PUPPETEER.cuts of them break his leash. */
export function nightStruck(b: Boss, events: SimEvent[]): void {
  if (!leashed(b) || ++b.night!.cuts < PUPPETEER.cuts) return;
  b.phase = 'recover';
  b.t = 0;
  events.push({ type: 'night', move: 'leash', x: b.x, y: b.y });
}

/** Puppets standing: while one does, the relic does not lock onto the puppeteer. */
export function puppetsUp(s: SimState): boolean {
  if (s.boss?.kind !== 'puppeteer') return false;
  for (const m of s.mobs) if (m.kind === 'puppet' && m.hp > 0) return true;
  return false;
}
