import { clamp01, inOutSine, outBack, outCubic } from '../motion/ease';

// The Train board's road (trainRoad.ts draws it along trainStair.ts's stairway): cutting a
// polyline by length, the moment a node is trained, as a function of the seconds since (the node
// lights in a burst, a light runs along the road to the next node, which pops into its ring), and
// the spark that walks the lit road to the next node now and then while the tab is open. Pure
// maths, no Pixi.

export interface Pt {
  x: number;
  y: number;
}

/** The polyline's length up to each of its points. */
function reach(pts: readonly Pt[]): number[] {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y));
  return acc;
}

/** The first `u` (0..1) of a polyline by length, ending on the point that far along. */
export function partOf(pts: readonly Pt[], u: number): Pt[] {
  const acc = reach(pts);
  const at = clamp01(u) * acc[acc.length - 1]!;
  const out: Pt[] = [pts[0]!];
  for (let i = 1; i < pts.length; i++) {
    const d = acc[i]! - acc[i - 1]!;
    if (acc[i]! < at) {
      out.push(pts[i]!);
      continue;
    }
    const k = d > 0 ? (at - acc[i - 1]!) / d : 1;
    out.push({ x: pts[i - 1]!.x + (pts[i]!.x - pts[i - 1]!.x) * k, y: pts[i - 1]!.y + (pts[i]!.y - pts[i - 1]!.y) * k });
    break;
  }
  return out;
}

/** The point `u` (0..1) of the way along a polyline, by length. */
export function along(pts: readonly Pt[], u: number): Pt {
  return partOf(pts, u).at(-1)!;
}

/** The beats of a node being trained, in seconds from the tap. */
export const LIGHT = {
  /** The trained node's burst. */
  burst: 0.5,
  /** The light leaves the trained node, and reaches the next one. */
  leave: 0.12,
  arrive: 0.5,
  /** The next node's pop as the light reaches it. */
  pop: 0.3,
  end: 0.9,
};

export interface TrainLight {
  /** The trained node's burst progress (null once done), and its scale. */
  burst: number | null;
  scale: number;
  /** How far the light is along the road to the next node (null before it leaves and once it is there). */
  light: number | null;
  /** How much of that road is lit behind the light. */
  road: number;
  /** The next node's scale and its little burst's progress (null before and after). */
  nextScale: number;
  arrival: number | null;
}

/** The moment `age` seconds after a node was trained. */
export function trainLight(age: number): TrainLight {
  const b = age / LIGHT.burst;
  const go = (age - LIGHT.leave) / (LIGHT.arrive - LIGHT.leave);
  const p = (age - LIGHT.arrive) / LIGHT.pop;
  return {
    burst: b >= 0 && b < 1 ? b : null,
    scale: 0.7 + 0.3 * outBack(clamp01(age / 0.3), 2.4),
    light: go >= 0 && go < 1 ? inOutSine(go) : null,
    road: inOutSine(clamp01(go)),
    nextScale: p < 0 ? 0.82 : 0.82 + 0.18 * outBack(clamp01(p), 2.6),
    arrival: p >= 0 && p < 1 ? p : null,
  };
}

/** The walking spark: every `period` seconds it runs the lit road from its start to the next node; where (0..1) and how bright, or null between runs. */
export function walkAt(seconds: number, links: number, period = 4.5): { u: number; alpha: number } | null {
  if (links <= 0) return null;
  const run = Math.min(2.2, 0.4 + links * 0.05);
  const t = ((seconds % period) + period) % period;
  if (t >= run) return null;
  const k = t / run;
  return { u: outCubic(k), alpha: Math.min(1, Math.sin(Math.PI * k) * 2) };
}
