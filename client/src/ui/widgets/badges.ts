import { Container, Graphics } from 'pixi.js';
import { COLORS } from './colors';
import { fit, label } from './text';

// The red marks on something to collect: a dot, or a badge with the count.

/** A red dot that marks something to collect, at (x, y). */
export function dot(x: number, y: number): Graphics {
  // a white ring inside the outline, so the red still reads on a red picture (the pouch, the chests)
  const d = new Graphics().circle(x, y, 22).fill(COLORS.outline).circle(x, y, 18.5).fill(0xffffff).circle(x, y, 13.5).fill(COLORS.danger);
  d.label = 'dot';
  return d;
}

/**
 * A red badge on something waiting to be collected, at (x, y): a dot for one, the count in it for
 * more, so the badges on screen add up to the results screen's "Collect N in the lobby"
 * (meta/waiting.ts). Hidden for none. Unlike dot(), oneDot() never hides it.
 */
export function badge(x: number, y: number, n: number): Container {
  const c = new Container();
  c.label = 'badge';
  c.position.set(x, y);
  c.visible = n > 0;
  if (n <= 1) {
    c.addChild(dot(0, 0));
    return c;
  }
  const r = 34;
  c.addChild(
    new Graphics().circle(0, 0, r).fill(COLORS.outline).circle(0, 0, r - 4).fill(0xffffff).circle(0, 0, r - 9).fill(COLORS.danger),
  );
  const num = fit(label(n > 99 ? '99+' : String(n), 48, COLORS.text), 2 * r - 14);
  num.y = 1;
  c.addChild(num);
  return c;
}

/** Keeps the first shown red dot (dot()) under `groups`, searched in order, and hides the others: one ask at a time. */
export function oneDot(groups: readonly Container[]): void {
  let kept = false;
  const walk = (c: Container) => {
    if (!c.visible) return;
    // a badge counts something to collect: it always shows
    if (c.label === 'badge') return;
    if (c.label === 'dot') {
      if (kept) c.visible = false;
      kept = true;
    }
    for (const child of c.children) walk(child);
  };
  groups.forEach(walk);
}
