import { Container, Graphics } from 'pixi.js';
import type { Block, Terrain } from '@hk/engine';
import { SHADOW_Z } from './shadow';
import { blockRect, courses, seams, stoneLook, stoneShape, type Rect, type StoneLook } from './stonePlan';

// A yard's stones and ponds on the ground (docs/yard-design.md "Obstacles"; stonePlan.ts has the shapes):
// flat cold stone under the thick outline, sorted with the bodies at its foot, and ponds flat under them.
// Drawn once as a yard opens. The maps' own pieces (bells, stalls, rocks) come with the art of Y4.

const OUTLINE = 0x140c18;
const LINE = 8;
/** The corners' rounding, and a pond's. */
const ROUND = { stone: 14, pond: 70 };
/** A wall's stones are about this long. */
const PITCH = 120;
/** The hard shadow a stone throws to the lower right. */
const SHADE = { x: 26, y: 18, alpha: 0.3 };
/** A pond's bank, inside its edge. */
const BANK = 16;

export class StoneView {
  private readonly made: Container[] = [];

  constructor(private readonly world: Container, private readonly map: number) {}

  /** Draws the ground `g` in place of the last one, in the colours of night `tint`. */
  lay(g: Terrain | null, tint: number): void {
    for (const c of this.made) c.destroy();
    this.made.length = 0;
    if (!g) return;
    const look = stoneLook(this.map);
    const low = new Graphics();
    low.zIndex = SHADOW_Z - 0.45;
    this.add(low, tint);
    for (const b of g.blocks) {
      if (b.kind === 'pond') pond(low, blockRect(b), look);
      else {
        const s = stoneShape(b);
        shade(low, blockRect(b, 6));
        const stone = new Graphics();
        block(stone, b, look);
        stone.zIndex = s.foot;
        this.add(stone, tint);
      }
    }
  }

  private add(c: Container, tint: number): void {
    c.tint = tint;
    this.world.addChild(c);
    this.made.push(c);
  }
}

function shade(g: Graphics, r: Rect): void {
  g.roundRect(r.x + SHADE.x, r.y + SHADE.y, r.w, r.h, ROUND.stone).fill({ color: 0x000000, alpha: SHADE.alpha });
}

function block(g: Graphics, b: Block, look: StoneLook): void {
  const { top, face } = stoneShape(b);
  const line = { color: OUTLINE, width: LINE };
  g.roundRect(face.x, face.y - ROUND.stone, face.w, face.h + ROUND.stone, ROUND.stone).fill(look.face).stroke(line);
  g.roundRect(top.x, top.y, top.w, top.h, ROUND.stone).fill(look.top).stroke(line);
  // the lit edge at the top left, as on everything the hero passes
  g.roundRect(top.x + 10, top.y + 10, top.w - 20, 14, 7).fill(look.cap);
  if (b.kind === 'pillar') {
    g.circle(top.x + top.w / 2, top.y + top.h / 2 + 6, Math.min(top.w, top.h) * 0.27).stroke({ color: OUTLINE, width: LINE / 2,
      alpha: 0.45 });
    return;
  }
  const thin = { color: OUTLINE, width: LINE / 2, alpha: 0.45 };
  if (top.h >= 2 * PITCH) return slabs(g, top, face);
  if (top.w >= top.h) { for (const x of seams(top.x, top.w, PITCH)) g.moveTo(x, top.y + 28).lineTo(x, face.y + face.h - 6).stroke(thin); }
  else for (const y of seams(top.y, top.h, PITCH)) g.moveTo(top.x + 6, y).lineTo(top.x + top.w - 6, y).stroke(thin);
}

/** The big one's top in rows of slabs, and the seams of its face. */
function slabs(g: Graphics, top: Rect, face: Rect): void {
  const thin = { color: OUTLINE, width: LINE / 2, alpha: 0.45 };
  const rows = courses(top, PITCH);
  rows.forEach((row, i) => {
    const y = top.y + i * row.high;
    if (i > 0) g.moveTo(top.x + 6, y).lineTo(top.x + top.w - 6, y).stroke(thin);
    for (const x of row.seams) g.moveTo(x, y + (i > 0 ? 0 : 28)).lineTo(x, y + row.high).stroke(thin);
  });
  for (const x of rows[rows.length - 1].seams) g.moveTo(x, face.y).lineTo(x, face.y + face.h - 6).stroke(thin);
}

function pond(g: Graphics, r: Rect, look: StoneLook): void {
  g.roundRect(r.x, r.y, r.w, r.h, ROUND.pond).fill(look.pond).stroke({ color: OUTLINE, width: LINE });
  g.roundRect(r.x + BANK, r.y + BANK + 10, r.w - 2 * BANK, r.h - 2 * BANK - 10, ROUND.pond - BANK).fill(look.deep);
  const y = r.y + r.h * 0.36;
  g.roundRect(r.x + r.w * 0.24, y, r.w * 0.26, 8, 4).fill({ color: look.shine, alpha: 0.7 });
  g.roundRect(r.x + r.w * 0.5, y + 36, r.w * 0.18, 8, 4).fill({ color: look.shine, alpha: 0.5 });
}
