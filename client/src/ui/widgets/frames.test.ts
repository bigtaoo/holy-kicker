import { Graphics, Texture } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawFrame, FRAMES_PNG, framesReady, GRAIN_PNG, grainColor, loadFrames, unloadFrames } from './frames';
import { COLORS } from './colors';
import { isFramed, panel } from './panel';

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
    // the atlas and the grain, once each
    expect(load).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledWith(FRAMES_PNG);
    expect(load).toHaveBeenCalledWith(GRAIN_PNG);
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
    const g = panel(400, 300, COLORS.panel, 28, 'card_evolve');
    expect(isFramed(g)).toBe(true);
    for (const [x, y] of [[0, 0], [-190, 0], [0, 140], [150, -120]]) expect(g.containsPoint({ x, y })).toBe(true);
    expect(g.containsPoint({ x: 0, y: 200 })).toBe(false);
    // the invisible hit fill must not make the frame's slices clear (texture() takes the last fill's alpha)
    const slices = g.context.instructions.filter((i) => i.action === 'texture');
    expect(slices.length).toBe(9);
    for (const s of slices) expect((s.data as { alpha: number }).alpha).toBe(1);
  });

  it('lays a tinted grain inside a panel or card frame, but not inside a button', async () => {
    await loadFrames(async () => Texture.WHITE);
    const fills = (g: Graphics) => g.context.instructions.filter((i) => i.action === 'fill');
    const card = new Graphics();
    drawFrame(card, 'card_evolve', -200, -100, 400, 200);
    const [grain] = fills(card);
    expect(grain).toBeDefined();
    const style = grain.data.style as { color: number; texture: Texture };
    expect(style.texture).toBe(Texture.WHITE);
    // the grain's mean brings the card back to its painted colour
    expect(style.color).toBe(grainColor(0x6b1c14, 0xffffff, 0.939));
    const button = new Graphics();
    drawFrame(button, 'btn_saffron', -100, -40, 200, 80);
    expect(fills(button)).toHaveLength(0);
  });

  it('keeps the frames when only the grain fails to load', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await loadFrames(async (png) => {
      if (png === GRAIN_PNG) throw new Error('offline');
      return Texture.WHITE;
    });
    expect(framesReady()).toBe(true);
    const g = new Graphics();
    expect(drawFrame(g, 'panel', -200, -150, 400, 300)).toBe(true);
    expect(g.context.instructions.filter((i) => i.action === 'fill')).toHaveLength(0);
    error.mockRestore();
  });

  it('brightens the fill by the grain mean and darkens it by the tint, per channel', () => {
    expect(grainColor(0x808080, 0xffffff, 0.5)).toBe(0xffffff);
    expect(grainColor(0x404040, 0xffffff, 0.5)).toBe(0x808080);
    expect(grainColor(0x404040, 0x808080, 0.5)).toBe(0x404040);
    expect(grainColor(0x102030, 0xffffff, 1)).toBe(0x102030);
  });
});
