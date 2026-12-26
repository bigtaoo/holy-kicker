import { FP, type Block } from '@hk/engine';
import { CELL } from '@hk/engine/terrain';

// Where a yard's stones and ponds are drawn (engine obstacles.ts), in world units, without Pixi; stoneView.ts
// draws them. The view looks down at a slant, as at the walls: a stone's picture is as wide as the ground it
// holds and as tall as that ground is deep, plus the height it stands. It hides a body behind it only up to
// the waist, so the horde is read over it.

/** World units a texel of the obstacles' pictures covers (tools/yard_obstacles.py). */
export const STONE_ART = 0.8;

/** A piece's picture in its map's sheet (tools/pack_yard.py), by its size in cells: every make of the engine's plans.ts has one. */
const PICTURE: Readonly<Record<string, string>> = {
  '2x2': 'pillar',
  '5x4': 'block',
  '6x2': 'wall_x',
  '2x5': 'wall_y',
  '4x3': 'pond_s',
  '8x4': 'pond_l',
  '3x6': 'pond_y',
};

export function stonePicture(b: Block): string | undefined {
  return PICTURE[`${(2 * b.w) / CELL}x${(2 * b.h) / CELL}`];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The ground a block holds. */
export function blockRect(b: Block): Rect {
  return { x: (b.x - b.w) / FP, y: (b.y - b.h) / FP, w: (2 * b.w) / FP, h: (2 * b.h) / FP };
}

/** The hard shadow of a stone that holds the ground `r`: a little out from its foot to the lower right. */
export function stoneShade(r: Rect): Rect {
  return { x: r.x - 4, y: r.y + 20, w: r.w + 14, h: r.h - 8 };
}
