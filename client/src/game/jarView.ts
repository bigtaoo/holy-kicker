import { Sprite, type Container, type Texture } from 'pixi.js';
import { FP, type Jar } from '@hk/engine';
import { makeShadow } from './shadow';
import { STONE_ART } from './stonePlan';

// What breaks in a yard (docs/yard-design.md "Obstacles", engine systems/jars.ts): the map's own thing,
// a jar in the temple, a snow heap on the pass, sorted with the bodies at its foot, that shivers while
// a hero stands at it. Its shards are the event's (groundFx.ts).

/** Its picture's bottom lies this far under the point it stands on. */
const FOOT = 4;
/** Its shadow's half width and half height. */
const SHADOW = { rx: 32, ry: 13 };
/** How far a touched one shivers to each side, and how fast. */
const SHIVER = { by: 3, rate: 60 };

interface Drawn {
  view: Sprite;
  shadow: Sprite;
  x: number;
}

export class JarView {
  private drawn = new Map<Jar, Drawn>();
  private t = 0;

  constructor(private readonly world: Container, private readonly art: Texture | undefined, private readonly shadowTex: Texture) {}

  /** The jars standing this frame; a broken one is taken away. */
  draw(jars: readonly Jar[], full: number, tint: number, dt: number): void {
    this.t += dt;
    for (const [j, d] of this.drawn) {
      if (jars.includes(j)) continue;
      d.view.destroy();
      d.shadow.destroy();
      this.drawn.delete(j);
    }
    for (const j of jars) {
      let d = this.drawn.get(j);
      if (!d) {
        d = this.make(j, tint);
        this.drawn.set(j, d);
      }
      d.view.x = d.x + (j.hp < full ? Math.sin(this.t * SHIVER.rate) * SHIVER.by : 0);
    }
  }

  private make(j: Jar, tint: number): Drawn {
    const [x, y] = [j.x / FP, j.y / FP];
    const view = new Sprite(this.art);
    view.anchor.set(0.5, 1);
    view.scale.set(STONE_ART);
    view.position.set(x, y + FOOT);
    view.zIndex = y;
    view.tint = tint;
    const shadow = makeShadow(this.shadowTex, SHADOW.rx, SHADOW.ry);
    shadow.position.set(x, y);
    this.world.addChild(shadow, view);
    return { view, shadow, x };
  }
}
