import { Container, Graphics } from 'pixi.js';
import { tween } from '../motion/nodeTween';
import { COLORS } from '../widgets/widgets';

// Small one-shot HUD effects (docs/design.md "UI motion"): a bump that answers an arrival, and a
// gold ring with rays for an evolution. Each runs on its own node's tween and cleans up after
// itself; under ?still and reduced motion they show their end, which for the burst is nothing.

/** Scales `node` up by `amp` and back over `dur` seconds, ending at its size before. */
export function bump(node: Container, amp = 0.25, dur = 0.26): void {
  const sx = node.scale.x;
  const sy = node.scale.y;
  tween(node, (p) => {
    const s = 1 + amp * Math.sin(p * Math.PI);
    node.scale.set(sx * s, sy * s);
  }, { dur, ease: (t) => t });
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
