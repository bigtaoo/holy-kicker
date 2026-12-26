import { FP, type Block } from '@hk/engine';

// The shapes of a yard's stones and ponds (engine obstacles.ts), in world units, without Pixi; stoneView.ts
// draws them. The view looks down at a slant, as at the walls: a stone shows its top, lifted by its height,
// and the face below it. It hides a body behind it only up to the waist, so the horde is read over it.

/** How high a stone stands: a stretch of wall, and a pillar or a big one on its base. */
export const TALL = { wall: 60, pillar: 78 } as const;
/** A stone's ground is a little wider than what is drawn, so a body at its edge does not stand in it. */
const IN = 6;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A stone's top and face, and the line its foot stands on. */
export interface StoneShape {
  top: Rect;
  face: Rect;
  foot: number;
}

export function stoneShape(b: Block): StoneShape {
  const r = blockRect(b, IN);
  const up = b.kind === 'pillar' ? TALL.pillar : TALL.wall;
  return {
    top: { ...r, y: r.y - up },
    face: { x: r.x, y: r.y + r.h - up, w: r.w, h: up },
    foot: r.y + r.h,
  };
}

/** The ground a block holds, `less` in from its edges. */
export function blockRect(b: Block, less = 0): Rect {
  return { x: (b.x - b.w) / FP + less, y: (b.y - b.h) / FP + less, w: (2 * b.w) / FP - 2 * less, h: (2 * b.h) / FP - 2 * less };
}

/** The seams between a wall's stones along its face or top: every `pitch`, none closer to an end than half of one. */
export function seams(from: number, long: number, pitch: number): number[] {
  const n = Math.round(long / pitch);
  return Array.from({ length: Math.max(n - 1, 0) }, (_, i) => from + ((i + 1) * long) / n);
}

/** A broad stone's top as laid slabs: the rows' height, and each row's seams, every other row's half a slab over. */
export function courses(r: Rect, pitch: number): { high: number; seams: number[] }[] {
  const n = Math.max(Math.round(r.h / pitch), 1);
  const slab = r.w / Math.max(Math.round(r.w / pitch), 1);
  return Array.from({ length: n }, (_, i) => {
    const own = seams(r.x, r.w, pitch);
    return { high: r.h / n, seams: i % 2 === 0 ? own : [r.x + slab / 2, ...own.map((x) => x + slab / 2)] };
  });
}

/** The colours of a map's stones and ponds: cold and neutral, never the horde's or the hero's (docs/art-direction.md). */
export interface StoneLook {
  top: number;
  face: number;
  cap: number;
  pond: number;
  deep: number;
  shine: number;
}

const LOOKS: readonly StoneLook[] = [
  { top: 0x878f9d, face: 0x5f6678, cap: 0xa9b0bc, pond: 0x3d6f86, deep: 0x2a4f66, shine: 0x9fd0dc },
  { top: 0x88948f, face: 0x525f61, cap: 0xa8b4ac, pond: 0x3b6a6c, deep: 0x274a50, shine: 0x8fc4bd },
  { top: 0xaab6c8, face: 0x66748c, cap: 0xe6eef6, pond: 0x8fb6d2, deep: 0x6d96b8, shine: 0xeaf6ff },
  { top: 0x8b8a9c, face: 0x524f66, cap: 0xaaa8b8, pond: 0x34506f, deep: 0x223750, shine: 0x86a8c8 },
  { top: 0x857f8e, face: 0x4a4556, cap: 0xa39dab, pond: 0x241f33, deep: 0x120f1c, shine: 0x5b5478 },
];

/** Map `map`'s (1 to 5). */
export const stoneLook = (map: number): StoneLook => LOOKS[(map - 1) % LOOKS.length];
