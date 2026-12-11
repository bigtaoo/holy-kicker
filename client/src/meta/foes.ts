import type { BossKind, EliteKind, MobKind, SimState } from '@hk/engine';
import { MAPS, mapOf } from '@hk/engine/chapters';
import { CHAPTER_BOSSES, CHAPTER_ELITES, WAVES } from '@hk/engine/config';
import { LATE } from '@hk/engine/maps';
import { CHAPTER_MOBS, CHAPTER_PACKS } from '@hk/engine/mobs';
import { isNight } from '@hk/engine/night';
import { underground } from '@hk/engine/state';

// The Codex's enemies (docs/design.md "Monster codex"): every horde mob, elite and boss the player
// has met at least once, each on the map it first walks (its home). The save keeps their ids in
// this order; a run samples who is on the field (runWatch) and the new ones are recorded when it
// is settled. The late mobs (chapter 11 on, docs/enemies.md "Late mobs") live on the map of their
// first chapter; the night bosses (docs/enemies.md "Night bosses") on the map they come from, after its
// boss (the puppeteer's puppets are him, not foes of their own). Pure, so it is tested without Pixi.

export type FoeId = Exclude<MobKind, 'puppet'> | EliteKind | BossKind;

/** Each enemy's home map, in Codex order: map by map, the horde, then its elite, then its boss. */
export const FOE_HOME: Readonly<Record<FoeId, number>> = {
  chaser: 1,
  runner: 1,
  jar: 1,
  swarm: 1,
  rat: 1,
  hungry: 1,
  crow: 1,
  beast: 1,
  mask: 1,
  fuse: 1,
  charger: 1,
  abbot: 1,
  bell: 1,
  clam: 2,
  leech: 2,
  mosquito: 2,
  shooter: 2,
  emerger: 2,
  toadKing: 2,
  carp: 2,
  turtle: 2,
  wolf: 3,
  caster: 3,
  frostchild: 3,
  snowball: 3,
  icetomb: 3,
  serpent: 3,
  skeleton: 3,
  shard: 3,
  wolfLeader: 3,
  witch: 3,
  ogre: 3,
  effigy: 4,
  scrap: 4,
  umbrella: 4,
  wuchang: 4,
  peddler: 4,
  doorGod: 4,
  judge: 4,
  puppeteer: 4,
  monk: 5,
  drum: 5,
  eyepillar: 5,
  hook: 5,
  yaksha: 5,
  demon: 5,
  golem: 5,
};

export const FOE_IDS = Object.keys(FOE_HOME) as FoeId[];

export type FoeRank = 'mob' | 'elite' | 'boss';

export function foeRank(id: FoeId): FoeRank {
  return (CHAPTER_BOSSES as readonly string[]).includes(id) || isNight(id)
    ? 'boss'
    : (CHAPTER_ELITES as readonly string[]).includes(id)
    ? 'elite'
    : 'mob';
}

const isLate = (id: FoeId): id is 'mask' | 'serpent' | 'fuse' => id === 'mask' || id === 'serpent' || id === 'fuse';

/** Foes that came after the codex (engine 66 on: map 5's elite, and every night boss): no save from before it met them. */
const isNewer = (id: FoeId): boolean => isNight(id) || id === 'yaksha';

const isFoe = (v: unknown): v is FoeId => typeof v === 'string' && Object.prototype.hasOwnProperty.call(FOE_HOME, v);

/** Every list's enemies together, unknown ids dropped, in Codex order. */
export function mergeFoes(...lists: readonly (readonly unknown[] | undefined)[]): FoeId[] {
  const all = new Set(lists.flatMap((l) => (l ?? []).filter(isFoe)));
  return FOE_IDS.filter((id) => all.has(id));
}

/** Adds the enemies standing on the field of `s` to `seen` (an emerger still under the ground is not seen yet). */
export function noteFoes(s: Pick<SimState, 'mobs' | 'elites' | 'boss'>, seen: Set<FoeId>): void {
  for (const m of s.mobs) if (isFoe(m.kind) && !underground(m)) seen.add(m.kind);
  for (const e of s.elites) if (isFoe(e.kind)) seen.add(e.kind);
  if (s.boss && isFoe(s.boss.kind)) seen.add(s.boss.kind);
}

export interface FoeEntry {
  id: FoeId;
  seen: boolean;
  map: number;
  rank: FoeRank;
}

/** Every entry, with whether the player has met it. */
export function foeEntries(seen: readonly FoeId[]): FoeEntry[] {
  return FOE_IDS.map((id) => ({ id, seen: seen.includes(id), map: FOE_HOME[id], rank: foeRank(id) }));
}

/**
 * The enemies a save from before the codex (version 8 or older) has surely met: on a map it has
 * cleared a chapter of, every one at home there; on a map it only reached, the horde mobs and
 * packs that join by its best wave there, and the elite once the first elite wave was reached.
 */
export function metBefore(cleared: number, best: readonly number[]): FoeId[] {
  const reach = new Array<number>(MAPS).fill(0);
  const done = new Array<boolean>(MAPS).fill(false);
  best.forEach((b, i) => {
    const m = mapOf(i + 1) - 1;
    if (i < cleared) done[m] = true;
    reach[m] = Math.max(reach[m], b);
  });
  const out: string[] = [];
  for (let m = 0; m < MAPS; m++) {
    // a late mob (chapter 11 on) only once its first chapter is cleared; no old save met a night boss or map 5's elite
    if (done[m]) out.push(...FOE_IDS.filter((id) => FOE_HOME[id] === m + 1 && !isNewer(id) && (!isLate(id) || LATE[id].from <= cleared)));
    else if (reach[m] > 0) {
      for (const k of CHAPTER_MOBS[m]) if (k.from <= reach[m]) out.push(k.kind);
      if (CHAPTER_PACKS[m].from <= reach[m]) out.push(CHAPTER_PACKS[m].kind);
      const elite = CHAPTER_ELITES[m];
      if (reach[m] >= WAVES.eliteEvery && !isNewer(elite)) out.push(elite);
      out.push('chaser');
    }
  }
  return mergeFoes(out);
}
