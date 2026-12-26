import { toFp } from './math/fixed';
import type { Body } from './state';
import { yardHalf } from './yard';

// What stands in a yard (docs/yard-design.md "Obstacles"): stones and ponds on a grid of cells. A plan
// (plans.ts) says where, in percent of the yard, so one plan fits both screens; terrainOf turns it into
// cells for the way finding (flow.ts) and into blocks for what bumps into them. Fixed by the plan, the
// screen and the mirror, so it is worked out once and is no part of the state.

/** The side of a cell. */
export const CELL = toFp(80);

/** What a cell holds: nothing, a pond (walkers go round, the rest crosses), or stone. */
export const FREE = 0;
export const WATER = 1;
export const STONE = 2;

export type PieceKind = 'wall' | 'pillar' | 'pond';

/** A piece of a plan: its middle in percent of the yard from the top left, its size in cells. */
export interface Piece {
  kind: PieceKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A piece where it stands in a yard: its middle and half its size. */
export interface Block {
  kind: PieceKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Terrain {
  readonly cols: number;
  readonly rows: number;
  /** FREE, WATER or STONE, row by row. */
  readonly cells: Uint8Array;
  readonly blocks: readonly Block[];
}

export function layTerrain(pieces: readonly Piece[], wide: boolean, mirror: boolean): Terrain {
  const half = yardHalf(wide);
  const cols = Math.trunc((half.w * 2) / CELL);
  const rows = Math.trunc((half.h * 2) / CELL);
  const cells = new Uint8Array(cols * rows);
  const blocks = pieces.map((p): Block => {
    const left = Math.trunc((cols * p.x + 50) / 100 - p.w / 2);
    const col = mirror ? cols - p.w - left : left;
    const row = Math.trunc((rows * p.y + 50) / 100 - p.h / 2);
    const fill = p.kind === 'pond' ? WATER : STONE;
    for (let r = Math.max(row, 0); r < Math.min(row + p.h, rows); r++)
      cells.fill(fill, r * cols + Math.max(col, 0), r * cols + Math.min(col + p.w, cols));
    const w = Math.trunc((p.w * CELL) / 2);
    const h = Math.trunc((p.h * CELL) / 2);
    return { kind: p.kind, x: col * CELL + w - half.w, y: row * CELL + h - half.h, w, h };
  });
  return { cols, rows, cells, blocks };
}

/** The cell (x, y) lies in, the nearest one for a point past the walls. */
export function cellAt(g: Terrain, x: number, y: number): number {
  const col = Math.min(Math.max(Math.floor(x / CELL + g.cols / 2), 0), g.cols - 1);
  const row = Math.min(Math.max(Math.floor(y / CELL + g.rows / 2), 0), g.rows - 1);
  return row * g.cols + col;
}

/** The middle of cell `i`. */
export const cellX = (g: Terrain, i: number): number => ((i % g.cols) * 2 + 1 - g.cols) * (CELL / 2);
export const cellY = (g: Terrain, i: number): number => (Math.trunc(i / g.cols) * 2 + 1 - g.rows) * (CELL / 2);

/** Whether a cell of kind `v` stops a body: stone stops all but a ghost, water only who walks. */
export const stops = (v: number, fly: boolean): boolean => (fly ? v === STONE : v !== FREE);

/** Whether (x, y) lies in stone, or for one who walks (`fly` false) in water. */
export function solidAt(g: Terrain, x: number, y: number, fly: boolean): boolean {
  return stops(g.cells[cellAt(g, x, y)], fly);
}

/** Moves `b`, `r` wide either side, out of every block that stops it. True if one did. */
export function keepOut(g: Terrain, b: Body, r: number, fly: boolean): boolean {
  let hit = false;
  // twice: out of one block may be into its neighbour
  for (let pass = 0; pass < 2; pass++) {
    let moved = false;
    for (const q of g.blocks) {
      if (fly && q.kind === 'pond') continue;
      const dx = b.x - q.x;
      const dy = b.y - q.y;
      const inX = q.w + r - Math.abs(dx);
      const inY = q.h + r - Math.abs(dy);
      if (inX <= 0 || inY <= 0) continue;
      if (inX < inY) b.x += dx < 0 ? -inX : inX;
      else b.y += dy < 0 ? -inY : inY;
      moved = true;
    }
    if (!moved) break;
    hit = true;
  }
  return hit;
}
