import { CanvasSource, DOMAdapter, Rectangle, Texture } from 'pixi.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { installHeadless } from '../testkit/headless';
import type { Art } from './artTypes';
import { freeRig, previewRig, wornRig } from './dyedRig';
import type { TaoAsset } from './tao/TaoActor';

/** A one-image rig whose part is robe (robes.json's torso), on a canvas atlas of `w` x `h`. */
function rig(w = 8, h = 8, resource = true): TaoAsset {
  const source = resource ? new CanvasSource({ resource: DOMAdapter.get().createCanvas(w, h) }) : new CanvasSource({ width: w, height: h });
  if (!resource) (source as { resource: unknown }).resource = undefined;
  const torso = { x: 0, y: 0, w: 4, h: 4 };
  const skeleton = { images: { torso } } as unknown as TaoAsset['skeleton'];
  return { skeleton, textures: new Map([['torso', new Texture({ source, frame: new Rectangle(0, 0, 4, 4) })]]) };
}

function art(hero: TaoAsset): Art {
  return { hero, monks: {} } as unknown as Art;
}

beforeAll(() => installHeadless());

describe('a monk rig in a robe dye', () => {
  it('is his own rig without a dye or with a dye the table does not draw', () => {
    const a = art(rig());
    expect(wornRig(a, 'kicker', null)).toBe(a.hero);
    expect(wornRig(a, 'kicker', 'plaid')).toBe(a.hero);
    expect(previewRig(a, 'kicker', null)).toBe(a.hero);
  });

  it('is made once per monk and dye from his atlas, sliced with his skeleton', () => {
    const a = art(rig());
    const dyed = wornRig(a, 'kicker', 'gold');
    expect(dyed).not.toBe(a.hero);
    expect(dyed.skeleton).toBe(a.hero.skeleton);
    expect(dyed.textures.get('torso')!.source).not.toBe(a.hero.textures.get('torso')!.source);
    expect(wornRig(a, 'kicker', 'gold')).toBe(dyed);
    expect(wornRig(a, 'kicker', 'ochre')).not.toBe(dyed);
  });

  it('falls back to his own colours when the atlas is not in yet', () => {
    const late = art(rig(1, 1));
    expect(wornRig(late, 'kicker', 'gold')).toBe(late.hero);
    const unread = art(rig(8, 8, false));
    expect(previewRig(unread, 'kicker', 'gold')).toBe(unread.hero);
  });

  it('frees a preview rig but never his own', () => {
    const a = art(rig());
    const preview = previewRig(a, 'kicker', 'crimson');
    expect(preview).not.toBe(a.hero);
    const tex = preview.textures.get('torso')!;
    freeRig(a, 'kicker', preview);
    expect(tex.destroyed).toBe(true);
    freeRig(a, 'kicker', a.hero);
    expect(a.hero.textures.get('torso')!.destroyed).toBe(false);
  });
});
