import type { SimEvent } from '../events';
import { BELL, GOLEM, OGRE, PUPPETEER, TURTLE } from '../night';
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
  const pct = b.kind === 'bell'
    ? BELL.weakPct
    : b.kind === 'turtle'
    ? TURTLE.weakPct
    : b.kind === 'ogre'
    ? OGRE.weakPct
    : b.kind === 'golem'
    ? GOLEM.weakPct
    : 100;
  return Math.trunc((value * pct) / 100);
}

/** Whether the puppeteer holds the heroes on his leash. */
export function leashed(b: Boss | null): boolean {
  return !!b && b.night?.move === 'leash' && b.phase === 'act';
}

/** A hit landed on boss `b`: hits on PUPPETEER.cuts different ticks break his leash (one area blow counts once). */
export function nightStruck(b: Boss, events: SimEvent[]): void {
  const n = b.night;
  if (!n || !leashed(b) || n.cutAt === b.t) return;
  n.cutAt = b.t;
  if (++n.cuts < PUPPETEER.cuts) return;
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
