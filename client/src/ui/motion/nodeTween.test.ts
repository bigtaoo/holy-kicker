import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Container, Text } from 'pixi.js';
import { breathe, fadeIn, popIn, rollNumber, shake, slideIn, stopTweens, tween, tweening } from './nodeTween';
import { setMotionInstant } from './policy';
import { renderOnce } from '../../testkit/double';

let clock = 0;
/** Advances the fake clock by `s` seconds and draws `node` once. */
const frame = (node: Container, s: number) => {
  clock += s * 1000;
  renderOnce(node);
};

describe('node tweens', () => {
  beforeEach(() => {
    clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    setMotionInstant(false);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    setMotionInstant(null);
  });

  it('says a node is tweening until its tweens end or stop, never for an endless breathe', () => {
    const node = new Container();
    const stopBreath = breathe(node);
    expect(tweening(node)).toBe(false);
    popIn(node, { dur: 0.2 });
    expect(tweening(node)).toBe(true);
    frame(node, 0.1);
    expect(tweening(node)).toBe(true);
    frame(node, 0.15);
    expect(tweening(node)).toBe(false);
    fadeIn(node);
    stopTweens(node);
    expect(tweening(node)).toBe(false);
    stopBreath();
  });

  it('runs over its duration after the delay, then lets go of the node', () => {
    const node = new Container();
    const seen: number[] = [];
    let done = 0;
    tween(node, (p) => seen.push(p), { dur: 0.2, delay: 0.1, ease: (t) => t, onDone: () => done++ });
    expect(seen).toEqual([0]);
    frame(node, 0.05);
    expect(seen).toEqual([0]);
    frame(node, 0.1);
    expect(seen.at(-1)).toBeCloseTo(0.25);
    frame(node, 0.1);
    frame(node, 0.1);
    expect(seen.at(-1)).toBe(1);
    expect(done).toBe(1);
    expect(node.onRender).toBeNull();
  });

  it('jumps to the end when motion is instant', () => {
    setMotionInstant(true);
    const node = new Container();
    node.alpha = 0.8;
    let done = false;
    fadeIn(node, { onDone: () => (done = true) });
    expect(node.alpha).toBe(0.8);
    expect(done).toBe(true);
    expect(node.onRender).toBeFalsy();
    expect(breathe(node)).toBeTypeOf('function');
    expect(node.onRender).toBeFalsy();
  });

  it('pops in from small and lands at its own size', () => {
    const node = new Container();
    node.scale.set(2);
    popIn(node);
    expect(node.scale.x).toBeCloseTo(1.7);
    expect(node.alpha).toBe(0);
    let peak = 0;
    for (let i = 0; i < 20; i++) {
      frame(node, 1 / 60);
      peak = Math.max(peak, node.scale.x);
    }
    expect(peak).toBeGreaterThan(2);
    expect(node.scale.x).toBeCloseTo(2);
    expect(node.alpha).toBe(1);
  });

  it('slides and fades into place, and shakes back to where it was', () => {
    const node = new Container();
    node.position.set(100, 50);
    slideIn(node, 60, 0);
    expect(node.x).toBe(160);
    for (let i = 0; i < 15; i++) frame(node, 1 / 60);
    expect(node.position).toMatchObject({ x: 100, y: 50 });
    shake(node, { amp: 10 });
    frame(node, 0.05);
    expect(node.x).not.toBe(100);
    for (let i = 0; i < 20; i++) frame(node, 1 / 60);
    expect(node.x).toBe(100);
  });

  it('rolls a number and runs two tweens on one node at once', () => {
    const text = new Text({ text: '0' });
    rollNumber(text, 10, 110, (n) => `${n}c`, { dur: 0.4 });
    fadeIn(text, { dur: 0.4 });
    expect(text.text).toBe('10c');
    frame(text, 0.1);
    frame(text, 0.1);
    expect(text.text).toBe(`${Math.round(10 + 100 * (1 - 0.5 ** 3))}c`);
    expect(text.alpha).toBeGreaterThan(0);
    frame(text, 0.5); // a long stall counts as 0.1 s
    expect(text.text).not.toBe('110c');
    frame(text, 0.1);
    expect(text.text).toBe('110c');
    expect(text.alpha).toBe(1);
  });

  it('breathes until stopped, then restores the size; stopTweens freezes everything', () => {
    const node = new Container();
    const stop = breathe(node, { amp: 0.1, period: 1 });
    for (let i = 0; i < 3; i++) frame(node, 0.1);
    expect(node.scale.x).toBeGreaterThan(1.04);
    stop();
    expect(node.scale.x).toBe(1);
    fadeIn(node, { dur: 1 });
    frame(node, 0.5);
    stopTweens(node);
    const a = node.alpha;
    frame(node, 0.5);
    expect(node.alpha).toBe(a);
    expect(node.onRender).toBeNull();
    stopTweens(node);
  });
});
