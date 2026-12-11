import { spellCooldown, type Player, type SpellId } from '@hk/engine';
import { MAX_SPELLS } from '@hk/engine/content';
import { TICK_RATE } from '@hk/engine/math/fixed';

// The build strip's recharge sweeps (RunHud), apart from buildSlots.ts: a spell's cooldown comes from
// the engine's spell system, which only the run's chunk carries (the lobby's card texts read buildSlots).

/** A spell badge's recharge: the share of the wait still to go (1 just cast, 0 ready) and the whole seconds left, or 0 for no count. */
export interface Charge {
  share: number;
  secs: number;
}

/** Spells that count their seconds down: the shield and the healing ring, whose wait the player plans around. */
const COUNTED: readonly SpellId[] = ['bell', 'incense'];

/**
 * The recharge of each spell slot, in slot order; null for an empty slot, the halo (it never
 * waits) and spells quicker than a second, whose sweep would only flicker. A bell that is up
 * is ready: its recharge starts when a blow breaks it. Fills `out` in place, reusing its charges.
 */
export function spellCharges(p: Player, out: (Charge | null)[] = []): (Charge | null)[] {
  out.length = MAX_SPELLS;
  for (let i = 0; i < MAX_SPELLS; i++) {
    const sp = p.spells[i];
    const total = sp ? spellCooldown(p, sp) : 0;
    if (!sp || sp.id === 'halo' || total < TICK_RATE) {
      out[i] = null;
      continue;
    }
    const left = sp.id === 'bell' && p.bell ? 0 : Math.max(0, sp.cd);
    const c = (out[i] ??= { share: 0, secs: 0 });
    c.share = Math.min(1, left / total);
    c.secs = COUNTED.includes(sp.id) ? Math.ceil(left / TICK_RATE) : 0;
  }
  return out;
}
