import { Container, Graphics, GraphicsContext } from 'pixi.js';
import { tween } from './motion/nodeTween';
import { TEMPLE } from './palette';
import { STAMP_END, landsBetween, stampPose } from './sealTimeline';
import { uiSound } from './uiSound';

// The temple's red seal (docs/art-direction.md section 6): a square of vermilion ink with a lotus
// and a frame carved out of it, so the paper shows through, its edges a little worn as a real
// impression's are. An abstract mark, never a character. It stamps the confirm moments: the
// level-up card picked (cardPick.ts), and later the stars won and a new best.
//
// The seal is drawn once into a shared GraphicsContext: every stamp reuses that one geometry (Pixi
// keeps it tessellated on the GPU), and unlike a render texture it survives a lost WebGL context.

/** The size the seal is drawn at; a stamp scales it to its own. */
const UNIT = 100;

/** A small fixed sequence, so the worn edge is the same on every stamp. */
function wornRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/** The square's outline, its edges wavering a unit or so in and out, with a few bites worn into it. */
function wornSquare(half: number): number[] {
  const rnd = wornRandom(0x5ea1);
  const pts: number[] = [];
  const steps = 7;
  const corner = 4;
  // clockwise from the top left, each edge from just past one corner to just before the next
  const edges: [number, number, number, number][] = [[-1, -1, 1, 0], [1, -1, 0, 1], [1, 1, -1, 0], [-1, 1, 0, -1]];
  for (const [sx, sy, dx, dy] of edges) {
    const x0 = sx * half + dx * corner;
    const y0 = sy * half + dy * corner;
    const len = 2 * half - 2 * corner;
    // the edge's outward normal
    const nx = dx === 0 ? sx : 0;
    const ny = dx === 0 ? 0 : sy;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const bite = i > 0 && i < steps && rnd() < 0.18 ? -3 : 0;
      const off = (rnd() - 0.5) * 2 + bite;
      pts.push(x0 + dx * len * f + nx * off, y0 + dy * len * f + ny * off);
    }
  }
  return pts;
}

/** An almond petal from its base (bx, by), `len` long and `wide` across, leaning `angle` from upright. */
function petal(bx: number, by: number, len: number, wide: number, angle: number): number[] {
  const pts: number[] = [];
  const ux = Math.sin(angle);
  const uy = -Math.cos(angle);
  const steps = 8;
  for (const side of [1, -1]) {
    for (let i = 0; i <= steps; i++) {
      const f = side > 0 ? i / steps : 1 - i / steps;
      const w = (wide / 2) * Math.sin(Math.PI * f) * side;
      pts.push(bx + ux * len * f - uy * w, by + uy * len * f + ux * w);
    }
  }
  return pts;
}

let shared: GraphicsContext | null = null;

/** The seal's geometry, `UNIT` across and centred on the origin, drawn on the first call. */
export function sealContext(): GraphicsContext {
  if (shared) return shared;
  const half = UNIT / 2;
  const g = new GraphicsContext().poly(wornSquare(half)).fill(TEMPLE.vermilion);
  // the carved frame: four bars, the corners open and two of the bars broken where the stone chipped
  const f = half - 9;
  const t = 4;
  const bars: [number, number, number, number][] = [
    [-f + 3, -f, 20 + f - 3, t], [24, -f, f - 3 - 24, t], // top, broken at x 20..24
    [-f + 3, f - t, 2 * f - 6, t], // bottom
    [-f, -f + 7, t, 2 * f - 14], // left
    [f - t, -f + 7, t, 22 + f - 7], [f - t, 26, t, f - 7 - 26], // right, broken at y 22..26
  ];
  for (const [x, y, w, h] of bars) g.rect(x, y, w, h);
  // the lotus: a tall petal, a leaning one either side, a bud above, two lines of water below
  g.poly(petal(0, 8, 34, 15, 0));
  g.poly(petal(9, 8, 27, 12, 0.95));
  g.poly(petal(-9, 8, 27, 12, -0.95));
  g.circle(0, -31, 2.6);
  g.roundRect(-23, 15, 46, 4.5, 2.2).roundRect(-14, 23.5, 28, 4, 2);
  // a few specks of the worn ink, in the band outside the frame
  for (const [x, y, r] of [[-44, -20, 1.3], [-30, 44.5, 1], [12, -44.5, 1], [44.5, 8, 0.9], [44, 40, 1.1], [-44.5, 30, 0.8]] as const) g.circle(x, y, r);
  g.cut();
  shared = g;
  return g;
}

/** The dust of the impact, drawn at progress `d` (0..1) round a seal UNIT across. */
function drawDust(g: Graphics, d: number): void {
  g.clear();
  const a = 1 - d;
  const spread = UNIT * (0.52 + 0.3 * (1 - (1 - d) * (1 - d)));
  for (let i = 0; i < 8; i++) {
    // round the lower edges first: the paper's dust squeezes out where the seal lands last
    const ang = Math.PI * (0.05 + (i / 7) * 0.9) + (i % 2 ? 0.12 : -0.12);
    const r = spread * (i % 3 === 0 ? 1.05 : 0.95);
    const size = UNIT * (0.07 + 0.03 * (i % 3)) * (1 - 0.6 * d);
    g.circle(Math.cos(ang) * r * (i < 4 ? 1 : -1) * (i % 2 ? 1 : 0.9), Math.sin(ang) * r * 0.75 + UNIT * 0.08, size);
  }
  g.fill({ color: TEMPLE.paperLit, alpha: 0.85 * a }).stroke({ color: TEMPLE.paperAged, width: 2, alpha: 0.9 * a });
}

export interface Seal {
  /** The seal and its dust, at the position given, sized and turned. */
  view: Container;
  /** Poses the seal `t` seconds after it starts to fall (sealTimeline.ts stampPose). */
  pose(t: number): void;
  /** Seconds until it is still and its dust gone. */
  readonly duration: number;
}

/**
 * A seal `size` units across, its middle at (x, y) in `parent`, turned `rotation` radians, posed
 * before its fall (invisible). The caller drives `pose`, or playSeal does.
 */
export function sealStamp(parent: Container, x: number, y: number, size: number, rotation = 0): Seal {
  const view = new Container();
  view.position.set(x, y);
  view.rotation = rotation;
  view.scale.set(size / UNIT);
  const dust = new Graphics();
  const ink = new Graphics(sealContext());
  view.addChild(dust, ink);
  parent.addChild(view);
  const pose = (t: number) => {
    const p = stampPose(t);
    ink.scale.set(p.scaleX, p.scaleY);
    ink.alpha = p.alpha;
    dust.visible = p.dust !== null;
    if (p.dust !== null) drawDust(dust, p.dust);
  };
  pose(0);
  return { view, pose, duration: STAMP_END };
}

/** A seal that stamps itself after `delay` seconds, with its thump as it lands; under still motion it is down at once. */
export function playSeal(parent: Container, x: number, y: number, size: number, o: { rotation?: number; delay?: number } = {}): Seal {
  const seal = sealStamp(parent, x, y, size, o.rotation);
  let last = -1;
  tween(seal.view, (p) => {
    const t = p * seal.duration;
    if (landsBetween(last, t)) uiSound('stamp');
    last = t;
    seal.pose(t);
  }, { dur: seal.duration, delay: o.delay, ease: (k) => k });
  return seal;
}
