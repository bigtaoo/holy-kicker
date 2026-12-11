import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Container } from 'pixi.js';
import { meter } from '../widgets/meter';
import { stopTweens } from './nodeTween';
import { pressSpring } from './pressSpring';
import { setMotionInstant } from './policy';
import { renderOnce } from '../../testkit/double';

let clock = 0;
const frame = (node: Container, s: number) => {
  clock += s * 1000;
  renderOnce(node);
};
/** The meter's fill and trail widths (children: back, trail, fill, glow). */
const widths = (view: Container) => ({ trail: view.children[1].visible ? view.children[1].scale.x : null, fill: view.children[2].scale.x,
  glow: view.children[3].alpha });

describe('meter and button motion', () => {
  beforeEach(() => {
    clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    setMotionInstant(false);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    setMotionInstant(null);
  });

  it('starts where it is told, then springs up to a new value', () => {
    const m = meter(400, 0.3, 0xffcc00);
    expect(widths(m.view).fill).toBeCloseTo(0.3);
    m.set(0.8);
    frame(m.view, 0.05);
    const mid = widths(m.view).fill;
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.8);
    for (let i = 0; i < 60; i++) frame(m.view, 1 / 30);
    expect(widths(m.view).fill).toBeCloseTo(0.8, 2);
    expect(m.view.onRender).toBeFalsy();
  });

  it('leaves a trail behind a drop that holds, then catches up', () => {
    const m = meter(400, 1, 0xff0000);
    m.set(0.5);
    for (let i = 0; i < 6; i++) frame(m.view, 1 / 30);
    const w = widths(m.view);
    expect(w.fill).toBeLessThan(0.7);
    expect(w.trail).toBeCloseTo(1, 2);
    for (let i = 0; i < 60; i++) frame(m.view, 1 / 30);
    expect(widths(m.view)).toMatchObject({ trail: null });
    expect(widths(m.view).fill).toBeCloseTo(0.5, 2);
  });

  it('wraps through full with a flash instead of draining back', () => {
    const m = meter(400, 0.9, 0x00ff00);
    m.set(0.2, { wrap: 1 });
    let low = 1;
    let flashed = false;
    for (let i = 0; i < 90; i++) {
      frame(m.view, 1 / 30);
      const w = widths(m.view);
      if (w.glow > 0) flashed = true;
      if (!flashed) low = Math.min(low, w.fill);
    }
    expect(low).toBeGreaterThanOrEqual(0.9);
    expect(flashed).toBe(true);
    expect(widths(m.view).fill).toBeCloseTo(0.2, 2);
    expect(widths(m.view).glow).toBe(0);
  });

  it('runs to full once for each level gained in one step', () => {
    const m = meter(400, 0.5, 0x00ff00);
    m.set(0.3, { wrap: 2 });
    let flashes = 0;
    let last = 0;
    for (let i = 0; i < 150; i++) {
      frame(m.view, 1 / 30);
      const { glow } = widths(m.view);
      if (glow > last + 0.1) flashes++;
      last = glow;
    }
    expect(flashes).toBe(2);
    expect(widths(m.view).fill).toBeCloseTo(0.3, 2);
  });

  it('snaps under instant motion or when asked, and ignores a repeat', () => {
    const m = meter(400, 0.5, 0);
    m.set(0.5);
    expect(m.view.onRender).toBeFalsy();
    m.set(0.1, { snap: true });
    expect(widths(m.view).fill).toBeCloseTo(0.1);
    setMotionInstant(true);
    m.set(0.7, { wrap: 1 });
    expect(widths(m.view).fill).toBeCloseTo(0.7);
    m.flash();
    expect(m.view.onRender).toBeFalsy();
  });

  it('sinks a pressed button and springs it back past rest; a mouse lifts it', () => {
    const c = new Container();
    const base = c.addChild(new Container());
    const top = c.addChild(new Container());
    const rest = -5;
    const motion = pressSpring(c, { parts: [base, top], top, restY: rest, sink: 6 });
    expect(top.y).toBe(rest);
    motion.press(true);
    expect(top.y).toBeGreaterThan(rest);
    expect(top.scale.x).toBeLessThan(1);
    motion.press(false);
    let above = false;
    for (let i = 0; i < 60; i++) {
      frame(c, 1 / 60);
      if (top.y < rest - 0.01) above = true;
    }
    expect(above).toBe(true);
    expect(top.y).toBeCloseTo(rest, 3);
    expect(top.scale.x).toBe(1);
    motion.hover(true, { pointerType: 'touch' } as never);
    expect(c.onRender).toBeFalsy();
    motion.hover(true, { pointerType: 'mouse' } as never);
    for (let i = 0; i < 60; i++) frame(c, 1 / 60);
    expect(top.y).toBeLessThan(rest);
    expect(top.scale.x).toBeGreaterThan(1);
  });

  it('moves again after its tweens were stopped mid-way', () => {
    const m = meter(400, 0.2, 0);
    m.set(0.6);
    frame(m.view, 1 / 30);
    stopTweens(m.view);
    m.set(0.9);
    for (let i = 0; i < 60; i++) frame(m.view, 1 / 30);
    expect(widths(m.view).fill).toBeCloseTo(0.9, 2);
    const c = new Container();
    const top = c.addChild(new Container());
    const motion = pressSpring(c, { parts: [top], top, restY: 0, sink: 6 });
    motion.press(true);
    motion.press(false);
    frame(c, 1 / 60);
    stopTweens(c);
    motion.press(true);
    motion.press(false);
    for (let i = 0; i < 60; i++) frame(c, 1 / 60);
    expect(top.y).toBeCloseTo(0, 3);
  });
});
