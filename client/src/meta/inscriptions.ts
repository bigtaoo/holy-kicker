import type { InscriptionId } from '@hk/engine';
import { INSCRIPTION_IDS, MAX_INSCRIPTIONS } from '@hk/engine/inscriptions';
import { BALANCE } from './balance';
import { bestTier, GEAR_SLOTS, type GearSlot } from './gear';
import type { SaveData } from './save';

// Inscriptions on the meta side (docs/mastery.md Part 3): chapters 1 to 5 in normal mode open two
// each, one at the first clear and one at three stars, read from `cleared` and `stars` so nothing
// is stored for them. Each gear slot besides the relic holds one socket, open once its worn item
// is at least BALANCE.inscriptions.socketTier; the save keeps what each socket holds
// (`save.inscriptions`), and a run takes the open inscriptions in open sockets (loadout.ts). Pure.

/** The gear slots with a socket, in socket order (`save.inscriptions[i]` is SOCKET_SLOTS[i]'s). */
export type SocketSlot = Exclude<GearSlot, 'relic'>;
export const SOCKET_SLOTS: readonly SocketSlot[] = GEAR_SLOTS.filter((s): s is SocketSlot => s !== 'relic');

/** What each socket holds, one entry per SOCKET_SLOTS. */
export type Sockets = (InscriptionId | null)[];

/** Where an inscription opens: chapter `chapter` cleared, with `stars` stars when above 0. */
export interface InscriptionGoal {
  chapter: number;
  stars: number;
}

export interface InscriptionBalance {
  /** Per inscription, the normal chapter that opens it and the stars it asks (0: the first clear). */
  goals: Record<InscriptionId, InscriptionGoal>;
  /** The tier the worn item must reach for its slot's socket to open (1: Fine). */
  socketTier: number;
}

export function emptySockets(): Sockets {
  return SOCKET_SLOTS.map(() => null);
}

export function inscriptionGoal(id: InscriptionId): InscriptionGoal {
  return BALANCE.inscriptions.goals[id];
}

/** Whether the save has opened inscription `id`. */
export function inscriptionOpen(save: Pick<SaveData, 'cleared' | 'stars'>, id: InscriptionId): boolean {
  const { chapter, stars } = inscriptionGoal(id);
  return save.cleared >= chapter && (save.stars[chapter - 1] ?? 0) >= stars;
}

/** The inscriptions the save has opened, in chapter order. */
export function openInscriptions(save: SaveData): InscriptionId[] {
  return INSCRIPTION_IDS.filter((id) => inscriptionOpen(save, id));
}

/** The inscriptions chapter `chapter` opens that the save has not opened yet (the chapter card's teaser). */
export function heldInscriptions(save: SaveData, chapter: number): InscriptionId[] {
  return INSCRIPTION_IDS.filter((id) => inscriptionGoal(id).chapter === chapter && !inscriptionOpen(save, id));
}

/** Whether socket `i` (SOCKET_SLOTS[i]) is open: its worn item is at the socket tier or above. */
export function socketOpen(save: Pick<SaveData, 'gear'>, i: number): boolean {
  const slot = SOCKET_SLOTS[i];
  return slot !== undefined && bestTier(save.gear, slot) >= BALANCE.inscriptions.socketTier;
}

/** Whether any socket is open (the gear tab shows its row of sockets only then, or once one inscription is open). */
export function anySocketOpen(save: SaveData): boolean {
  return SOCKET_SLOTS.some((_, i) => socketOpen(save, i));
}

/**
 * The save with socket `i` holding `id` (null empties it). An inscription sits in one socket at
 * most, so setting it here takes it out of any other; a closed socket or an unopened inscription
 * leaves the save as it was.
 */
export function inscribe(save: SaveData, i: number, id: InscriptionId | null): SaveData {
  if (!socketOpen(save, i) || (id !== null && !inscriptionOpen(save, id))) return save;
  const sockets = save.inscriptions.map((v, j) => (j === i ? id : v === id ? null : v));
  return { ...save, inscriptions: sockets };
}

/** The inscriptions a run takes: those opened, in open sockets, in socket order (RunConfig.inscriptions). */
export function socketed(save: SaveData): InscriptionId[] {
  const out: InscriptionId[] = [];
  save.inscriptions.forEach((id, i) => {
    if (id !== null && socketOpen(save, i) && inscriptionOpen(save, id) && !out.includes(id)) out.push(id);
  });
  return out.slice(0, MAX_INSCRIPTIONS);
}

/** A stored socket list read back: one entry per socket, known inscriptions only, each at most once. */
export function parseSockets(raw: unknown): Sockets {
  const out = emptySockets();
  if (!Array.isArray(raw)) return out;
  for (let i = 0; i < out.length; i++) {
    const v: unknown = raw[i];
    if (typeof v === 'string' && (INSCRIPTION_IDS as readonly string[]).includes(v) && !out.includes(v as InscriptionId))
      out[i] = v as InscriptionId;
  }
  return out;
}
