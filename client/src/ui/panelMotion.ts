import type { Container } from 'pixi.js';
import { clamp01 } from './motion/ease';
import { drive } from './motion/nodeTween';
import { motionInstant } from './motion/policy';
import { PANEL_CLOSE, PANEL_FADE, PANEL_POP, panelOpen } from './lobbyMotionTiming';
import { uiSound } from './uiSound';

// A panel's open and close on its nodes (docs/design.md "UI motion"): child 0 of its root is the
// backdrop, which fades in; the rest pop about the frame's middle from 92%. The lobby times the
// pop by a key on the shared clock (lobbyMotion.ts); a panel that is not rebuilt (the language
// picker) times it by its own node with `popIn` and leaves with `fadeAway`.

/** Puts `root` `age` seconds into its opening; true once it stands open. `still` keeps the backdrop as it is. */
export type PopFrame = (age: number) => boolean;

/** The frames of `root`'s opening about (`cx`, `cy`), from where its nodes stand now (their open places). */
export function popFrames(root: Container, cx: number, cy: number, still = false): PopFrame {
  const kids = root.children.slice();
  const base = kids.map((k) => ({ x: k.x, y: k.y, sx: k.scale.x, sy: k.scale.y, a: k.alpha }));
  return (age) => {
    const o = panelOpen(age);
    kids.forEach((k, i) => {
      const b = base[i];
      if (k.destroyed) return;
      if (i === 0) {
        if (!still) k.alpha = b.a * o.back;
        return;
      }
      k.position.set(cx + (b.x - cx) * o.scale, cy + (b.y - cy) * o.scale);
      k.scale.set(b.sx * o.scale, b.sy * o.scale);
      k.alpha = b.a * o.alpha;
    });
    return age >= Math.max(PANEL_POP, PANEL_FADE);
  };
}

/** Opens `root` (a w x h panel) with a pop timed by its own node, and its sound. */
export function popIn<T extends Container>(root: T, w: number, h: number): T {
  uiSound('uiOpen');
  if (motionInstant()) return root;
  const at = popFrames(root, w / 2, h / 2);
  let t = 0;
  if (!at(0)) drive(root, (dt) => at((t += dt)));
  return root;
}

/** Closes `node`: deaf to taps at once, faded out, then destroyed; `quiet` leaves out the backdrop (child 0) at once. */
export function fadeAway(node: Container, quiet = false): void {
  uiSound('uiClose');
  if (node.destroyed) return;
  if (motionInstant()) {
    node.destroy({ children: true });
    return;
  }
  node.eventMode = 'none';
  node.interactiveChildren = false;
  // a panel giving way to another: the new one's backdrop already dims the lobby
  if (quiet && node.children[0]) node.children[0].visible = false;
  const a = node.alpha;
  let t = 0;
  drive(node, (dt) => {
    t += dt;
    node.alpha = a * (1 - clamp01(t / PANEL_CLOSE));
    if (t < PANEL_CLOSE) return false;
    node.visible = false;
    // not inside the render pass that calls this
    setTimeout(() => node.destroyed || node.destroy({ children: true }), 0);
    return true;
  });
}
