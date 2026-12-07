import type { Container } from 'pixi.js';
import { drive } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';
import { toastLook } from './lobbyMotionTiming';
import { toastPill } from './lobbyBars';
import type { UiFrame } from '../layout/uiLayout';

// The lobby's passing message over the tab bar: it slides up into place and back down out of it.
// The lobby rebuilds its view under it, so the toast keeps its line and its times and is put back
// after each rebuild where its slide stands.

export class LobbyToast {
  private node: Container | null = null;
  private line: { text: string; from: number; until: number } | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Shows `text` for `ms` over the lobby's `view`. */
  show(view: Container, f: UiFrame, text: string, ms = 1800): void {
    const now = Date.now();
    this.line = { text, from: now, until: now + ms };
    this.put(view, f);
  }

  /** After the lobby rebuilt its view: puts the toast back if its time is not up. */
  restore(view: Container, f: UiFrame): void {
    if (this.line && this.line.until > Date.now()) this.put(view, f);
  }

  destroy(): void {
    clearTimeout(this.timer);
  }

  private put(view: Container, f: UiFrame): void {
    const line = this.line!;
    if (this.node && !this.node.destroyed) this.node.destroy({ children: true });
    const node = view.addChild(toastPill(f, line.text));
    this.node = node;
    const y = node.y;
    const step = (): boolean => {
      const o = toastLook(Date.now() - line.from, line.until - line.from);
      node.y = y + o.dy;
      node.alpha = o.alpha;
      return o.done;
    };
    if (!motionInstant() && !step()) drive(node, step);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (!node.destroyed) node.destroy({ children: true });
    }, line.until - Date.now());
  }
}
