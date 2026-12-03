import type { Container, FederatedPointerEvent } from 'pixi.js';
import { spring, springRest, type Spring } from './ease';
import { drive, driving } from './nodeTween';
import { motionInstant } from './policy';

// How a raised button moves (widgets.ts button): pressed, its face sinks onto the lip and the
// button squashes a little; released, it springs back past its rest and settles; under a mouse
// it lifts a few units. One spring drives it all, so a quick tap still shows the whole press.

/** Spring positions: 1 pressed, 0 at rest, below 0 lifted by a hovering mouse. */
const PRESSED = 1;
const HOVER = -0.45;

export interface PressParts {
  /** Everything that squashes (the lip and the face). */
  parts: readonly Container[];
  /** The face and label, which sink by `sink` units when pressed. */
  top: Container;
  /** The top's y at rest. */
  restY: number;
  sink: number;
}

export interface PressSpring {
  press(on: boolean): void;
  hover(on: boolean, e?: FederatedPointerEvent): void;
}

export function pressSpring(c: Container, p: PressParts): PressSpring {
  const s: Spring = { x: 0, v: 0 };
  let target = 0;
  let pressed = false;
  let hovered = false;
  const apply = () => {
    p.top.y = p.restY + p.sink * s.x;
    const k = 1 - 0.05 * Math.max(0, s.x) - 0.04 * Math.min(0, s.x);
    for (const part of p.parts) part.scale.set(k);
  };
  const aim = () => {
    target = pressed ? PRESSED : hovered ? HOVER : 0;
    if (motionInstant() || c.destroyed) {
      s.x = target;
      s.v = 0;
      apply();
      return;
    }
    // the press itself lands almost at once; only the way back springs
    if (pressed) s.x = Math.max(s.x, 0.7);
    apply();
    // one step at a time; asking the node (not a flag) survives a stopTweens
    if (!driving(c, step)) drive(c, step);
  };
  const step = (dt: number) => {
    spring(s, target, dt, 9, 0.45);
    const done = springRest(s, target);
    apply();
    return done;
  };
  apply();
  return {
    press(on) {
      pressed = on;
      aim();
    },
    hover(on, e) {
      if (on && e && e.pointerType !== 'mouse') return;
      hovered = on;
      aim();
    },
  };
}
