import { clamp01, inOutSine, lerp, outBack, outCubic, stagger } from '../motion/ease';
import { PANEL_ENTERED, PANEL_FROM, PANEL_OUT, SHADE_IN, panelEnter } from '../motion/tokens';

// The lobby's motion as numbers (lobbyMotion.ts puts them on the nodes): how a tab's content
// slides in, how the tab highlight springs across, how a panel opens and closes, how a list
// deals its rows, how dots breathe and badges hop. Pure, so the timing is tested without Pixi.

/** Switching tabs: the content's slide, the highlight's spring and the icon's hop, seconds. */
export const TAB_SLIDE = 0.16;
export const TAB_DX = 60;
export const GLOW = 0.24;
/** The tab left: its content slides out the other way and fades, its background fades under the new one. */
export const TAB_OUT = 0.1;
export const SCENE_FADE = 0.26;
export const HOP = 0.3;
const HOP_H = 28;

/** A panel: its backdrop fades in, its box comes in from a little smaller and fades out on closing (motion/tokens.ts). */
export const PANEL_FADE = SHADE_IN;
export const PANEL_POP = PANEL_ENTERED;
export { PANEL_FROM };
export const PANEL_CLOSE = PANEL_OUT;

/** A list's rows, dealt 40 ms apart as its panel opens. */
export const ROW = 0.18;
const ROW_DY = 24;

/** A badge whose count changed hops. */
export const BADGE_HOP = 0.3;

/** A toast slides up into place and down out of it. */
export const TOAST_IN = 0.18;
export const TOAST_OUT = 0.15;
export const TOAST_DY = 40;

/** A spend floats its amount down from the counter. */
export const SPEND = 0.8;
const SPEND_DY = 50;
/** A counter rolls to its new amount; a gain bumps its coin. */
export const ROLL = 0.5;
export const GAIN_BUMP = 0.3;

/** Where a tab's content stands at `p` through its slide in from side `dir` (-1 left, 1 right). */
export function tabSlide(p: number, dir: number): { dx: number; alpha: number } {
  return { dx: dir * TAB_DX * (1 - outCubic(p)), alpha: outCubic(p) };
}

/** Where the tab left stands at `p` through its slide out (the new tab comes from side `dir`). */
export function tabOut(p: number, dir: number): { dx: number; alpha: number } {
  // gone fast, so the two tabs never stand over each other at half strength
  const q = clamp01(p);
  return { dx: -dir * TAB_DX * 0.5 * q * q, alpha: (1 - q) * (1 - q) };
}

/** The highlight's x at `p` of its spring from the old tab's `from` to the new tab's `to`. */
export function glowX(from: number, to: number, p: number): number {
  return lerp(from, to, outBack(p, 1.2));
}

/** The new tab's icon lifted by this much (negative is up) at `p` through its hop. */
export function hopY(p: number): number {
  return -HOP_H * Math.sin(Math.PI * clamp01(p));
}

/** A panel opening, `age` seconds in: its backdrop's alpha and its box's scale and alpha. */
export function panelOpen(age: number): { back: number; scale: number; alpha: number } {
  const o = panelEnter(age);
  return { back: o.shade, scale: o.scale, alpha: o.alpha };
}

/** Row `i` of a list whose panel opened `age` seconds ago: its alpha and how far below its place it is. */
export function rowIn(i: number, age: number): { alpha: number; dy: number } {
  const p = clamp01((age - stagger(i)) / ROW);
  return { alpha: outCubic(p), dy: ROW_DY * (1 - outCubic(p)) };
}

/** When a list's last row (of `n`) is in place, seconds after its panel opened. */
export function rowsEnd(n: number): number {
  return stagger(Math.max(0, n - 1)) + ROW;
}

/** A soft endless pulse, from the shared clock `t` seconds so a rebuilt node keeps its phase. */
export function breatheAt(t: number, period: number, amp: number): number {
  const k = (((t % period) + period) % period) / period;
  return 1 + amp * inOutSine(k < 0.5 ? 2 * k : 2 - 2 * k);
}

/** A badge's scale at `p` through its hop. */
export function badgeHop(p: number): number {
  return 1 + 0.35 * Math.sin(Math.PI * clamp01(p)) * (1 - 0.4 * clamp01(p));
}

/** A spend's floating amount at `p` through its drift: how far down and how opaque. */
export function spendFloat(p: number): { dy: number; alpha: number } {
  const q = clamp01(p);
  return { dy: SPEND_DY * outCubic(q), alpha: q < 0.5 ? 1 : 1 - (q - 0.5) * 2 };
}

/** A toast `age` ms into its `life` ms: how far below its place it stands, how opaque, and whether it is over. */
export function toastLook(age: number, life: number): { dy: number; alpha: number; done: boolean } {
  const into = clamp01(age / (TOAST_IN * 1000));
  const out = clamp01((age - (life - TOAST_OUT * 1000)) / (TOAST_OUT * 1000));
  return { dy: TOAST_DY * (1 - outCubic(into) + out * out), alpha: outCubic(into) * (1 - out), done: age >= life };
}
