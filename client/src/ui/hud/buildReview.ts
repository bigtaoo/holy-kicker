import { SOURCES, spellSource, totalDealt, type MonkId, type PassiveId, type Player, type RelicId, type SpellId } from '@hk/engine';
import { synergyRows, type TagChip } from './synergyRows';

// The build page's numbers (docs/content.md "Build tally"), shown on the pause panel's Build tab
// and on the results: each source of the hero's damage with its level, whether it evolved, its
// share of the damage and the foes it felled, most damage first; the passives under them. The
// relic and every spell held always have a row, a spell that has dealt nothing yet included; the
// fat monk's belly, the Holy Kick, the rest and the map's own hazards and props (act 2) only once they have dealt or felled something.
// Pure: no Pixi, tested next to it.

type ReviewKind = 'relic' | 'spell' | 'monk' | 'kick' | 'other' | 'map';

export interface ReviewRow {
  kind: ReviewKind;
  /** The relic's, spell's or monk's id; null for the kick, the rest and the map. */
  id: RelicId | SpellId | MonkId | null;
  /** The item's level; 0 where there is none (the monk, the kick, the rest). */
  level: number;
  /** An evolved spell or the awakened relic. */
  evolved: boolean;
  dealt: number;
  /** The whole percent of all the damage; the shares add up to 100 when any was dealt. */
  share: number;
  kills: number;
}

export interface BuildReview {
  rows: ReviewRow[];
  passives: { id: PassiveId; level: number }[];
  /** Each tag held, most first, with its count out of its next tier (synergyRows.ts). */
  synergies: TagChip[];
  /** All the damage dealt and all the foes felled. */
  total: number;
  kills: number;
}

const SRC = (name: (typeof SOURCES)[number]) => SOURCES.indexOf(name);

/** The build page for player `p` as the run stands now. */
export function buildReview(p: Player): BuildReview {
  const row = (kind: ReviewKind, id: ReviewRow['id'], level: number, evolved: boolean, src: number): ReviewRow => ({ kind, id, level,
    evolved, dealt: p.dealt[src] ?? 0, share: 0, kills: p.kills[src] ?? 0 });
  const rows: ReviewRow[] = [row('relic', p.relicId, p.relic, p.awakened, SRC('relic'))];
  for (const sp of p.spells) rows.push(row('spell', sp.id, sp.level, sp.evolved, spellSource(sp.id)));
  const extras: [ReviewKind, ReviewRow['id'], number][] = [['monk', p.monk, SRC('monk')], ['kick', null, SRC('kick')], ['other', null,
    SRC('other')], ['map', null, SRC('map')]];
  for (const [kind, id, src] of extras) if ((p.dealt[src] ?? 0) > 0 || (p.kills[src] ?? 0) > 0) rows.push(row(kind, id, 0, false, src));
  const total = totalDealt(p);
  shares(rows, total);
  // most damage first, then most felled; the sort is stable, so the build's own order breaks ties
  rows.sort((a, b) => b.dealt - a.dealt || b.kills - a.kills);
  return {
    rows,
    passives: p.passives.map((ps) => ({ id: ps.id, level: ps.level })),
    synergies: synergyRows(p),
    total,
    kills: p.kills.reduce((n, k) => n + k, 0),
  };
}

/** Whole-percent shares of `total` that add up to 100: each rounded down, the points left to the largest remainders. */
function shares(rows: ReviewRow[], total: number): void {
  if (total <= 0) return;
  let left = 100;
  for (const r of rows) {
    r.share = Math.floor((r.dealt * 100) / total);
    left -= r.share;
  }
  // a source outside the rows (none today) would leave points over; they stay unspent
  const order = rows.filter((r) => (r.dealt * 100) % total > 0).sort((a, b) => ((b.dealt * 100) % total) - ((a.dealt * 100) % total));
  for (const r of order) {
    if (left <= 0) break;
    r.share++;
    left--;
  }
}
