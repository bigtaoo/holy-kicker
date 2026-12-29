// Where the lobby's pieces stand on a portrait frame and on a landscape one (a desktop's wide
// frame, hudLayout.ts isWideFrame). Portrait stacks the Play tab down the middle: the chapter card
// at the top, the monk, his relics and PLAY over the tab bar, the round side buttons on the two
// edges. Landscape spreads it out: the card on the left, the monk on stage in the middle, the side
// buttons in two columns on the right, and the tabs a centred row along the bottom.
// Pure, so it is tested without Pixi.

import { ARCH, FLAT, type PathForm } from './stagePath';

export const TOP_H = 150;
export const TAB_H = 190;
/** PLAY's size. */
export const PLAY_W = 820;
export const PLAY_H = 210;
/** The relic row's height under the monk's feet (playCard.ts relicRow). */
const RELIC_ROW_H = 250;
/** The rail labels' width (lobbyRail.ts): they run past the badge, wide enough for a short line
 * like "Just set out" at UI size, never off the screen. */
export const RAIL_TEXT_W = 290;
/** The rail buttons' distance from a portrait screen's sides (half a label and a margin), and their radius and step (lobbyRail.ts). */
const RAIL_X = RAIL_TEXT_W / 2 + 12;
export const RAIL_R = 72;
/** A rail button's tap circle: a little past its badge, clear of a portrait event card beside it. */
export const RAIL_HIT = RAIL_R + 8;
/** From a rail button's centre to the next one's. */
const RAIL_STEP = 300;
/** The monk's height when the chapter card leaves room for him: portrait, and on a landscape stage. */
const FIGURE_H = 440;
const FIGURE_H_WIDE = 720;
/** A landscape tab's width; portrait tabs share the frame's width. */
const TAB_W_WIDE = 270;
/** In landscape: the chapter card's centre left of the middle, the two rail columns right of it; on a frame too
 * narrow for that (a 4:3 tablet's) the card keeps CARD_EDGE clear of the left edge and the rails RAIL_X of the right. */
const CARD_DX = 1000;
const RAIL_DX = [760, 1100];
/** The chapter card's half width (chapterCard.ts) and margin. */
const CARD_EDGE = 450 + 30;
/** The track switch's height over the chapter card. */
const SWITCH_H = 110;
/** The event card's height (eventCard.ts) and its width: in portrait clear of the rail buttons either side. */
export const EVENT_H = 130;
const EVENT_W = 600;
const EVENT_W_WIDE = 760;
/** The gap from the chapter card to the event card under it. */
const EVENT_GAP = 24;
/** In landscape the event card's foot is level with PLAY's top half: this much clear of PLAY's left edge. */
export const EVENT_PLAY_GAP = 70;
/** The room a tall card keeps over PLAY, whose corner reaches under it on a narrow screen. */
const PLAY_GAP = 30;

interface Spot {
  x: number;
  y: number;
}

export interface PlaySpots {
  /** The track switch's centre, when there is one. */
  trackSwitch: Spot;
  /** The chapter card's top centre. */
  card: Spot;
  /** The monk's feet (the relic row hangs from them), and PLAY's centre. */
  feet: Spot;
  play: Spot;
  figureH: number;
  /** The technique's badge beside him (techniqueRow.ts): its centre's height from his feet. */
  badgeDy: number;
  /** The relic row's head may run this wide: in portrait, clear of the rails' labels either side. */
  relicW: number;
  /** Where the rail buttons go: the left list (Patrol, Tasks) and the right one (the challenge, the gift), top down. */
  rails: [Spot[], Spot[]];
  /** The event card's centre and width, under the chapter card (eventCard.ts). */
  event: Spot & { w: number };
}

export const isWide = (w: number, h: number) => w > h;
/** The technique badge beside the monk's knees: its centre from his feet, and half its height. */
const BADGE_DY = -150;
export const BADGE_HALF = 70;
/** How wide the event card may run on a frame, whatever the chapter card's height. */
export const eventWidth = (w: number, h: number) => playSpots(w, h, 0, false, true).event.w;

/** PLAY's centre on a frame `h` tall, over the tab bar; the monk's feet over the relic row above it (on Gear too). */
export const playY = (h: number) => h - TAB_H - 50 - PLAY_H / 2;
export const figureFeet = (h: number) => playY(h) - PLAY_H / 2 - 20 - RELIC_ROW_H - 5;

/**
 * The Play tab on a `w` x `h` frame, for a chapter card `cardH` tall with the hard-mode switch over it or not,
 * and an event card under it (`event`) or not.
 */
export function playSpots(w: number, h: number, cardH: number, switched: boolean, event = false, tall = false): PlaySpots {
  const eventH = event ? EVENT_GAP + EVENT_H : 0;
  const feetY = figureFeet(h);
  const play = { x: w / 2, y: playY(h) };
  if (!isWide(w, h)) {
    const cardTop = TOP_H + 30 + (switched ? SWITCH_H : 0);
    const cardBottom = cardTop + cardH;
    const railY = cardBottom + 50 + RAIL_R;
    const column = (x: number) => [0, 1].map((i) => ({ x, y: railY + i * RAIL_STEP }));
    return {
      trackSwitch: { x: w / 2, y: TOP_H + 75 },
      card: { x: w / 2, y: cardTop },
      feet: { x: w / 2, y: feetY },
      play,
      figureH: Math.max(160, Math.min(FIGURE_H, feetY - cardBottom - eventH - 60)),
      badgeDy: tall ? badgeClear(feetY, railY + RAIL_STEP) : BADGE_DY,
      relicW: w - 2 * (RAIL_X + RAIL_TEXT_W / 2) - 30,
      rails: [column(RAIL_X), column(w - RAIL_X)],
      event: { x: w / 2, y: cardBottom + EVENT_GAP + EVENT_H / 2, w: EVENT_W },
    };
  }
  // the card and its switch centred down the room between the bars, the rails likewise
  const room = h - TOP_H - TAB_H;
  const stack = cardH + (switched ? SWITCH_H : 0) + eventH;
  const topMin = TOP_H + 30 + (switched ? SWITCH_H : 0);
  const middle = TOP_H + Math.max(30, (room - stack) / 2) + (switched ? SWITCH_H : 0);
  const cardTop = tall ? Math.max(topMin, Math.min(middle, play.y - PLAY_H / 2 - PLAY_GAP - cardH)) : middle;
  const railTop = TOP_H + (room - RAIL_STEP) / 2 - 40;
  const column = (x: number) => [0, 1].map((i) => ({ x, y: railTop + i * RAIL_STEP }));
  const cardX = Math.max(CARD_EDGE, w / 2 - CARD_DX);
  const railX = Math.min(w / 2 + RAIL_DX[1], w - RAIL_X);
  return {
    trackSwitch: { x: cardX, y: cardTop - SWITCH_H + 45 },
    card: { x: cardX, y: cardTop },
    feet: { x: w / 2, y: feetY },
    play,
    figureH: Math.max(160, Math.min(FIGURE_H_WIDE, feetY - TOP_H - 60)),
    badgeDy: BADGE_DY,
    relicW: 2 * (railX - (RAIL_DX[1] - RAIL_DX[0]) - RAIL_TEXT_W / 2 - w / 2) - 30,
    rails: [column(railX - (RAIL_DX[1] - RAIL_DX[0])), column(railX)],
    event: wideEvent(cardX, cardTop + cardH + EVENT_GAP + EVENT_H / 2, play.x - PLAY_W / 2 - EVENT_PLAY_GAP),
  };
}

/** The badge's height from the feet at `feetY`, moved the short way off the label of the rail button at `railY`,
 *  which the tall stage path pushes down beside it. */
function badgeClear(feetY: number, railY: number): number {
  const [top, bottom] = [railY + RAIL_R + 6, railY + RAIL_R + 74];
  const y = feetY + BADGE_DY;
  if (y - BADGE_HALF >= bottom || y + BADGE_HALF <= top) return BADGE_DY;
  const [up, down] = [top - BADGE_HALF, bottom + BADGE_HALF];
  return (y - up < down - y ? up : down) - feetY;
}

/** The least height the stage path's arch must leave a portrait monk. */
const ARCH_FIGURE = 300;

/** The stage path's shape on a `w` x `h` frame: the arch, or its flat form where the arch would squeeze the monk. */
export function pathForm(w: number, h: number, switched: boolean, event: boolean): PathForm {
  return isWide(w, h) || playSpots(w, h, ARCH.h, switched, event).figureH >= ARCH_FIGURE ? ARCH : FLAT;
}

/** The landscape event card: its left edge under the chapter card's, its right edge no further than `maxRight`. */
function wideEvent(cardX: number, y: number, maxRight: number): Spot & { w: number } {
  const left = cardX - EVENT_W_WIDE / 2;
  const w = Math.min(EVENT_W_WIDE, maxRight - left);
  return { x: left + w / 2, y, w };
}

/** The tab cells along the bottom: the first one's centre and the step between them. */
export function tabCells(w: number, h: number, count: number): { x0: number; tw: number } {
  const tw = isWide(w, h) ? TAB_W_WIDE : w / count;
  return { x0: (w - tw * count) / 2 + tw / 2, tw };
}
