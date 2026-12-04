import type { Container, Text } from 'pixi.js';
import { inOutSine, outBack, outCubic } from './ease';
import { motionInstant } from './policy';
import { PANEL_ENTERED, panelEnter } from './tokens';

// Small self-running tweens on Pixi nodes, driven by the node's own onRender: they play while
// the node is drawn and stop with it, so no screen has to tick them and a destroyed node takes
// its tweens along. Under motionInstant() each one shows its end at once (docs/design.md "UI motion").

type Step = (dt: number) => boolean;

interface Driven {
  steps: Set<Step>;
  last: number;
  /** An onRender the node had of its own, kept running and put back when the tweens end. */
  own: Container['onRender'];
}

const driven = new WeakMap<Container, Driven>();
/** The steps of tween() (they end), as against drive()'s endless ones such as breathe(). */
const finite = new WeakSet<Step>();
const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Runs `step` every frame the node is drawn until it returns true. Returns a stop function. */
export function drive(node: Container, step: Step): () => void {
  let d = driven.get(node);
  if (!d) {
    const fresh: Driven = { steps: new Set(), last: now(), own: node.onRender };
    driven.set(node, fresh);
    node.onRender = (renderer) => {
      fresh.own?.(renderer);
      const t = now();
      const dt = Math.min(0.1, (t - fresh.last) / 1000);
      fresh.last = t;
      for (const s of [...fresh.steps]) if (s(dt)) fresh.steps.delete(s);
      if (fresh.steps.size === 0) release(node, fresh);
    };
    d = fresh;
  }
  d.steps.add(step);
  return () => d.steps.delete(step);
}

/** Whether `step` still runs on `node` (stopTweens or a finished step lets it go). */
export function driving(node: Container, step: Step): boolean {
  return driven.get(node)?.steps.has(step) ?? false;
}

/** Whether a tween (one that ends, not an endless drive) still moves `node`. */
export function tweening(node: Container): boolean {
  const d = driven.get(node);
  if (!d) return false;
  for (const s of d.steps) if (finite.has(s)) return true;
  return false;
}

/** Stops every tween on `node` where it stands. */
export function stopTweens(node: Container): void {
  const d = driven.get(node);
  if (!d) return;
  d.steps.clear();
  release(node, d);
}

function release(node: Container, d: Driven): void {
  node.onRender = d.own ?? null;
  driven.delete(node);
}

export interface TweenOptions {
  /** Seconds; default 0.2. */
  dur?: number;
  /** Seconds to wait first, showing the start; default 0. */
  delay?: number;
  ease?: (t: number) => number;
  onDone?: () => void;
}

/** Calls `apply` with eased progress 0..1 over `dur` seconds, the start during the delay. */
export function tween(node: Container, apply: (p: number) => void, o: TweenOptions = {}): () => void {
  const dur = o.dur ?? 0.2;
  const ease = o.ease ?? outCubic;
  if (motionInstant() || dur + (o.delay ?? 0) <= 0) {
    apply(ease(1));
    o.onDone?.();
    return () => {};
  }
  let t = -(o.delay ?? 0);
  apply(ease(0));
  const step: Step = (dt) => {
    t += dt;
    if (t < 0) return false;
    const p = Math.min(1, t / dur);
    apply(ease(p));
    if (p < 1) return false;
    o.onDone?.();
    return true;
  };
  finite.add(step);
  return drive(node, step);
}

/** Scales the node up from `from` of its size with a little overshoot, fading in. */
export function popIn(node: Container, o: TweenOptions & { from?: number } = {}): () => void {
  const sx = node.scale.x;
  const sy = node.scale.y;
  const a = node.alpha;
  const from = o.from ?? 0.85;
  let raw = 0;
  return tween(node, (p) => {
    const s = from + (1 - from) * p;
    node.scale.set(sx * s, sy * s);
    node.alpha = a * Math.min(1, raw * 2.5);
  }, { dur: 0.22, ...o, ease: (t) => ((raw = t), outBack(t)) });
}

/** Fades the node in from transparent. */
export function fadeIn(node: Container, o: TweenOptions = {}): () => void {
  const a = node.alpha;
  return tween(node, (p) => (node.alpha = a * p), { dur: 0.18, ...o });
}

/** Slides the node in from (dx, dy) away, fading in. */
export function slideIn(node: Container, dx: number, dy: number, o: TweenOptions = {}): () => void {
  const x = node.x;
  const y = node.y;
  const a = node.alpha;
  return tween(node, (p) => {
    node.position.set(x + dx * (1 - p), y + dy * (1 - p));
    node.alpha = a * Math.min(1, p * 1.6);
  }, { dur: 0.2, ...o });
}

/** Counts a number shown in `text` from `from` to `to`. */
export function rollNumber(text: Text, from: number, to: number, fmt: (n: number) => string = String, o: TweenOptions = {}): () => void {
  return tween(text, (p) => (text.text = fmt(Math.round(from + (to - from) * p))), { dur: 0.5, ...o });
}

/** A soft endless pulse of the node's scale; returns its stop function, which restores the size. */
export function breathe(node: Container, o: { amp?: number; period?: number } = {}): () => void {
  if (motionInstant()) return () => {};
  const sx = node.scale.x;
  const sy = node.scale.y;
  const amp = o.amp ?? 0.04;
  const period = o.period ?? 1.6;
  let t = 0;
  const stop = drive(node, (dt) => {
    t = (t + dt) % period;
    const s = 1 + amp * inOutSine(t < period / 2 ? (2 * t) / period : 2 - (2 * t) / period);
    node.scale.set(sx * s, sy * s);
    return false;
  });
  return () => {
    stop();
    node.scale.set(sx, sy);
  };
}

/** A quick decaying side-to-side shake, ending where it started. */
export function shake(node: Container, o: TweenOptions & { amp?: number } = {}): () => void {
  const x = node.x;
  const amp = o.amp ?? 8;
  return tween(node, (p) => (node.x = x + (p >= 1 ? 0 : amp * (1 - p) * Math.sin(p * Math.PI * 7))), { dur: 0.3, ease: (t) => t, ...o });
}

/** Brings a modal in the shared way (motion/tokens.ts): `shade` darkens first, then `box` grows in and settles. */
export function enterPanel(shade: Container, box: Container): () => void {
  const a = shade.alpha;
  const sx = box.scale.x;
  const sy = box.scale.y;
  const b = box.alpha;
  return tween(box, (p) => {
    const o = panelEnter(p * PANEL_ENTERED);
    shade.alpha = a * o.shade;
    box.scale.set(sx * o.scale, sy * o.scale);
    box.alpha = b * o.alpha;
  }, { dur: PANEL_ENTERED, ease: (t) => t });
}
