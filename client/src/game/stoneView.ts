import { Graphics, Sprite, type Container, type Texture } from 'pixi.js';
import type { Terrain } from '@hk/engine';
import { SHADOW_Z } from './shadow';
import { blockRect, STONE_ART, stonePicture, stoneShade } from './stonePlan';

// A yard's stones and ponds on the ground (docs/yard-design.md "Obstacles"; stonePlan.ts says where):
// the map's own pictures, a stone sorted with the bodies at its foot, a pond flat under all that walks,
// and the stones' hard shadow under them both. Laid once as a yard opens.

/** The stones' shadow: a soft-cornered dark box. */
const SHADE = { color: 0x0a0c1e, alpha: 0.35, round: 24 };

export class StoneView {
  private readonly made: Container[] = [];

  /** `art` is the map's sheet by picture. */
  constructor(private readonly world: Container, private readonly art: ReadonlyMap<string, Texture>) {}

  /** Lays the ground `g` in place of the last one, in the colours of night `tint`. */
  lay(g: Terrain | null, tint: number): void {
    for (const c of this.made) c.destroy();
    this.made.length = 0;
    if (!g) return;
    const shade = new Graphics();
    shade.zIndex = SHADOW_Z - 0.44;
    this.add(shade);
    for (const b of g.blocks) {
      const r = blockRect(b);
      const foot = r.y + r.h;
      const pic = new Sprite(this.art.get(stonePicture(b) ?? ''));
      pic.anchor.set(0, 1);
      pic.scale.set(STONE_ART);
      pic.position.set(r.x, foot);
      pic.tint = tint;
      pic.zIndex = b.kind === 'pond' ? SHADOW_Z - 0.45 : foot;
      this.add(pic);
      if (b.kind === 'pond') continue;
      const s = stoneShade(r);
      shade.roundRect(s.x, s.y, s.w, s.h, SHADE.round).fill({ color: SHADE.color, alpha: SHADE.alpha });
    }
  }

  private add(c: Container): void {
    this.world.addChild(c);
    this.made.push(c);
  }
}
