import { AFFIX, hasAffix } from '../config';
import type { SimEvent } from '../events';
import { dist, dist2, TICK_RATE } from '../math/fixed';
import { teleport, type Elite, type Foe, type Player, type SimState } from '../state';
import { nearestPlayer } from './horde';

// Engine 67's affixes (acts.ts AFFIX), for the elites of a variety run only: frost slows a hero
// near it (movePlayers asks frostChill), mending heals it once left alone, and blink marks a
// circle beside a hero who keeps away and appears there after a warning.

/** Sets an armed elite's mending and blink clocks going (left missing without the affix, so old runs hash as they did). */
export function armMoves(foe: Foe): void {
  if (!('cd' in foe)) return;
  if (hasAffix(foe.affixes, 'mending')) foe.mendT = 0;
  if (hasAffix(foe.affixes, 'blink')) {
    foe.blinkT = 0;
    foe.blinkX = foe.blinkY = foe.blinkW = 0;
  }
}

/** The foe was hurt: a mending one starts waiting again. */
export function mended(foe: Foe): void {
  if ('cd' in foe && foe.mendT !== undefined) foe.mendT = 0;
}

/** The speed percent a frost elite near `p` leaves him (100 with none). */
export function frostChill(s: SimState, p: Player): number {
  const r2 = AFFIX.frostRadius * AFFIX.frostRadius;
  for (const e of s.elites) {
    if (hasAffix(e.affixes, 'frost') && dist2(e.x - p.x, e.y - p.y) <= r2) return AFFIX.frostPercent;
  }
  return 100;
}

function mend(e: Elite): void {
  const t = ++e.mendT!;
  if (t < AFFIX.mendAfter || (t - AFFIX.mendAfter) % TICK_RATE !== 0 || e.hp >= e.maxHp) return;
  e.hp = Math.min(e.maxHp, e.hp + Math.max(1, Math.trunc((e.maxHp * AFFIX.mendPerMille) / 1000)));
}

function blink(s: SimState, events: SimEvent[], e: Elite): void {
  if (e.blinkW! > 0) {
    if (--e.blinkW! > 0) return;
    teleport(e, e.blinkX!, e.blinkY!);
    events.push({ type: 'blink', id: e.id, x: e.x, y: e.y });
    return;
  }
  if (++e.blinkT! < AFFIX.blinkEvery || e.phase !== 'walk' || e.stun > 0) return;
  const p = nearestPlayer(s.players, e.x, e.y);
  const dx = e.x - p.x;
  const dy = e.y - p.y;
  if (dist2(dx, dy) <= AFFIX.blinkFar * AFFIX.blinkFar) return;
  // the circle on the hero's side toward it, so he sees it come and has time to step away
  const d = Math.max(1, dist(dx, dy));
  e.blinkT = 0;
  e.blinkX = p.x + Math.trunc((dx * AFFIX.blinkBeside) / d);
  e.blinkY = p.y + Math.trunc((dy * AFFIX.blinkBeside) / d);
  e.blinkW = AFFIX.blinkWarn;
  events.push({ type: 'blinkMark', id: e.id, x: e.blinkX, y: e.blinkY });
}

/** Mending and blink, after the other affixes (affixSystem). */
export function affixMoves(s: SimState, events: SimEvent[]): void {
  for (const e of s.elites) {
    if (e.mendT !== undefined) mend(e);
    if (e.blinkT !== undefined) blink(s, events, e);
  }
}
