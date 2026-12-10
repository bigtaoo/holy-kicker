import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Container, Texture } from 'pixi.js';
import { bump } from './hudFx';
import { HudKick } from './hudKick';
import type { IconSheet } from './buildBar';
import { setMotionInstant } from '../motion/policy';
import type { UiFrame } from '../layout/uiLayout';
import { installHeadless } from '../../testkit/headless';

installHeadless();

// The yellow screen (landscape, chapter 6 wave 35): a bump started while the last one on the same
// node was still up read the swollen scale as the node's size and ended there, so a quick run of
// kicks grew the kick ring's beads without bound until the ready gold covered the screen.

let ms = 0;
beforeEach(() => {
  setMotionInstant(false);
  ms = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => ms);
});
afterEach(() => {
  vi.restoreAllMocks();
  setMotionInstant(true);
});

/** Plays the node's tweens in `frames` frames of `step` seconds. */
function play(node: Container, frames: number, step = 0.05): void {
  for (let i = 0; i < frames; i++) {
    ms += step * 1000;
    node.onRender?.(null as never);
  }
}

describe('bump', () => {
  it('returns to its size when a second bump starts mid-way', () => {
    const node = new Container();
    node.scale.set(2);
    bump(node, 0.5, 0.24);
    play(node, 2); // half-way up
    expect(node.scale.x).toBeGreaterThan(2.5);
    bump(node, 0.5, 0.24);
    play(node, 10);
    expect(node.scale.x).toBeCloseTo(2);
    expect(node.scale.y).toBeCloseTo(2);
  });

  it('stays bounded through a hundred bumps each landing on the last', () => {
    const node = new Container();
    for (let i = 0; i < 100; i++) {
      bump(node, 0.5, 0.24);
      play(node, 2);
      expect(node.scale.x).toBeLessThanOrEqual(1.5 + 1e-9);
    }
    play(node, 10);
    expect(node.scale.x).toBeCloseTo(1);
  });

  it('takes a scale set from outside since as the new size', () => {
    const node = new Container();
    bump(node);
    play(node, 2);
    node.scale.set(3); // a new layout
    bump(node);
    play(node, 20);
    expect(node.scale.x).toBeCloseTo(3);
  });
});

describe('HudKick', () => {
  const FRAME: UiFrame = { scale: 1, x: 0, y: 0, w: 2560, h: 1440 };
  const icons: IconSheet = new Map([['ball', Texture.WHITE]]);

  it('keeps the ring and its beads at their size through kicks that come ready every frame', () => {
    const kick = new HudKick();
    const v = kick.build(FRAME, icons);
    kick.set(0, 12);
    const beads = v.children.filter((c) => c.position.x !== 0 || c.position.y !== 0);
    // a rush: the charge fills a bead a frame and the bot kicks the moment it is ready
    for (let cycle = 0; cycle < 40; cycle++) {
      for (let c = 1; c <= 12; c++) {
        kick.set(c, 12);
        play(v, 1, 0.02);
        for (const b of beads) play(b, 1, 0);
      }
      kick.set(0, 12);
    }
    play(v, 20, 0.05);
    for (const b of beads) play(b, 20, 0.05);
    expect(v.scale.x).toBeCloseTo(1);
    for (const b of beads) expect(b.scale.x).toBeCloseTo(1);
  });
});
