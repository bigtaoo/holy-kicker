import { Graphics } from 'pixi.js';
import { mixColor, TEMPLE } from '../widgets/palette';

// The landscape lobby's stage as a bay of the hall (docs/art-direction.md section 6): the courtyard
// painting is portrait, mirrored past both its edges, and its mirror lines fall on the props by the
// picture's sides (the stone lantern, the incense burner), which met their mirror images there and
// stood cut off under the top bar. A lacquer pillar on each mirror line, on a stone plinth and under a
// bracket that carries the top bar's beam, frames the bay, so the props stand behind its posts.

/** A pillar's width, its plinth's and its bracket's, in UI units. */
const PILLAR_W = 64;
const PLINTH = { w: 104, h: 48 };
const BRACKET = { w: 150, h: 54 };
const LINE = 5;
const STONE = mixColor(TEMPLE.night, 0x8a8aa8, 0.55);

/**
 * The two posts at x = `left` and `right` (the mirror lines), from `top` (the top bar's foot) to
 * `bottom` (the tab bar's top).
 */
export function stagePillars(left: number, right: number, top: number, bottom: number): Graphics {
  const g = new Graphics();
  for (const x of [left, right]) {
    const x0 = x - PILLAR_W / 2;
    // the post: lacquer with its shaded side away from the stage's middle, a gold ring under the bracket
    g.rect(x0, top, PILLAR_W, bottom - top).fill(TEMPLE.lacquer);
    const shadeX = x < (left + right) / 2 ? x0 : x0 + PILLAR_W * 0.62;
    g.rect(shadeX, top, PILLAR_W * 0.38, bottom - top).fill(TEMPLE.lacquerDeep);
    g.rect(x0 + PILLAR_W * 0.2, top, 7, bottom - top).fill({ color: TEMPLE.lacquerLit, alpha: 0.7 });
    g.rect(x0, top, PILLAR_W, bottom - top).stroke({ color: TEMPLE.outline, width: LINE });
    g.rect(x0 - 4, top + BRACKET.h + 10, PILLAR_W + 8, 12).fill(TEMPLE.goldLeaf).stroke({ color: TEMPLE.outline, width: 4 });
    // the bracket: a flared block carrying the beam
    const bw = BRACKET.w;
    g.poly([x - bw / 2, top, x + bw / 2, top, x + PILLAR_W / 2 + 10, top + BRACKET.h, x - PILLAR_W / 2 - 10, top + BRACKET.h])
      .fill(TEMPLE.lacquerDeep).stroke({ color: TEMPLE.outline, width: LINE, join: 'round' });
    g.rect(x - bw / 2 + 12, top + 6, bw - 24, 8).fill({ color: TEMPLE.goldLeaf, alpha: 0.85 });
    // the plinth: a flat stone block with its cel shadow
    const py = bottom - PLINTH.h;
    g.roundRect(x - PLINTH.w / 2, py, PLINTH.w, PLINTH.h + 20, 10).fill(STONE).stroke({ color: TEMPLE.outline, width: LINE });
    g.rect(x - PLINTH.w / 2 + 4, py + PLINTH.h * 0.55, PLINTH.w - 8, PLINTH.h * 0.45).fill(mixColor(STONE, TEMPLE.outline, 0.3));
  }
  return g;
}
