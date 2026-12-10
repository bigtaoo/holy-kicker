import { Container, Graphics } from 'pixi.js';
import { tween } from '../motion/nodeTween';
import { COLORS } from '../widgets/colors';

// Small one-shot HUD effects (docs/design.md "UI motion"): a bump that answers an arrival, and a
// gold ring with rays for an evolution. Each runs on its own node's tween and cleans up after
// itself; under ?still and reduced motion they show their end, which for the burst is nothing.

/** A bump in flight: the size it returns the node to, the scale it set last and its stop. */
interface Bumping {
  sx: number;
  sy: number;
  x: number;
  y: number;
  stop: () => void;
}

const bumping = new WeakMap<Container, Bumping>();

/**
 * Scales `node` up by `amp` and back over `dur` seconds, ending at its size before. A bump on a
 * node still bumping takes over from the first and returns to the first one's size: each read
 * the node's scale as its size, so a second one starting mid-way kept the swollen size and the
 * kick ring's beads, bumped every charge in a quick run of kills, grew until the ready gold
 * filled the screen (docs/design.md "UI motion").
 */
export function bump(node: Container, amp = 0.25, dur = 0.26): void {
  const prev = bumping.get(node);
  prev?.stop();
  // a scale someone else set since (a new layout) is the node's size now
  const same = prev && node.scale.x === prev.x && node.scale.y === prev.y;
  const b: Bumping = { sx: same ? prev.sx : node.scale.x, sy: same ? prev.sy : node.scale.y, x: 0, y: 0, stop: () => {} };
  bumping.set(node, b);
  b.stop = tween(node, (p) => {
    const s = 1 + amp * Math.sin(p * Math.PI);
    node.scale.set(b.sx * s, b.sy * s);
    b.x = node.scale.x;
    b.y = node.scale.y;
  }, {
    dur,
    ease: (t) => t,
    onDone: () => {
      if (bumping.get(node) === b) bumping.delete(node);
    },
  });
}

const RAYS = 10;

/** A gold ring and rays bursting out from (x, y) in `parent`, `r` across at full size; gone after 0.45 s. */
export function goldBurst(parent: Container, x: number, y: number, r: number): void {
  const g = new Graphics().circle(0, 0, r).stroke({ color: COLORS.gold, width: 8 });
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    g.moveTo(c * r * 1.15, s * r * 1.15).lineTo(c * r * 1.6, s * r * 1.6);
  }
  g.stroke({ color: COLORS.gold, width: 6, cap: 'round' });
  g.position.set(x, y);
  g.eventMode = 'none';
  parent.addChild(g);
  tween(g, (p) => {
    g.scale.set(0.6 + p);
    g.alpha = 1 - p;
  }, { dur: 0.45, onDone: () => g.destroy() });
}
