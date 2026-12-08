import type { MonkId } from '@hk/engine';
import { CanvasSource, DOMAdapter, Texture } from 'pixi.js';
import { THEME } from '../theme';
import { monkRig, type Art } from './artTypes';
import { dyeAtlas, dyeColours, robeRects, robeRule } from './robeDye';
import { sliceAtlas, type TaoAsset } from './tao/TaoActor';

// A monk's rig in a robe dye (meta/dyes.ts): his loaded atlas drawn on a canvas, the robe recoloured
// there (robeDye.ts) and sliced with his own skeleton. Made at once from the atlas in memory, no
// load. The worn dyes' rigs stay for the session (one atlas each, made when first worn); a preview's
// rig is its caller's to free. Where a canvas cannot be read back (a host without getImageData),
// or the atlas is not in yet (a late load's placeholder), the monk plays in his own colours.

const worn = new WeakMap<Art, Map<string, TaoAsset>>();

/** The rig a run or the lobby plays monk `monk` with, in dye `dye` (a dye id; null for his own colours). */
export function wornRig(art: Art, monk: MonkId, dye: string | null): TaoAsset {
  const own = monkRig(art, monk);
  // the corgi's art is no robe (robes.json reads the monks' atlases)
  if (!dye || THEME === 'corgi') return own;
  let rigs = worn.get(art);
  if (!rigs) worn.set(art, (rigs = new Map()));
  const key = `${monk}:${dye}`;
  let rig = rigs.get(key);
  if (!rig) {
    rig = dyeRig(own, monk, dye) ?? own;
    rigs.set(key, rig);
  }
  return rig;
}

/** A rig of monk `monk` in dye `dye` for a preview (the dye shop's): the caller frees it (freeRig); his own rig if it cannot be dyed. */
export function previewRig(art: Art, monk: MonkId, dye: string | null): TaoAsset {
  const own = monkRig(art, monk);
  return (dye && THEME !== 'corgi' && dyeRig(own, monk, dye)) || own;
}

/** Lets a preview's rig go; his own rig (previewRig's fallback) is left alone. */
export function freeRig(art: Art, monk: MonkId, rig: TaoAsset): void {
  if (rig === monkRig(art, monk)) return;
  const first = rig.textures.values().next().value;
  first?.source.destroy();
  for (const tex of rig.textures.values()) tex.destroy();
}

function dyeRig(own: TaoAsset, monk: MonkId, dye: string): TaoAsset | null {
  const rule = robeRule(monk);
  const colours = dyeColours(dye);
  const first = own.textures.values().next().value;
  const source = first?.source;
  const image = source?.resource as CanvasImageSource | undefined;
  if (!rule || !colours || !source || !image || source.pixelWidth < 2) return null;
  try {
    const w = source.pixelWidth;
    const h = source.pixelHeight;
    const canvas = DOMAdapter.get().createCanvas(w, h);
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null;
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h);
    dyeAtlas(data.data, w, robeRects(own.skeleton.images, rule), rule, colours[0], colours[1]);
    ctx.putImageData(data, 0, 0);
    // a source of its own, out of Pixi's texture cache, so freeRig lets it all go
    const atlas = new Texture({ source: new CanvasSource({ resource: canvas, autoGenerateMipmaps: true }) });
    return sliceAtlas(own.skeleton, atlas);
  } catch {
    return null;
  }
}
