import { Container, Graphics } from 'pixi.js';
import { drive } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';
import { Burst } from '../motion/rewardFx';
import { along, LIGHT, partOf, trainLight, walkAt, type Pt } from './trainPath';
import { uiSound } from '../widgets/uiSound';
import { COLORS } from '../widgets/colors';
import { TEMPLE } from '../widgets/palette';

// The Train board's road and its lights (the stairway's shapes in trainStair.ts, the light's in
// trainPath.ts): a groove cut along the stone steps through the nodes, run with gold leaf as far
// as the training has come, a soft halo under every trained node; a spark that walks the lit road to the next node now and then; and the moment a node is
// trained: it pops in a burst, a light runs the road on to the next node, lighting it behind it,
// and the next node pops into its ring. Plain Graphics, no filters (rewardFx.ts).

/** The groove cut along the steps beyond the training, and its width; the gold leaf's width. */
const GROOVE = 0x2a3160;
const GROOVE_W = 12;
const LEAF_W = 9;

/** The last node trained by a tap on this tab, and when (performance.now ms): a rebuilt board plays on from there. */
let lastTrain: { node: number; at: number; sounded: boolean } | null = null;

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** The Train button calls this just before training node `node` (`at`: when, performance.now ms). */
export function trainTapped(node: number, at = now()): void {
  lastTrain = { node, at, sounded: false };
}

/** Seconds since node `trained` was trained by a tap, while its moment plays (null otherwise, and always under motionInstant). */
export function trainAge(trained: number): number | null {
  if (!lastTrain || lastTrain.node !== trained || motionInstant()) return null;
  const age = (now() - lastTrain.at) / 1000;
  return age < LIGHT.end ? age : null;
}

/** Tests: forget the last tap. */
export function resetTrainTap(): void {
  lastTrain = null;
}

function stroke(g: Graphics, links: readonly Pt[][], width: number, color: number, alpha = 1): void {
  for (const pts of links) {
    g.moveTo(pts[0]!.x, pts[0]!.y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]!.x, pts[i]!.y);
  }
  if (links.length) g.stroke({ color, width, alpha, cap: 'round', join: 'round' });
}

/** The lit road's look over `links`: gold leaf in its groove, a soft glow round it and a bright thread down its middle. */
function litRoad(g: Graphics, links: readonly Pt[][]): void {
  stroke(g, links, LEAF_W + 22, TEMPLE.goldLeaf, 0.16);
  stroke(g, links, LEAF_W + 6, TEMPLE.outline, 0.7);
  stroke(g, links, LEAF_W, TEMPLE.goldLeaf);
  stroke(g, links, 3, TEMPLE.paperLit, 0.85);
}

export interface RoadSpec {
  /** The page's first and last node, the trained count. */
  first: number;
  last: number;
  trained: number;
  /** A node's centre on the board. */
  at(n: number): Pt;
  /** The road from node n to n + 1 on the board, from the one's centre to the other's. */
  link(n: number): Pt[];
  /** A trained node's colour, for its halo. */
  color(n: number): number;
  /** The radius of a trained node, before its depth scale. */
  r: number;
  /** Node n's depth scale (smaller toward the peak); its halo and its pop shrink with it. */
  scale(n: number): number;
}

/**
 * The road under the nodes: a dark groove beyond the training, lit up to the next node, halos under the
 * trained ones; while a node's moment plays, the link on from it stays dark (roadLights lights it).
 */
export function roadView(s: RoadSpec): Container {
  const skip = trainAge(s.trained) !== null ? s.trained : null;
  const c = new Container();
  c.eventMode = 'none';
  const dark: Pt[][] = [];
  const lit: Pt[][] = [];
  for (let n = s.first; n < s.last; n++) {
    if (n === skip) dark.push(s.link(n));
    else (n <= s.trained ? lit : dark).push(s.link(n));
  }
  const g = new Graphics();
  stroke(g, dark, GROOVE_W, GROOVE, 0.9);
  litRoad(g, lit);
  // a soft halo in its colour under every trained node on the page
  for (let n = s.first; n <= Math.min(s.last, s.trained); n++) {
    const p = s.at(n);
    const k = s.scale(n);
    g.circle(p.x, p.y, (s.r + 16) * k).fill({ color: s.color(n), alpha: 0.12 });
    g.circle(p.x, p.y, (s.r + 8) * k).fill({ color: s.color(n), alpha: 0.2 });
  }
  c.addChild(g);
  return c;
}

/** A dot of light: a few rings of falling alpha round a white core. */
function lightDot(g: Graphics, p: Pt, alpha: number, size = 1): void {
  g.circle(p.x, p.y, 30 * size).fill({ color: COLORS.gold, alpha: 0.18 * alpha });
  g.circle(p.x, p.y, 19 * size).fill({ color: COLORS.gold, alpha: 0.45 * alpha });
  g.circle(p.x, p.y, 10 * size).fill({ color: 0xffffff, alpha });
}

/**
 * The lights over the nodes: the spark walking the lit road, and when node `trained` has just
 * been trained (`age` not null), its burst, the light running on to `next` (lighting the road
 * behind it) and the next node's pop. `nodes` maps a node on the page to its view, for the pops;
 * the light's road goes into `under` (roadView's container, below the nodes), the rest above them.
 */
export function roadLights(s: RoadSpec, next: number | null, nodes: ReadonlyMap<number, Container>, under: Container): Container {
  const c = new Container();
  c.eventMode = 'none';
  const road = under.addChild(new Graphics());
  const dots = new Graphics();
  const big = new Burst({ rays: { n: 10, r: 120, color: COLORS.gold, peak: 0.55 },
    sparks: { n: 10, reach: 150, colors: [COLORS.gold, COLORS.saffron, 0xffffff], size: 18 } });
  const small = new Burst({ sparks: { n: 8, reach: 110, colors: [COLORS.gold, COLORS.saffron], size: 14 } });
  c.addChild(big.view, small.view, dots);
  const node = s.trained;
  const shown = (n: number | null) => n !== null && n >= s.first && n <= s.last;
  if (shown(node)) {
    big.view.position.copyFrom(s.at(node));
    big.view.scale.set(s.scale(node));
  }
  if (shown(next)) {
    small.view.position.copyFrom(s.at(next!));
    small.view.scale.set(s.scale(next!));
  }
  const age0 = trainAge(s.trained);
  // the link the light runs along, left out of the road (roadView's `skip`) while it plays
  const run = age0 !== null && shown(node) && shown(next) && next === node + 1 ? s.link(node) : null;
  // the walking spark's road: from the page's first node to the next one (or the last trained)
  const walk: Pt[] = [];
  const end = Math.min(s.last, next ?? s.trained);
  for (let n = s.first; n < end; n++) walk.push(...s.link(n));
  // whether the road stands at rest with no spark walking: nothing to redraw until that changes
  let still = false;
  const pose = (age: number | null, seconds: number) => {
    const w = age === null && walk.length > 1 ? walkAt(seconds, end - s.first) : null;
    if (age === null && !w && still) return;
    still = age === null && !w;
    road.clear();
    dots.clear();
    if (age !== null) {
      const l = trainLight(age);
      big.set(shown(node) ? l.burst : null);
      small.set(l.arrival);
      nodes.get(node)?.scale.set(l.scale);
      if (next !== null) nodes.get(next)?.scale.set(l.nextScale);
      if (run && l.road > 0) litRoad(road, [partOf(run, l.road)]);
      if (run && l.light !== null) lightDot(dots, along(run, l.light), 1, 1.2);
      return;
    }
    big.set(null);
    small.set(null);
    nodes.get(node)?.scale.set(1);
    if (next !== null) nodes.get(next)?.scale.set(1);
    if (run) litRoad(road, [run]);
    if (w) lightDot(dots, along(walk, w.u), w.alpha * 0.8, 0.7);
  };
  pose(age0, 0);
  if (motionInstant()) return c;
  // the first walk a moment after the tab opens
  let seconds = -1.2;
  drive(c, (dt) => {
    seconds += dt;
    const age = trainAge(s.trained);
    if (age !== null && lastTrain && !lastTrain.sounded) {
      lastTrain.sounded = true;
      uiSound('levelUp');
    }
    pose(age, seconds);
    return false;
  });
  return c;
}
