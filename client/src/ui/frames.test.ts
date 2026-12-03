import { Graphics, Texture } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawFrame, FRAMES_PNG, framesReady, loadFrames, unloadFrames } from './frames';
import { COLORS, isFramed, panel } from './widgets';

afterEach(() => unloadFrames());

describe('frames', () => {
  it('draws nothing until the atlas is in', () => {
    const g = new Graphics();
    expect(framesReady()).toBe(false);
    expect(drawFrame(g, 'panel', 0, 0, 400, 300)).toBe(false);
    expect(g.bounds.width).toBe(0);
  });

  it('loads the atlas once and then draws a frame over the whole box', async () => {
    const load = vi.fn(async () => Texture.WHITE);
    await loadFrames(load);
    await loadFrames(load);
    expect(load).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledWith(FRAMES_PNG);
    expect(framesReady()).toBe(true);
    const g = new Graphics();
    expect(drawFrame(g, 'btn_saffron', -100, -40, 200, 80, { corner: 0.8, tint: 0xa0a0a0 })).toBe(true);
    expect(g.bounds.minX).toBeCloseTo(-100);
    expect(g.bounds.maxY).toBeCloseTo(40);
  });

  it('keeps the drawn look when the atlas fails to load', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await loadFrames(async () => {
      throw new Error('offline');
    });
    expect(framesReady()).toBe(false);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('frames the big panels only once the atlas is in, so callers know to skip their own rim', async () => {
    expect(isFramed(panel(400, 300))).toBe(false);
    await loadFrames(async () => Texture.WHITE);
    expect(isFramed(panel(400, 300))).toBe(true);
    // a frame by name for any fill; null keeps the drawn look
    expect(isFramed(panel(400, 300, 0x5a4216, 28, 'card_evolve'))).toBe(true);
    expect(isFramed(panel(400, 300, COLORS.panel, 28, null))).toBe(false);
    // a small inner box and a fill with no frame of its own keep the drawn look
    expect(isFramed(panel(400, 120, COLORS.panel, 22))).toBe(false);
    expect(isFramed(panel(400, 300, 0x5a4216))).toBe(false);
  });

  it('lets a framed panel take a tap anywhere in its box, though its frame is only textures', async () => {
    await loadFrames(async () => Texture.WHITE);
    const g = panel(400, 300, COLORS.panel, 28, 'card_spell');
    expect(isFramed(g)).toBe(true);
    for (const [x, y] of [[0, 0], [-190, 0], [0, 140], [150, -120]]) expect(g.containsPoint({ x, y })).toBe(true);
    expect(g.containsPoint({ x: 0, y: 200 })).toBe(false);
    // the invisible hit fill must not make the frame's slices clear (texture() takes the last fill's alpha)
    const slices = g.context.instructions.filter((i) => i.action === 'texture');
    expect(slices.length).toBe(9);
    for (const s of slices) expect((s.data as { alpha: number }).alpha).toBe(1);
  });
});
