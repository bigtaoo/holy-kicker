import type { Container, Text } from 'pixi.js';
import { clamp01, outCubic, stagger } from '../motion/ease';
import { motionInstant } from '../motion/policy';
import { stampAt } from './resultsCeremony';
import { REVEALED } from './resultsReveal';
import { uiSound, type UiCue } from '../widgets/uiSound';

// The step-by-step reveal of the screens around the chapter results (the challenge's and the
// arena's results, the unfinished-run card): their lines rise in one after another, a lit badge
// or a new best stamps down as the results' stars do, and a copper total counts up. Like the
// results ceremony it is a function of the screen's age: a relayout re-registers the rebuilt
// views and shows the same moment, a tap jumps to the end in silence, and ?still (or reduced
// motion) shows the end at once.

export const STEP = {
  /** Seconds between one line and the next, capped so a long card is all in within the cap. */
  gap: 0.07,
  cap: 0.7,
  /** Seconds a line takes to rise in, and how far (logical units). */
  fade: 0.24,
  rise: 36,
  /** Seconds a total takes to count up. */
  count: 0.6,
  /** How far a line has risen in before it takes taps (a button still faint is not live yet). */
  live: 0.6,
};

/** When line `i` (0 first) starts to rise in. */
export function stepAt(i: number): number {
  return stagger(i, STEP.gap, STEP.cap);
}

/** How far a line starting at `at` has risen in, 0..1. */
export function riseAt(age: number, at: number): number {
  return outCubic(clamp01((age - at) / STEP.fade));
}

/** A total counting up from `at`: fast at first, settling on it. */
export function countAt(age: number, at: number, total: number): number {
  return Math.round(total * outCubic(clamp01((age - at) / STEP.count)));
}

export class StepReveal {
  private age = 0;
  private rises: { view: Container; rest: number; at: number; mode: Container['eventMode']; held: boolean }[] = [];
  private stamps: { view: Container; base: number; land: number }[] = [];
  private counts: { text: Text; total: number; at: number }[] = [];

  /** Forgets the views (a relayout is about to rebuild them); the age stays. */
  reset(): void {
    this.rises = [];
    this.stamps = [];
    this.counts = [];
  }

  /** Line `i` rises in from under its place; returns when it starts. */
  rise(view: Container, i: number): number {
    const at = stepAt(i);
    this.rises.push({ view, rest: view.y, at, mode: view.eventMode, held: false });
    return at;
  }

  /** `view` stamps down from twice its size to land at `land`. */
  stamp(view: Container, land: number): void {
    this.stamps.push({ view, base: view.scale.x, land });
  }

  /** `text` counts "+n" up to `total` from `at`. */
  count(text: Text, total: number, at: number): void {
    this.counts.push({ text, total, at });
  }

  /** When the last beat is over. */
  get end(): number {
    return Math.max(0, ...this.rises.map((r) => r.at + STEP.fade), ...this.stamps.map((s) => s.land + 0.12),
      ...this.counts.map((c) => c.at + STEP.count));
  }

  /** Whether every beat is over (a key then acts; before, it shows the end first). */
  get done(): boolean {
    return motionInstant() || this.age >= this.end;
  }

  /** Moves on `dt` seconds, playing the beats passed. */
  update(dt: number): void {
    const from = this.age;
    this.age += dt;
    this.show();
    if (dt <= 0 || motionInstant()) return;
    const hit = (at: number) => at >= from && at < this.age;
    const cues: UiCue[] = [];
    for (const s of this.stamps) if (hit(s.land)) cues.push('stamp');
    for (const c of this.counts) if (c.total > 0 && hit(c.at)) cues.push('coin');
    for (const cue of cues) uiSound(cue);
  }

  /** Shows the end (a tap), silently. */
  skip(): void {
    this.age = Math.max(this.age, REVEALED);
    this.show();
  }

  show(): void {
    const age = motionInstant() ? REVEALED : this.age;
    for (const r of this.rises) {
      if (r.view.destroyed) continue;
      const k = riseAt(age, r.at);
      r.view.alpha = k;
      r.view.y = r.rest + (1 - k) * STEP.rise;
      // a line still faint takes no taps, so a button nobody can see yet cannot be pressed
      const live = k >= STEP.live;
      if (!live && !r.held && r.view.eventMode !== 'none') {
        r.held = true;
        r.view.eventMode = 'none';
      } else if (live && r.held) {
        r.held = false;
        r.view.eventMode = r.mode;
      }
    }
    for (const s of this.stamps) {
      if (s.view.destroyed) continue;
      const st = stampAt(age, s.land);
      s.view.scale.set(s.base * st.scale);
      s.view.alpha = st.alpha;
    }
    for (const c of this.counts) {
      if (c.text.destroyed) continue;
      const n = countAt(age, c.at, c.total);
      // no "+0" waiting: the count shows once it is under way (or all of it, once done)
      c.text.visible = n > 0 || age >= c.at + STEP.count;
      c.text.text = `+${n}`;
    }
  }
}
