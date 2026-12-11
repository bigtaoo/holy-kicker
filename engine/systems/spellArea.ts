import { SPELL_CAST, type SpellId } from '../content';
import type { SimEvent } from '../events';
import { dist2 } from '../math/fixed';
import type { Player, SimState } from '../state';
import { bossIndex, damage, eliteIndex, targetAt } from './combat';
import { bigShare } from './synergyHits';

// The area pieces the spells share (systems/spells.ts and guardians.ts): a blast's hits, a lasting
// field, the densest crowd in reach.

/** A point already taken by this cast. */
interface Spot {
  x: number;
  y: number;
}

/** Damages every target within r of (x, y). */
export function area(s: SimState, events: SimEvent[], by: Player, x: number, y: number, r: number, damagePct: number): void {
  const r2 = r * r;
  const n = bossIndex(s);
  for (let i = 0; i <= n; i++) {
    const t = targetAt(s, i);
    if (t && dist2(t.x - x, t.y - y) < r2) damage(s, events, i, by, null, bigShare(s, by, i, damagePct));
  }
}

interface FieldMods {
  pin?: boolean;
  heal?: number;
  /** The spell its burns are booked to (Field.spell). */
  spell?: SpellId;
}

export function placeField(
  s: SimState,
  events: SimEvent[],
  p: Player,
  x: number,
  y: number,
  radius: number,
  life: number,
  damagePct: number,
  mods: FieldMods = {},
): void {
  const pin = mods.pin ?? false;
  s.fields.push({ id: s.nextId++, owner: p.owner, x, y, radius, life, damage: damagePct, age: 0, next: 0, pin, heal: mods.heal ?? 0,
    ...(mods.spell ? { spell: mods.spell } : {}) });
  // the pinning print starts burning on its next field tick, after the palm's own blast
  if (pin) s.fields[s.fields.length - 1].next = SPELL_CAST.fieldTick;
  else events.push({ type: 'cast', kind: 'field', x, y, radius });
}

/**
 * The centre for a palm (a lantern, a wooden man): of a few mobs sampled within `reach`, the one with most mobs inside
 * the blast; the elite or boss when no mob is near. Null when nothing is in reach.
 */
export function crowd(s: SimState, p: Player, r: number, taken: readonly Spot[], reach = SPELL_CAST.palmReach): [number, number] | null {
  const reach2 = reach * reach;
  const r2 = r * r;
  let best: [number, number] | null = null;
  let bestN = 0;
  for (let k = 0; k < SPELL_CAST.palmPicks && s.mobs.length > 0; k++) {
    const m = s.mobs[s.spell.int(s.mobs.length)];
    if (dist2(m.x - p.x, m.y - p.y) >= reach2) continue;
    // another palm of this cast already falls here
    if (taken.some((q) => dist2(q.x - m.x, q.y - m.y) < r2)) continue;
    let n = 0;
    for (const o of s.mobs) if (dist2(o.x - m.x, o.y - m.y) < r2) n++;
    if (n > bestN) {
      bestN = n;
      best = [m.x, m.y];
    }
  }
  if (best) return best;
  for (let i = eliteIndex(s); i <= bossIndex(s); i++) {
    const t = targetAt(s, i);
    if (t && dist2(t.x - p.x, t.y - p.y) < reach2) return [t.x, t.y];
  }
  return null;
}
