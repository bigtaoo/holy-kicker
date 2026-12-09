import { EVOLVE_PAIR, MAX_LEVEL, MAX_PASSIVES, MAX_SPELLS, spellCooldown, TICK_RATE, type PassiveId, type Player, type RelicId,
  type SpellId } from '@hk/engine';

// The build strip on the HUD (docs/content.md "Portrait readability": 9 icons at most): the
// relic, then the spell slots, then the passive slots, empty ones included so the player sees
// what is still open. A maxed item that waits for its paired passive names it, so the player
// knows which card completes the evolution; an item taken under one of the run's inscriptions
// wears its seal. Spell badges also show their recharge. Pure, so it is tested without Pixi.

export type IconId = RelicId | SpellId | PassiveId;

/** `ready`: the evolution comes on the next level-up. `evolved` also means awakened. */
export type SlotState = 'empty' | 'normal' | 'ready' | 'evolved';

export interface BuildSlot {
  kind: 'relic' | 'spell' | 'passive';
  icon: IconId | null;
  level: number;
  state: SlotState;
  /** The passive this maxed item still needs to evolve. */
  needs: PassiveId | null;
  /** Taken under one of the run's inscriptions (docs/mastery.md Part 3), so it plays differently. */
  ins?: true;
}

function has(p: Player, id: PassiveId): boolean {
  return p.passives.some((s) => s.id === id);
}

function evolving(p: Player, id: RelicId | SpellId, level: number, done: boolean): Pick<BuildSlot, 'state' | 'needs'> {
  if (done) return { state: 'evolved', needs: null };
  if (level < MAX_LEVEL) return { state: 'normal', needs: null };
  const pair = EVOLVE_PAIR[id];
  return has(p, pair) ? { state: 'ready', needs: null } : { state: 'normal', needs: pair };
}

export function buildSlots(p: Player): BuildSlot[] {
  const empty = (kind: BuildSlot['kind']): BuildSlot => ({ kind, icon: null, level: 0, state: 'empty', needs: null });
  const slots: BuildSlot[] = [{ kind: 'relic', icon: p.relicId, level: p.relic, ...evolving(p, p.relicId, p.relic, p.awakened) }];
  for (let i = 0; i < MAX_SPELLS; i++) {
    const sp = p.spells[i];
    slots.push(
      sp ? { kind: 'spell', icon: sp.id, level: sp.level, ...evolving(p, sp.id, sp.level, sp.evolved), ...inscribed(sp) } : empty('spell'),
    );
  }
  for (let i = 0; i < MAX_PASSIVES; i++) {
    const ps = p.passives[i];
    slots.push(ps ? { kind: 'passive', icon: ps.id, level: ps.level, state: 'normal', needs: null, ...inscribed(ps) } : empty('passive'));
  }
  return slots;
}

function inscribed(s: { ins?: true }): Pick<BuildSlot, 'ins'> {
  return s.ins ? { ins: true } : {};
}

/**
 * Whether anything buildSlots reads changed since `seen` was last given this player, without
 * building the slots (it runs every frame); `seen` keeps the values, one per entry, in place.
 */
export function buildChanged(seen: unknown[], p: Player): boolean {
  let n = 0;
  let changed = put(seen, n++, p.relicId);
  changed = put(seen, n++, p.relic) || changed;
  changed = put(seen, n++, p.awakened) || changed;
  changed = put(seen, n++, p.spells.length) || changed;
  for (const sp of p.spells) {
    changed = put(seen, n++, sp.id) || changed;
    changed = put(seen, n++, sp.level) || changed;
    changed = put(seen, n++, sp.evolved) || changed;
  }
  changed = put(seen, n++, p.passives.length) || changed;
  for (const ps of p.passives) {
    changed = put(seen, n++, ps.id) || changed;
    changed = put(seen, n++, ps.level) || changed;
  }
  seen.length = n;
  return changed;
}

function put(seen: unknown[], i: number, v: unknown): boolean {
  if (seen[i] === v) return false;
  seen[i] = v;
  return true;
}

/** A key that changes whenever the strip would look different, so it is redrawn only then. */
export function buildKey(slots: readonly BuildSlot[]): string {
  return slots.map((s) => `${s.icon ?? '-'}${s.level}${s.state[0]}${s.needs ?? ''}${s.ins ? '*' : ''}`).join('|');
}

/** The items a card's item pairs with for an evolution: a spell's passive, or a passive's owned partners. */
export function pairsOf(p: Player, id: IconId): IconId[] {
  if (id in EVOLVE_PAIR) return [EVOLVE_PAIR[id as RelicId | SpellId]];
  const out: IconId[] = [];
  if (EVOLVE_PAIR[p.relicId] === id && !p.awakened) out.push(p.relicId);
  for (const sp of p.spells) if (EVOLVE_PAIR[sp.id] === id && !sp.evolved) out.push(sp.id);
  return out;
}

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
