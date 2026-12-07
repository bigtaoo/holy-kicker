// The entrance of the level-up and shrine cards (cardPanel.ts), as one choreography: the shade
// darkens first, the heading drops in and the hint after it, then the cards rise from below one
// after another, fading in and settling with a light overshoot. They come up grey and deaf to taps
// while a gold line runs round each rim; each card lights up with a small pop as its own rim
// closes, the first no sooner than CARD_LOCK seconds after the panel opened, so a thumb that was
// steering the hero when the panel opened cannot pick a card it never saw. Pure, so it is tested
// without Pixi.

import { clamp01, outBack, outCubic } from '../motion/ease';
import { PANEL_DROP, PANEL_IN, SHADE_IN } from '../motion/tokens';

/** Seconds the first card ignores taps after the panel opens. */
export const CARD_LOCK = 0.6;
/** How far below its place a card starts, and how long it travels, seconds. */
export const CARD_RISE_Y = 160;
const RISE = 0.34;
/** The first card leaves once the shade is mostly down; each next one this much later, up to DEAL_CAP. */
const DEAL_AT = 0.1;
const STAGGER = 0.07;
const DEAL_CAP = 0.21;
/** The share of the rise over which a card fades in. */
const FADE_SHARE = 0.45;
/** A light overshoot: the cards settle, they do not bounce. */
const OVERSHOOT = 0.9;
/** The tilt a card rises with, radians, alternating side. */
const TILT = 0.05;
/** Each card lights up this much after the one above it. */
const LIGHT_STAGGER = 0.06;
/** The pop when a card lights up, and its rim's fade after it, seconds. */
const POP = 0.18;
/** The hint follows the heading by this much. */
const HINT_AFTER = 0.06;

export interface CardPose {
  /** Offset below the card's place. */
  y: number;
  alpha: number;
  /** Tilt in radians, settling to 0 as the card lands. */
  rotation: number;
  /** Still locked: taps ignored. */
  locked: boolean;
  /** How lit the card is, 0 grey to 1 full colour. */
  light: number;
  /** How much of the gold rim is drawn, 0..1, and its opacity. */
  rim: number;
  rimAlpha: number;
  scale: number;
}

/** Seconds after the panel opened when card `index` starts to rise. */
export function dealStart(index: number): number {
  return DEAL_AT + Math.min(DEAL_CAP, Math.max(0, index) * STAGGER);
}

/** Seconds after the panel opened when card `index` lights up and takes taps. */
export function lightAt(index: number): number {
  return CARD_LOCK + Math.min(DEAL_CAP, Math.max(0, index) * LIGHT_STAGGER);
}

/** Seconds after the panel opened when every card of the deal is in place. */
export const DEAL_END = dealStart(99) + RISE;

/** Card `index` (from the top) `age` seconds after the panel opened, risen from `from` units below its place. */
export function cardPose(age: number, index: number, from = CARD_RISE_Y): CardPose {
  const start = dealStart(index);
  const k = clamp01((age - start) / RISE);
  const ease = outBack(k, OVERSHOOT);
  const lit = lightAt(index);
  const locked = age < lit;
  const after = age - lit;
  const pop = !locked && after < POP ? Math.sin((Math.PI * after) / POP) : 0;
  return {
    y: from * (1 - ease),
    alpha: outCubic(clamp01(k / FADE_SHARE)),
    rotation: (index % 2 === 0 ? -TILT : TILT) * (1 - outCubic(k)),
    locked,
    light: locked ? 0 : outCubic(clamp01(after / POP)),
    rim: clamp01((age - start) / (lit - start)),
    rimAlpha: locked ? 1 : Math.max(0, 1 - after / POP),
    scale: 1 + 0.035 * pop,
  };
}

/** The shade's opacity share `age` seconds after the panel opened. */
export function shadeIn(age: number): number {
  return outCubic(clamp01(age / SHADE_IN));
}

/** The heading's (or with `hint`, the hint's) drop above its place and opacity. */
export function headingPose(age: number, hint = false): { y: number; alpha: number } {
  const k = clamp01((age - (hint ? HINT_AFTER : 0)) / PANEL_IN);
  return { y: PANEL_DROP * (outCubic(k) - 1), alpha: outCubic(clamp01(k * 1.6)) };
}

/** The entrance of `count` cards is over: nothing changes any more. */
export function cardsSettled(age: number, count: number): boolean {
  return age >= Math.max(DEAL_END, lightAt(count - 1) + POP);
}

/**
 * The first `share` of the outline of a w x h box with corner radius r centred on the origin,
 * clockwise from the middle of its top edge, as flat [x, y, x, y, ...] points.
 */
export function rimPoints(w: number, h: number, r: number, share: number): number[] {
  const full = outline(w, h, r);
  const lengths = [0];
  for (let i = 2; i < full.length; i += 2) {
    lengths.push(lengths[lengths.length - 1] + Math.hypot(full[i] - full[i - 2], full[i + 1] - full[i - 1]));
  }
  const want = lengths[lengths.length - 1] * Math.max(0, Math.min(1, share));
  const out = [full[0], full[1]];
  for (let j = 1; j < lengths.length; j++) {
    if (lengths[j] <= want) {
      out.push(full[2 * j], full[2 * j + 1]);
      continue;
    }
    const f = (want - lengths[j - 1]) / (lengths[j] - lengths[j - 1]);
    if (f > 0) out.push(full[2 * j - 2] + (full[2 * j] - full[2 * j - 2]) * f, full[2 * j - 1] + (full[2 * j + 1] - full[2 * j - 1]) * f);
    break;
  }
  return out;
}

/** The whole closed outline, with each rounded corner as a few straight steps. */
function outline(w: number, h: number, r: number): number[] {
  const x = w / 2 - r;
  const y = h / 2 - r;
  const steps = 6;
  const pts = [0, -h / 2];
  // corner centres clockwise from the top right, each arc starting at its angle
  const corners: [number, number, number][] = [[x, -y, -Math.PI / 2], [x, y, 0], [-x, y, Math.PI / 2], [-x, -y, Math.PI]];
  for (const [cx, cy, a0] of corners) {
    for (let s = 0; s <= steps; s++) {
      const a = a0 + (Math.PI / 2) * (s / steps);
      pts.push(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
  }
  pts.push(0, -h / 2);
  return pts;
}
