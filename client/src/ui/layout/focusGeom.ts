// The geometry of the menu focus (docs/design.md "Controls"): which control an arrow, the D-pad or
// the stick moves the gold ring to, which one it starts on, and the controls that take left and
// right themselves (a volume bar). Pure, so it is tested without Pixi; ui/shell/focusNav.ts walks
// the screen and draws the ring.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Dir = 'up' | 'down' | 'left' | 'right';

const DIRS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

/** The direction an arrow key (the D-pad and the stick send arrows) moves the focus; null for any other key. */
export function dirOf(code: string): Dir | null {
  return DIRS[code] ?? null;
}

/** How much more a sideways step counts than a step along the way: the ring keeps to its row or column. */
export const CROSS_WEIGHT = 2;

/**
 * The box `dir` moves to from `from`: of those whose middle lies that way, the one nearest along the
 * way plus CROSS_WEIGHT times its offset across. -1 when there is none (the ring stays).
 */
export function nextFocus(from: Box, boxes: readonly Box[], dir: Dir): number {
  const fx = from.x + from.w / 2;
  const fy = from.y + from.h / 2;
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((b, i) => {
    const dx = b.x + b.w / 2 - fx;
    const dy = b.y + b.h / 2 - fy;
    const along = dir === 'up' ? -dy : dir === 'down' ? dy : dir === 'left' ? -dx : dx;
    const across = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
    // a box beside this one (its middle within a unit of the line) is not "that way"
    if (along < 1) return;
    const score = along + CROSS_WEIGHT * across;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

/** The biggest box, where the ring starts on a screen it has not been on (the lobby's Play); the first of equals; -1 for none. */
export function largest(boxes: readonly Box[]): number {
  let best = -1;
  let area = -1;
  boxes.forEach((b, i) => {
    if (b.w * b.h > area) {
      area = b.w * b.h;
      best = i;
    }
  });
  return best;
}

/** The box whose middle is nearest (x, y); -1 for none. */
export function nearest(x: number, y: number, boxes: readonly Box[]): number {
  let best = -1;
  let dist = Infinity;
  boxes.forEach((b, i) => {
    const d = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y);
    if (d < dist) {
      dist = d;
      best = i;
    }
  });
  return best;
}

/** Whether `b` covers at least `share` of the `w` by `h` screen: a backdrop that keeps taps off what is under it. */
export function covers(b: Box, w: number, h: number, share = 0.9): boolean {
  const ix = Math.max(0, Math.min(b.x + b.w, w) - Math.max(b.x, 0));
  const iy = Math.max(0, Math.min(b.y + b.h, h) - Math.max(b.y, 0));
  return ix * iy >= share * w * h;
}

/** Whether any of `b` is on the `w` by `h` screen. */
export function onScreen(b: Box, w: number, h: number): boolean {
  return b.w > 0 && b.h > 0 && b.x < w && b.y < h && b.x + b.w > 0 && b.y + b.h > 0;
}

const adjusters = new WeakMap<object, (step: -1 | 1) => void>();

/** `control` takes left and right itself while the ring is on it (`step` -1 for left): a volume bar's level. */
export function navAdjust(control: object, step: (step: -1 | 1) => void): void {
  adjusters.set(control, step);
}

/** What left and right do on `control`, if it takes them. */
export function adjusterOf(control: object): ((step: -1 | 1) => void) | undefined {
  return adjusters.get(control);
}
