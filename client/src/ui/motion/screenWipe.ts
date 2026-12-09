import { Container, Graphics } from 'pixi.js';
import { inkBand, WIPE_HALF, wipeDone, wipeEdges } from './inkWipe';
import { drive } from './nodeTween';
import { motionInstant } from './policy';
import type { Screen } from '../layout/uiLayout';
import { COLORS } from '../widgets/colors';

// The ink-brush wipe between screens (docs/design.md "UI motion"): its own node on top of the UI
// layer, in screen pixels; the screens' views are never moved or scaled by it. A screen that only
// draws its own nodes (`safe`) stays up under the covering half and goes at mid-wipe; any other
// (a run's HUD, a replay, whose art the run frees) goes at once and the wipe only uncovers.

export class ScreenWipe {
  private readonly ink = new Graphics();
  private leaving: Screen | null = null;
  private t = 0;
  private stop: (() => void) | null = null;
  /** A screen has been shown: the first one comes in without a wipe. */
  private shown = false;

  constructor(private readonly layer: Container, private readonly size: () => { width: number; height: number },
    private readonly safe: (s: Screen) => boolean) {
    this.ink.eventMode = 'none';
    this.ink.visible = false;
  }

  /** `next` takes over from `prev` (already added to the layer when not null); `prev` is this wipe's to destroy. */
  swap(prev: Screen | null, next: Screen | null): void {
    this.finishLeaving();
    const wipe = this.shown && !motionInstant() && (!prev || !next || prev.constructor !== next.constructor);
    if (next) this.shown = true;
    if (!wipe || (!prev && !next)) {
      prev?.destroy();
      if (!this.stop) this.ink.visible = false;
      return;
    }
    if (prev && next && this.safe(prev)) {
      // the old screen stays on top, still, until the ink covers it
      prev.view.interactiveChildren = false;
      this.layer.addChild(prev.view);
      this.leaving = prev;
      this.play(0);
    } else {
      prev?.destroy();
      // already covered while this wipe uncovers, or covered now with nothing to hide
      this.play(this.stop ? Math.max(this.t, WIPE_HALF) : WIPE_HALF);
    }
  }

  private play(from: number): void {
    this.t = from;
    this.layer.addChild(this.ink);
    this.ink.visible = true;
    this.draw();
    this.stop ??= drive(this.ink, (dt) => {
      this.t += dt;
      if (this.t >= WIPE_HALF) this.finishLeaving();
      if (wipeDone(this.t)) {
        this.ink.visible = false;
        this.stop = null;
        return true;
      }
      this.draw();
      return false;
    });
  }

  private draw(): void {
    const { width, height } = this.size();
    const { front, back } = wipeEdges(this.t);
    const pts = inkBand(width, height, front, back);
    this.ink.clear();
    if (pts.length) this.ink.poly(pts).fill(COLORS.outline);
  }

  private finishLeaving(): void {
    const s = this.leaving;
    this.leaving = null;
    s?.destroy();
  }
}
