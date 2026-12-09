import { clamp01, inOutSine, lerp, outBack, outCubic } from '../motion/ease';
import type { BuildSlot } from './buildSlots';

// The run HUD's motion timelines (docs/design.md "UI motion"): the wave banner's slam, the boss's
// name plate, the sparks at the experience bar's end, how a build slot changed, and the path of a
// picked card's icon to its slot. Pure, so they are tested without Pixi; the views read them by age.

/** The banner slams from SLAM_FROM times its size to 1 over SLAM seconds, the ink stroke drawn under it over INK. */
export const SLAM_FROM = 1.3;
export const SLAM = 0.2;
export const INK = 0.24;

export interface BannerPose {
  scale: number;
  alpha: number;
  /** How much of the ink stroke behind the first line is drawn, 0..1. */
  ink: number;
}

/** The banner `age` seconds after it came up. */
export function bannerPose(age: number): BannerPose {
  const k = clamp01(age / SLAM);
  // a hard landing: it comes in fast and big, and settles with a small give
  const scale = k < 1 ? lerp(SLAM_FROM, 1, outBack(k, 1.2)) : 1;
  return { scale, alpha: clamp01(age / (SLAM * 0.5)), ink: outCubic(clamp01((age - SLAM * 0.4) / INK)) };
}

/** The boss's name plate slides in from the side, stays, and slides back out within PLATE_TIME seconds. */
export const PLATE_TIME = 1.2;
const PLATE_IN = 0.22;
const PLATE_OUT = 0.2;

/** How far the plate is out of its place, 0 in place and 1 fully off the edge; null once it is gone. */
export function plateOffset(age: number): number | null {
  if (age < 0 || age >= PLATE_TIME) return age < 0 ? 1 : null;
  if (age < PLATE_IN) return 1 - outCubic(age / PLATE_IN);
  const out = age - (PLATE_TIME - PLATE_OUT);
  return out > 0 ? outCubic(out / PLATE_OUT) * outCubic(out / PLATE_OUT) : 0;
}

/** A spark at the experience bar's end lives SPARK_LIFE seconds. */
export const SPARK_LIFE = 0.4;

/** Spark `n` (any integer; it picks the direction) `age` seconds after it left the bar's end. */
export function sparkPose(age: number, n: number): { x: number; y: number; alpha: number; scale: number } | null {
  if (age < 0 || age >= SPARK_LIFE) return null;
  const k = age / SPARK_LIFE;
  // a low fountain along the bar, five directions in turn: the bar sits under the screen's top edge,
  // so the sparks spread sideways, rise a little and fall back over it
  const a = -Math.PI / 2 + ((n % 5) - 2) * 0.42;
  const reach = 52 + (n % 3) * 14;
  const d = reach * outCubic(k);
  return { x: Math.cos(a) * d * 1.4, y: Math.sin(a) * d * 0.45 + 40 * k * k, alpha: 1 - k * k, scale: 1 - 0.5 * k };
}

export type SlotChange = 'none' | 'new' | 'level' | 'evolve' | 'redraw';

/** What happened to a build slot between two looks of it, to pick its animation. */
export function slotChange(prev: BuildSlot, next: BuildSlot): SlotChange {
  if (prev.icon === next.icon && prev.level === next.level && prev.state === next.state && prev.needs === next.needs &&
    prev.ins === next.ins) return 'none';
  if (prev.icon !== next.icon) return prev.state === 'empty' && next.state !== 'empty' ? 'new' : 'redraw';
  if (next.state === 'evolved' && prev.state !== 'evolved') return 'evolve';
  if (next.level > prev.level) return 'level';
  return 'redraw';
}

/** A picked card's icon flies to its slot over FLIGHT seconds, after the card's grow (FLIGHT_DELAY). */
export const FLIGHT = 0.36;
export const FLIGHT_DELAY = 0.12;

interface Point {
  x: number;
  y: number;
}

/** Where the flying icon is at progress `p` (0..1) from `from` to `to`: an arc bowing sideways, and its scale from 1 to `endScale`. */
export function flightPoint(p: number, from: Point, to: Point, endScale: number): { x: number; y: number; scale: number } {
  const k = outCubic(clamp01(p));
  // the control point bows the path out to the side the slot is on, so it never runs straight over the middle
  const cx = lerp(from.x, to.x, 0.5) + (to.x >= from.x ? 1 : -1) * Math.min(240, Math.abs(to.y - from.y) * 0.25);
  const cy = lerp(from.y, to.y, 0.35);
  const u = 1 - k;
  return {
    x: u * u * from.x + 2 * u * k * cx + k * k * to.x,
    y: u * u * from.y + 2 * u * k * cy + k * k * to.y,
    scale: lerp(1, endScale, k),
  };
}

/** The goal countdown pulses from this many seconds left. */
export const COUNTDOWN_PULSE = 5;

/** Whether a countdown at `secs` left pulses each second. */
export function countdownPulses(secs: number | null): boolean {
  return secs !== null && secs > 0 && secs <= COUNTDOWN_PULSE;
}

/** How many of the deal `starts` (seconds) fall in [prev, age): one `deal` cue each. */
export function dealsBetween(prev: number, age: number, starts: readonly number[]): number {
  let n = 0;
  for (const s of starts) if (prev <= s && s < age) n++;
  return n;
}

/** The evolution card's sheen sweeps across every SHEEN_EVERY seconds, taking SHEEN_SWEEP of them. */
export const SHEEN_EVERY = 2.2;
export const SHEEN_SWEEP = 0.6;

/**
 * The sheen on a w x h card `t` seconds into its shine (t from 0, looping): a slanted band of
 * light clipped to the card's inner box, `inset` in, as flat [x, y, ...] points; null between sweeps.
 */
export function sheenPoly(t: number, w: number, h: number, inset: number): number[] | null {
  const k = (t % SHEEN_EVERY) / SHEEN_SWEEP;
  if (t < 0 || k >= 1) return null;
  const band = 90;
  const slant = h * 0.5;
  // the band's left edge runs from off the card's left to off its right
  const x0 = lerp(-w / 2 - band - slant, w / 2 + slant, inOutSine(k));
  const quad = [x0 + slant, -h / 2, x0 + slant + band, -h / 2, x0 + band, h / 2, x0, h / 2];
  const pts = clipBox(quad, -w / 2 + inset, -h / 2 + inset, w / 2 - inset, h / 2 - inset);
  return pts.length >= 6 ? pts : null;
}

/** Clips a convex polygon to a box (Sutherland–Hodgman, one box edge at a time). */
export function clipBox(poly: readonly number[], x0: number, y0: number, x1: number, y1: number): number[] {
  type Edge = [(x: number, y: number) => boolean, (ax: number, ay: number, bx: number, by: number) => [number, number]];
  const atX =
    (x: number) => (ax: number, ay: number, bx: number, by: number): [number, number] => [x, ay + ((by - ay) * (x - ax)) / (bx - ax)];
  const atY =
    (y: number) => (ax: number, ay: number, bx: number, by: number): [number, number] => [ax + ((bx - ax) * (y - ay)) / (by - ay), y];
  const edges: Edge[] = [
    [(x) => x >= x0, atX(x0)],
    [(x) => x <= x1, atX(x1)],
    [(_, y) => y >= y0, atY(y0)],
    [(_, y) => y <= y1, atY(y1)],
  ];
  let pts = [...poly];
  for (const [inside, cross] of edges) {
    const out: number[] = [];
    const n = pts.length / 2;
    for (let i = 0; i < n; i++) {
      const ax = pts[2 * i], ay = pts[2 * i + 1];
      const j = (i + 1) % n;
      const bx = pts[2 * j], by = pts[2 * j + 1];
      const ain = inside(ax, ay);
      const bin = inside(bx, by);
      if (ain) out.push(ax, ay);
      if (ain !== bin) out.push(...cross(ax, ay, bx, by));
    }
    pts = out;
    if (pts.length === 0) break;
  }
  return pts;
}
