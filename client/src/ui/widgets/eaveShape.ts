// The upturned eave line (docs/art-direction.md section 6), as pure geometry that eave.ts draws: a
// temple roof's edge seen from below, a flat beam whose two ends sweep up into pointed tips. It
// takes the place of a straight bar's edge: the lobby's tab bar, the top bar's lower edge, a big
// panel's header, and the beam over the title screen.

/** Points along each sweep; the flat middle needs none between its ends. */
const STEPS = 12;

export interface EaveShape {
  /** The beam, as a flat [x0, y0, x1, y1, …] polygon: its top edge left to right, then its bottom edge back. */
  body: number[];
  /** The gold-leaf line just under the beam's top edge, as a flat polyline, left to right. */
  trim: number[];
}

/** How far the sweep at each end runs in from it, for a beam `w` long and `depth` thick. */
export function sweepLength(w: number, depth: number): number {
  return Math.max(0, Math.min(w * 0.2, depth * 4));
}

/**
 * A beam `w` long from x 0, its flat top at y 0 and `depth` thick, whose ends rise `curl` over the
 * last sweepLength() of it (y up is negative), thinning to a point at the tip. `up` false turns it
 * over: an eave hanging from a bar's lower edge, its tips curling down.
 */
export function eaveShape(w: number, depth: number, curl: number, up = true): EaveShape {
  const len = sweepLength(w, depth);
  const xs = sweepXs(w, len);
  const flip = up ? 1 : -1;
  const top: number[] = [];
  const bottom: number[] = [];
  const trim: number[] = [];
  for (const x of xs) {
    const d = Math.min(x, w - x);
    // 0 in the flat middle, 1 at the tip
    const k = len > 0 ? Math.max(0, 1 - d / len) : 0;
    const lift = curl * k * k;
    // the beam keeps its depth until the last half of the sweep, then thins to a fifth of it
    const thick = depth * (1 - 0.8 * Math.max(0, (k - 0.5) / 0.5) ** 1.5);
    const t = -lift;
    // + 0 turns a -0 into 0
    top.push(x, flip * t + 0);
    bottom.push(x, flip * (t + thick) + 0);
    if (k < 0.9) trim.push(x, flip * (t + depth * 0.2) + 0);
  }
  const body = [...top];
  for (let i = bottom.length - 2; i >= 0; i -= 2) body.push(bottom[i]!, bottom[i + 1]!);
  return { body, trim };
}

/** The x of each point: STEPS through each sweep, none in the flat middle between them. */
function sweepXs(w: number, len: number): number[] {
  if (len <= 0) return [0, w];
  const left = Array.from({ length: STEPS + 1 }, (_, i) => (len * i) / STEPS);
  return [...left, ...left.slice().reverse().map((x) => w - x)];
}
