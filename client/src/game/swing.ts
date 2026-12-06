// The staff swing's arc, pure (staffView.ts draws it): from 90 degrees before the aim to 90
// after (a full turn for the Ruyi Staff), turning clockwise on screen when the hero faces
// right and counter-clockwise when he faces left, so the staff comes round from his back.
// The Thrust form (engine forms.ts) does not turn: the staff jabs straight out along the aim
// and back, over a narrow wedge `half` either side of it.

export interface SwingArc {
  /** Screen angles in radians (y down), the staff at `from` when the swing starts. */
  from: number;
  to: number;
  reach: number;
  /** Seconds the staff turns, then seconds the trail fades. */
  swing: number;
  fade: number;
  /** Thrust: the staff jabs along the wedge's middle instead of turning through it. */
  jab: boolean;
}

const HALF_SWING = 0.13;
const FULL_SWING = 0.22;
const FADE = 0.22;
const JAB = 0.16;
/** The jab is all the way out this far through it, then draws back more slowly. */
const JAB_OUT = 0.35;

/** `half` (brads) makes it the Thrust's jab, aimed at `brad`. */
export function swingArc(brad: number, reach: number, full: boolean, facing: number, half?: number): SwingArc {
  const aim = (brad / 65536) * Math.PI * 2;
  if (half !== undefined) {
    const h = (half / 65536) * Math.PI * 2;
    return { from: aim - h, to: aim + h, reach, swing: JAB, fade: FADE, jab: true };
  }
  const dir = facing < 0 ? -1 : 1;
  const span = full ? Math.PI * 2 : Math.PI;
  const from = full ? aim : aim - (dir * span) / 2;
  return { from, to: from + dir * span, reach, swing: full ? FULL_SWING : HALF_SWING, fade: FADE, jab: false };
}

/** The staff's angle `k` (0..1) of the way through the swing, eased out; a jab holds its aim. */
export function swingAngle(a: SwingArc, k: number): number {
  if (a.jab) return (a.from + a.to) / 2;
  const e = 1 - (1 - k) * (1 - k);
  return a.from + (a.to - a.from) * e;
}

/** How far out a jab's staff is `k` (0..1) of the way through it: 0 in the hand, 1 all the way out. */
export function jabOut(k: number): number {
  if (k <= 0 || k >= 1) return 0;
  if (k < JAB_OUT) return 1 - (1 - k / JAB_OUT) ** 2;
  return 1 - (k - JAB_OUT) / (1 - JAB_OUT);
}
