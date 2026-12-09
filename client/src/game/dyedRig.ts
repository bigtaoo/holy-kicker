import type { MonkId } from '@hk/engine';
import { CanvasSource, DOMAdapter, Texture } from 'pixi.js';
import { THEME } from '../theme';
import { monkRig, type Art } from './artTypes';
import { dyeAtlas, dyeColours, robeRects, robeRule } from './robeDye';
import { sliceAtlas, type TaoAsset } from './tao/TaoActor';

// A monk's rig in a robe dye (meta/dyes.ts): his loaded atlas drawn on a canvas, the robe recoloured
// there (robeDye.ts) and sliced with his own skeleton. Made at once from the atlas in memory, no
// load. The worn dyes' rigs stay for the session (one atlas each, made when first worn), kept per
// base rig and dye; a preview's rig is its caller's to free. Until the monk's own rig is in (a bought
// monk's art pack still loading, which leaves the kicker standing in) or its atlas is (a late load's
// placeholder), he plays undyed and nothing is kept, so the next call dyes the right art. Where a
// canvas cannot be read back (a host without getImageData), he plays in his own colours for good.

const worn = new WeakMap<TaoAsset, Map<string, TaoAsset>>();

/** The rig a run or the lobby plays monk `monk` with, in dye `dye` (a dye id; null for his own colours). */
export function wornRig(art: Art, monk: MonkId, dye: string | null): TaoAsset {
  const own = monkRig(art, monk);
  // the corgi's art is no robe (robes.json reads the monks' atlases)
  if (!dye || THEME === 'corgi') return own;
  const base = baseRig(art, monk);
  if (!base) return own;
  let rigs = worn.get(base);
  if (!rigs) worn.set(base, rigs = new Map<string, TaoAsset>());
  let rig = rigs.get(dye);
  if (!rig) {
    const made = dyeRig(base, monk, dye);
    if (made === 'later') return own;
    rig = made ?? own;
    rigs.set(dye, rig);
  }
  return rig;
}

/** Monk `monk`'s own rig, or null while it is not loaded (monkRig would hand back the kicker's). */
function baseRig(art: Art, monk: MonkId): TaoAsset | null {
  return monk === 'kicker' ? art.hero : art.monks[monk] ?? null;
}

/** A rig of monk `monk` in dye `dye` for a preview (the dye shop's): the caller frees it (freeRig); his own rig if it cannot be dyed. */
export function previewRig(art: Art, monk: MonkId, dye: string | null): TaoAsset {
  const own = monkRig(art, monk);
  const base = dye && THEME !== 'corgi' ? baseRig(art, monk) : null;
  const made = base && dyeRig(base, monk, dye!);
  return made && made !== 'later' ? made : own;
}

/** Lets a preview's rig go; a loaded rig (previewRig's fallback, the kicker's while his own was loading) is left alone. */
export function freeRig(art: Art, rig: TaoAsset): void {
  if (rig === art.hero || Object.values(art.monks).includes(rig)) return;
  const first = rig.textures.values().next().value;
  first?.source.destroy();
  for (const tex of rig.textures.values()) tex.destroy();
}

/** `own` dyed; null where it cannot be (no rule or colours, an unreadable canvas), 'later' while its atlas is not in. */
function dyeRig(own: TaoAsset, monk: MonkId, dye: string): TaoAsset | null | 'later' {
  const rule = robeRule(monk);
  const colours = dyeColours(dye);
  const first = own.textures.values().next().value;
  const source = first?.source;
  const image = source?.resource as CanvasImageSource | undefined;
  if (!rule || !colours) return null;
  if (!source || !image || source.pixelWidth < 2) return 'later';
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
