import { Container, Graphics } from 'pixi.js';
import { COLORS } from './colors';
import { spring, springRest, type Spring } from '../motion/ease';
import { drive, driving } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';

// A horizontal bar filled to a share, which springs when the share moves.

export interface Meter {
  view: Container;
  /** Moves the fill to `share`: it springs there, a drop leaving a pale trail that catches up
   *  after a beat. `wrap` (the levels gained) runs it to full and flashes once per level, then on
   *  from empty. */
  set(share: number, o?: { wrap?: number; snap?: boolean }): void;
  /** A brief white flash over the bar. */
  flash(): void;
}

const TRAIL_HOLD = 0.4;

/** A horizontal bar `h` tall centred on (0, 0), filled to `share`; moving it rescales the fill,
 *  so updating it every frame redraws nothing. */
export function meter(w: number, share: number, color: number, h = 28): Meter {
  const view = new Container();
  const back = new Graphics().roundRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 14).fill(COLORS.outline);
  const bar = (fill: number, alpha = 1) => {
    const g = new Graphics().roundRect(0, 0, w, h, 10).fill({ color: fill, alpha });
    g.position.set(-w / 2, -h / 2);
    return g;
  };
  const trail = bar(0xffffff, 0.55);
  const fill = bar(color);
  const glow = new Graphics().roundRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 14).fill(0xffffff);
  glow.alpha = 0;
  view.addChild(back, trail, fill, glow);
  const clamp = (x: number) => Math.max(0.001, Math.min(1, x));
  const s: Spring = { x: clamp(share), v: 0 };
  let target = s.x;
  let tail = s.x;
  let hold = 0;
  let wrapTo: number | null = null;
  /** The fills to full still to run before wrapTo: one per level gained. */
  let wraps = 0;
  let glowing = 0;
  const draw = () => {
    fill.scale.x = clamp(s.x);
    trail.scale.x = clamp(Math.max(tail, s.x));
    trail.visible = tail > s.x + 0.002;
    glow.alpha = 0.6 * Math.max(0, glowing);
  };
  const step = (dt: number) => {
    spring(s, target, dt, 5, 0.85);
    if (wrapTo !== null && s.x >= 0.985) {
      // full: flash, then on from empty with no trail (to full again for each further level)
      s.x = tail = 0.001;
      s.v = 0;
      glowing = 1;
      if (--wraps <= 0) {
        target = wrapTo;
        wrapTo = null;
        wraps = 0;
      }
    }
    hold -= dt;
    if (hold <= 0) tail += (s.x - tail) * (1 - Math.exp(-dt * 9));
    if (tail < s.x) tail = s.x;
    glowing -= dt * 3.5;
    const rest = wrapTo === null && springRest(s, target) && tail - s.x < 0.002 && glowing <= 0;
    if (rest) tail = s.x;
    draw();
    return rest;
  };
  const run = () => {
    // asking the node (not a flag) survives a stopTweens
    if (!view.destroyed && !driving(view, step)) drive(view, step);
  };
  const set = (share: number, o: { wrap?: number; snap?: boolean } = {}) => {
    const to = clamp(share);
    const gained = Math.max(0, Math.floor(o.wrap ?? 0));
    if (!gained && wrapTo === null && to === target) return;
    if (o.snap || motionInstant()) {
      s.x = tail = target = to;
      s.v = 0;
      wrapTo = null;
      wraps = 0;
      draw();
      return;
    }
    if (gained) {
      // a level gained runs to full, flashes, then on from empty; levels still pending add up
      wrapTo = to;
      wraps += gained;
      target = 1;
    } else if (wrapTo !== null) {
      wrapTo = to;
    } else {
      // a fresh drop holds its trail a beat; under steady damage the trail drains behind the fill
      if (to < target && tail - s.x < 0.002) {
        tail = s.x;
        hold = TRAIL_HOLD;
      }
      target = to;
    }
    run();
  };
  draw();
  return {
    view,
    set,
    flash() {
      if (motionInstant()) return;
      glowing = 1;
      run();
    },
  };
}
