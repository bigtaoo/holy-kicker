import { Container, Graphics } from 'pixi.js';
import { FP, type Jar } from '@hk/engine';
import { stoneLook, type StoneLook } from './stonePlan';

// The breakable jars of a yard (docs/yard-design.md "Obstacles", engine systems/jars.ts): a clay pot
// under a paper seal, sorted with the bodies at its foot, that shivers while a hero stands at it.
// Its shards are the event's (propFx). The maps' own things (stall, snow heap) come with the art of Y4.

const OUTLINE = 0x140c18;
/** A pot: its belly's half width, its height, the half widths of neck and lip, in world units. */
const POT = { belly: 32, tall: 66, neck: 16, lip: 21 };
const SEAL = 0xd9c79a;
/** How far a touched jar shivers to each side, and how fast. */
const SHIVER = { by: 3, rate: 60 };

interface Drawn {
  view: Graphics;
  x: number;
  hp: number;
}

export class JarView {
  private drawn = new Map<Jar, Drawn>();
  private readonly look: StoneLook;
  private t = 0;

  constructor(private readonly world: Container, map: number) {
    this.look = stoneLook(map);
  }

  /** The jars standing this frame; a broken one is taken away. */
  draw(jars: readonly Jar[], full: number, tint: number, dt: number): void {
    this.t += dt;
    for (const [j, d] of this.drawn) {
      if (jars.includes(j)) continue;
      d.view.destroy();
      this.drawn.delete(j);
    }
    for (const j of jars) {
      let d = this.drawn.get(j);
      if (!d) {
        d = { view: this.make(j, tint), x: j.x / FP, hp: j.hp };
        this.drawn.set(j, d);
      }
      d.view.x = d.x + (j.hp < full ? Math.sin(this.t * SHIVER.rate) * SHIVER.by : 0);
    }
  }

  private make(j: Jar, tint: number): Graphics {
    const { belly, tall, neck, lip } = POT;
    const g = new Graphics();
    g.ellipse(8, 0, belly + 4, 12).fill({ color: 0x000000, alpha: 0.3 });
    g.moveTo(-neck, -tall).quadraticCurveTo(-belly * 1.5, -tall * 0.55, -belly * 0.6, 0).lineTo(belly * 0.6, 0)
      .quadraticCurveTo(belly * 1.5, -tall * 0.55, neck, -tall).closePath().fill(this.look.face).stroke({ color: OUTLINE, width: 7 });
    g.roundRect(-lip, -tall - 10, 2 * lip, 14, 6).fill(this.look.cap).stroke({ color: OUTLINE, width: 6 });
    g.rect(-9, -tall * 0.72, 18, 26).fill(SEAL).stroke({ color: OUTLINE, width: 3 });
    g.position.set(j.x / FP, j.y / FP);
    g.zIndex = j.y / FP;
    g.tint = tint;
    this.world.addChild(g);
    return g;
  }
}
