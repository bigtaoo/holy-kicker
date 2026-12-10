import type { BuildReview } from '../hud/buildReview';

// The share card (docs/live-ops.md "Share card"): one run as a 1080 x 1350 picture (4:5, a feed's
// portrait) the player may send from the results, never for a reward. What it shows comes from the
// run alone; where its parts sit is worked out here, without Pixi (shareCardView.ts draws it). A
// weekly challenge's card carries the friend invite (?w=) as its link; other web cards link back
// with ?from=card, so a new player arriving by one is counted (the `session` event's `via`).

export const CARD_W = 1080;
export const CARD_H = 1350;

export type CardKind = 'chapter' | 'daily' | 'weekly' | 'arena';
/** How the player sends the card: the system's share sheet, a download, or the link copied. */
export type ShareWay = 'system' | 'download' | 'link';

export interface CardSpell {
  /** The relic's or spell's id (its icon). */
  id: string;
  evolved: boolean;
  /** Its whole percent of the run's damage. */
  share: number;
}

export interface ShareCard {
  kind: CardKind;
  chapter: number;
  hard: boolean;
  won: boolean;
  /** The wave reached, as the HUD and the boards name it. */
  wave: number;
  /** The run's simulated time in tenths of a second. */
  tenths: number;
  kills: number;
  monk: string;
  /** A won chapter run's stars, else 0. */
  stars: number;
  /** The three sources of the most damage among the relic and the spells. */
  spells: CardSpell[];
  /** The day it was played, yyyymmdd on the player's clock. */
  day: number;
  /** The site printed in the corner ('h.gamestao.com'), null where the card names none. */
  site: string | null;
}

/** The relic and spells that dealt the most damage, `n` at most, none that dealt nothing. */
export function topSpells(review: BuildReview | null, n = 3): CardSpell[] {
  if (!review) return [];
  return review.rows
    .filter((r) => (r.kind === 'relic' || r.kind === 'spell') && r.id !== null && r.dealt > 0)
    .slice(0, n)
    .map((r) => ({ id: String(r.id), evolved: r.evolved, share: r.share }));
}

/** `at`'s day on the player's clock as yyyymmdd. */
export function cardDay(at: Date): number {
  return at.getFullYear() * 10000 + (at.getMonth() + 1) * 100 + at.getDate();
}

/** 20261207 → 2026-12-07. */
export function dayLabel(day: number): string {
  const s = String(day);
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

/** The site a link names, for the card's corner: its host and path, no scheme, query or end slash. */
export function siteOf(link: string | null): string | null {
  const m = link ? /^[a-z]+:\/\/([^?#]+)/i.exec(link) : null;
  return m ? m[1].replace(/\/(index\.html)?$/, '') : null;
}

/** The picture's file name. */
export function cardFile(game: string, day: number): string {
  return `${game}-${day}.png`;
}

/**
 * The ways offered, the leading one first: on a touch device the share sheet leads (it carries the
 * picture to an app), on a desktop the download (the sheet there sends to few places); the link
 * comes last wherever the host has one to copy.
 */
export function shareWays(can: Record<ShareWay, boolean>, touch: boolean): ShareWay[] {
  const ways: ShareWay[] = touch ? ['system', 'download'] : ['download', 'system'];
  // one picture way is enough: a phone that can share does not also download, nor a desktop that downloads share
  const picture = ways.find((w) => can[w]);
  return [...(picture ? [picture] : []), ...(can.link ? ['link' as const] : [])];
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CardLayout {
  /** The lacquer panel inside the card's night edge. */
  frame: Box;
  /** The game's name, centred on x. */
  title: { x: number; y: number; size: number };
  /** The chapter (or challenge, or arena) line under it. */
  place: { x: number; y: number; size: number };
  /** The monk's portrait: its centre and diameter. */
  portrait: { x: number; y: number; d: number };
  /** The verdict over the big wave number, the number, its caption and the stars (none: null), centred on x. */
  verdict: { x: number; y: number; size: number };
  wave: { x: number; y: number; size: number };
  caption: { x: number; y: number; size: number };
  stars: { x: number; y: number; size: number } | null;
  /** The time and kills tiles. */
  tiles: Box[];
  /** The damage row's heading and each source's icon centre and size; empty without one. */
  spellsHead: { x: number; y: number; size: number } | null;
  spells: { x: number; y: number; size: number; labelY: number }[];
  /** The date and the site at the foot: the site on the right when there is one, the date centred otherwise. */
  date: { x: number; y: number; size: number; anchor: 0 | 0.5 };
  site: { x: number; y: number; size: number } | null;
}

const EDGE = 40;
const PAD = 70;

/** Where each part of `card` sits on the 1080 x 1350 picture (origin top left). */
export function shareCardLayout(card: ShareCard): CardLayout {
  const frame = { x: EDGE, y: EDGE, w: CARD_W - 2 * EDGE, h: CARD_H - 2 * EDGE };
  const mid = CARD_W / 2;
  const inner = frame.x + PAD;
  const right = CARD_W - inner;
  // the portrait on the left half, the wave on the right
  const heroY = 520;
  const portrait = { x: inner + 190, y: heroY, d: 380 };
  const col = (portrait.x + portrait.d / 2 + right) / 2;
  const stars = card.stars > 0 ? { x: col, y: heroY + 180, size: 80 } : null;
  const tileW = (right - inner - 40) / 2;
  const tiles = [0, 1].map((i) => ({ x: inner + i * (tileW + 40), y: 770, w: tileW, h: 150 }));
  const n = card.spells.length;
  const icon = 120;
  const gap = 90;
  const rowW = n * icon + (n - 1) * gap;
  const spells = Array.from({ length: n },
    (_, i) => ({ x: mid - rowW / 2 + icon / 2 + i * (icon + gap), y: 1075, size: icon, labelY: 1170 }));
  const footY = frame.y + frame.h - 60;
  return {
    frame,
    title: { x: mid, y: 150, size: 96 },
    place: { x: mid, y: 245, size: 52 },
    portrait,
    verdict: { x: col, y: heroY - 180, size: 60 },
    wave: { x: col, y: heroY - 20, size: 200 },
    caption: { x: col, y: heroY + 100, size: 48 },
    stars,
    tiles,
    spellsHead: n > 0 ? { x: mid, y: 975, size: 48 } : null,
    spells,
    date: card.site ? { x: inner, y: footY, size: 44, anchor: 0 } : { x: mid, y: footY, size: 44, anchor: 0.5 },
    site: card.site ? { x: right, y: footY, size: 44 } : null,
  };
}
