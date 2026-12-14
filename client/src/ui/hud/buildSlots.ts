import type { PassiveId, Player, RelicId, SpellId } from '@hk/engine';
import { EVOLVE_PAIR, MAX_LEVEL, MAX_PASSIVES, MAX_SPELLS } from '@hk/engine/content';
import { cardMonk, MONK_CARD } from '@hk/engine/monkCards';

// The build strip on the HUD (docs/content.md "Portrait readability": 10 icons at most): the
// relic, then the spell slots, then the passive slots, empty ones included so the player sees
// what is still open, then the monk's own card (docs/monk-personality.md), which takes none of them:
// a tenth badge, faint with its icon until he has it. A maxed item that waits for its paired
// passive names it, so the player knows which card completes the evolution; an item taken under
// one of the run's inscriptions wears its seal. Spell badges also show their recharge. Pure, so it is tested without Pixi.

export type IconId = RelicId | SpellId | PassiveId;

/** `ready`: the evolution comes on the next level-up. `evolved` also means awakened. */
type SlotState = 'empty' | 'normal' | 'ready' | 'evolved';

export interface BuildSlot {
  kind: 'relic' | 'spell' | 'passive';
  icon: IconId | null;
  level: number;
  state: SlotState;
  /** The passive this maxed item still needs to evolve. */
  needs: PassiveId | null;
  /** Taken under one of the run's inscriptions (docs/mastery.md Part 3), so it plays differently. */
  ins?: true;
  /** The monk's own card this badge is kept for, held or not (monkCards.ts). */
  own?: PassiveId;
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
  const slotted = p.passives.filter((ps) => cardMonk(ps.id) === null);
  for (let i = 0; i < MAX_PASSIVES; i++) {
    const ps = slotted[i];
    slots.push(ps ? { kind: 'passive', icon: ps.id, level: ps.level, state: 'normal', needs: null, ...inscribed(ps) } : empty('passive'));
  }
  const own = MONK_CARD[p.monk];
  const held = p.passives.find((ps) => ps.id === own);
  slots.push({
    ...(held ? { kind: 'passive', icon: own, level: held.level, state: 'normal', needs: null, ...inscribed(held) } : empty('passive')),
    own,
  });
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
