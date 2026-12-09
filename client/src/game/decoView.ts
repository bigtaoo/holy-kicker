import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { wrapNear, type Vec } from './camera';
import { DECO, scatterDeco, type DecoKind } from './deco';
import { SOFT, easeLean, pushLean, windLean } from './sway';
import { THEME } from '../theme';

/** The corgi keeps its own grounds' darker prop tints (maps 2-5); the monk's grounds were lightened. */
const CORGI = THEME === 'corgi';

// Draws the scattered ground decorations from one sheet (tools/pack_deco.py), in a single
// container lying on the ground tile under every figure, so it adds one batch and no sorting.

export interface DecoFrame {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DecoSheet {
  frames: Map<string, Texture>;
}

/** How a stage scatters its props and tints its faint patches. */
export interface DecoStyle {
  /** Props by how often they appear and how big they are. */
  kinds: readonly DecoKind[];
  /** Props sit back a little so mobs and gems stay the brightest things on the ground. */
  tint: number;
  /** Flat decals sink further into the ground. */
  decal: Readonly<Record<string, { tint: number; alpha: number }>>;
  dark: { tint: number; alpha: number };
  light: { tint: number; alpha: number };
  /** Chance a grid cell gets a prop, when not DECO.fill. */
  fill?: number;
}

/** Chapter 1, the ruined temple's cold moss; tufts carry most of the variety. Each map's landmark
 * (`landmark: true`) is drawn on the monk's sheets only; a sheet without the frame leaves it out. */
export const TEMPLE_DECO: DecoStyle = {
  kinds: [
    { name: 'grass_tuft', weight: 5, size: 95 },
    { name: 'bush', weight: 2, size: 110 },
    { name: 'rocks', weight: 2, size: 105 },
    { name: 'dirt_patch', weight: 2, size: 190 },
    { name: 'stump', weight: 1, size: 105 },
    { name: 'gravestone', weight: 1, size: 100 },
    // the temple's own ruin: roof tiles shaken loose, a toppled lantern, steps to nowhere, its bell
    { name: 'broken_tiles', weight: 1, size: 115 },
    { name: 'stone_lantern', weight: 1, size: 130 },
    { name: 'steps', weight: 1, size: 150 },
    { name: 'fallen_bell', weight: 1, size: 140 },
  ],
  tint: 0xe4e8e4,
  decal: { dirt_patch: { tint: 0x9aa4a4, alpha: 0.6 } },
  // cold moss and moonlit grey, not the old yellow-green: the night is cold, the monk is warm
  dark: { tint: 0x203a30, alpha: 0.3 },
  light: { tint: 0xc8dcd0, alpha: 0.14 },
};

/** Chapter 2, the misty marsh: reeds most of all, puddles and lily pads lying flat in the mud,
 * and patches that lean to cold water green so the bog reads damp and misty. */
export const MARSH_DECO: DecoStyle = {
  kinds: [
    { name: 'reeds', weight: 5, size: 115 },
    { name: 'puddle', weight: 3, size: 200 },
    { name: 'lily', weight: 2, size: 120 },
    { name: 'mossrock', weight: 2, size: 110 },
    { name: 'log', weight: 1, size: 120 },
    { name: 'lantern', weight: 1, size: 110 },
    { name: 'stilt_shrine', weight: 1, size: 330, landmark: true },
  ],
  ...(CORGI
    ? {
        tint: 0xbcc8c4,
        decal: { puddle: { tint: 0x9aaaa6, alpha: 0.8 }, lily: { tint: 0xb4c4bc, alpha: 0.9 } },
        dark: { tint: 0x08140f, alpha: 0.4 },
        light: { tint: 0x9cc4b8, alpha: 0.14 },
      }
    : {
        tint: 0xdce4d8,
        decal: { puddle: { tint: 0xb8c4b8, alpha: 0.8 }, lily: { tint: 0xd0dcc8, alpha: 0.9 } },
        dark: { tint: 0x1e3418, alpha: 0.3 },
        light: { tint: 0xd8e8b0, alpha: 0.16 },
      }),
};

/** Chapter 3, the snow pass: snowy pines and rocks, bare shrubs, cairns, and ice lying flat;
 * the patches lean cold blue so the drifts read. */
export const SNOW_DECO: DecoStyle = {
  kinds: [
    { name: 'pine', weight: 4, size: 130 },
    { name: 'snowrock', weight: 3, size: 115 },
    { name: 'shrub', weight: 3, size: 110 },
    { name: 'ice', weight: 2, size: 190 },
    { name: 'stump', weight: 1, size: 100 },
    { name: 'cairn', weight: 1, size: 110 },
    { name: 'mountain_gate', weight: 1, size: 360, landmark: true },
  ],
  ...(CORGI
    ? {
        // the corgi's map 3 is a desert: its patches are sun and dune shade, not snow drifts
        tint: 0xd4ccc0,
        decal: { ice: { tint: 0xc0b4a4, alpha: 0.75 } },
        dark: { tint: 0x4a3420, alpha: 0.2 },
        light: { tint: 0xfff0d4, alpha: 0.16 },
      }
    : {
        tint: 0xdce4f0,
        decal: { ice: { tint: 0xb8c8e0, alpha: 0.75 } },
        dark: { tint: 0x2a3a58, alpha: 0.22 },
        light: { tint: 0xffffff, alpha: 0.2 },
      }),
};

/** Chapter 4, the ghost market at night: blue lantern posts, empty stalls, jars, crates and
 * incense burners on the flagstones, spirit money lying flat; the patches lean to a cold teal
 * so the lantern light seems to pool on the street. The props are tinted a warm grey: drawn blue,
 * they shared the teal ghosts' hue and outshone them on the stone, so the tint greys them back. */
export const GHOST_DECO: DecoStyle = {
  kinds: [
    { name: 'lantern_post', weight: 3, size: 140 },
    { name: 'papers', weight: 3, size: 150 },
    { name: 'jars', weight: 2, size: 110 },
    { name: 'crates', weight: 2, size: 115 },
    { name: 'stall', weight: 1, size: 150 },
    { name: 'burner', weight: 1, size: 105 },
    // the monk's street is busier: a few spirit papers blown loose between the props
    ...(CORGI ? [] : [{ name: 'papers', weight: 3, size: 85 }]),
    { name: 'effigy_stall', weight: 1, size: 330, landmark: true },
  ],
  ...(CORGI
    ? {
        tint: 0xb4aca4,
        decal: { papers: { tint: 0xa49c94, alpha: 0.7 } },
        dark: { tint: 0x080c18, alpha: 0.4 },
        light: { tint: 0x80d8e8, alpha: 0.14 },
      }
    : {
        tint: 0xd8d0c8,
        decal: { papers: { tint: 0xc8c0b4, alpha: 0.7 } },
        dark: { tint: 0x2a2018, alpha: 0.3 },
        light: { tint: 0x80d8e8, alpha: 0.1 },
        fill: 0.85,
      }),
};

/** Chapter 5, Demon Peak: braziers of violet fire, rock spikes, bones, broken stone pagodas and
 * glowing crystals on the cave rock; the light patches are slate, so the violet stays the
 * enemy attacks' colour. */
export const PEAK_DECO: DecoStyle = {
  kinds: [
    { name: 'spikes', weight: 3, size: 130 },
    { name: 'bones', weight: 3, size: 120 },
    { name: 'crystals', weight: 2, size: 110 },
    { name: 'brazier', weight: 2, size: 115 },
    { name: 'stupa', weight: 1, size: 150 },
    { name: 'broken_pagoda', weight: 1, size: 360, landmark: true },
  ],
  ...(CORGI
    ? {
        tint: 0xa8b4c4,
        decal: { bones: { tint: 0xa0a0b8, alpha: 0.85 }, brazier: { tint: 0xffffff, alpha: 1 }, crystals: { tint: 0xffffff, alpha: 1 } },
        dark: { tint: 0x06040e, alpha: 0.45 },
        light: { tint: 0x8a96b0, alpha: 0.1 },
      }
    : {
        tint: 0xd0d0d8,
        decal: { bones: { tint: 0xc8c4c8, alpha: 0.85 }, brazier: { tint: 0xffffff, alpha: 1 }, crystals: { tint: 0xffffff, alpha: 1 } },
        dark: { tint: 0x1a1210, alpha: 0.32 },
        light: { tint: 0xd0c0b0, alpha: 0.1 },
      }),
};

export function sliceDeco(frames: readonly DecoFrame[], sheet: Texture): DecoSheet {
  const out = new Map<string, Texture>();
  for (const f of frames) {
    out.set(f.name, new Texture({ source: sheet.source, frame: new Rectangle(f.x, f.y, f.w, f.h) }));
  }
  return { frames: out };
}

/** Camera travel between two rewraps of the props, world units. */
const REWRAP = 500;

/** Soft props this far from the camera (world units) are on screen or nearly, so they move. */
const SWAY_NEAR = 1300;

interface Soft {
  s: Sprite;
  give: number;
  lean: number;
}

/**
 * The stage's props and patches (patches only when `props` is false; kinds missing from the
 * sheet are left out); each keeps within half a field of the camera `cam`. Grass, reeds and
 * bushes sway in the wind and part round the hero at `hero()` (sway.ts).
 */
export function makeDeco(sheet: DecoSheet, props: boolean, style: DecoStyle, cam: Vec, hero?: () => Vec, tint = 0xffffff): Container {
  // A render group: its hundreds of props only move, so Pixi keeps their draw list, where in the
  // world's (rebuilt every frame by the y-sort) they would be collected again each frame.
  const view = new Container({ isRenderGroup: true });
  view.tint = tint;
  const home: { s: Sprite; x: number; y: number }[] = [];
  const soft: Soft[] = [];
  const kinds = style.kinds.filter((k) => props && sheet.frames.has(k.name));
  const patch = sheet.frames.get('patch');
  for (const d of scatterDeco(kinds, style.fill ? { ...DECO, fill: style.fill } : DECO)) {
    const tex = d.kind < 0 ? patch : sheet.frames.get(kinds[d.kind].name);
    if (!tex) continue;
    const s = new Sprite(tex);
    s.anchor.set(0.5);
    const k = d.size / Math.max(tex.width, tex.height);
    if (d.kind < 0) {
      const look = d.dark ? style.dark : style.light;
      // flattened so patches read as lying on the ground, not as round blobs
      s.scale.set(k * (d.flip ? 1.4 : 1.1), k * 0.75);
      s.tint = look.tint;
      s.alpha = look.alpha;
    } else {
      s.scale.set(d.flip ? -k : k, k);
      const give = SOFT[kinds[d.kind].name];
      if (give) {
        // stood on its foot, so it bends from there
        s.anchor.set(0.5, 1);
        d.y += (tex.height * k) / 2;
        soft.push({ s, give, lean: 0 });
      }
      const decal = style.decal[kinds[d.kind].name];
      s.tint = decal?.tint ?? style.tint;
      s.alpha = decal?.alpha ?? 1;
    }
    s.position.set(d.x, d.y);
    view.addChild(s);
    home.push({ s, x: d.x, y: d.y });
  }
  const period = DECO.field * 2;
  let at = '';
  let last = performance.now() / 1000;
  view.onRender = () => {
    const now = performance.now() / 1000;
    // a long gap (a hidden tab, the pause menu) springs nothing back in one jump
    const dt = Math.min(0.1, now - last);
    last = now;
    const key = `${Math.floor(cam.x / REWRAP)},${Math.floor(cam.y / REWRAP)}`;
    if (key !== at) {
      at = key;
      for (const h of home) h.s.position.set(wrapNear(h.x, cam.x, period), wrapNear(h.y, cam.y, period));
    }
    const h = hero?.();
    for (const f of soft) {
      const { x, y } = f.s.position;
      if (Math.abs(x - cam.x) > SWAY_NEAR || Math.abs(y - cam.y) > SWAY_NEAR) continue;
      f.lean = easeLean(f.lean, h ? pushLean(x, y, h.x, h.y) : 0, dt);
      // a negative shear leans the top to the right (Pixi's skew.x)
      f.s.skew.x = -(f.lean + windLean(now, x, y)) * f.give;
    }
  };
  return view;
}
