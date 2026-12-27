import { Container, Graphics, Sprite, TilingSprite, type Texture } from 'pixi.js';
import { YARD_SIDES } from '@hk/engine';
import { outside } from './arenaView';
import type { YardArt } from './artTypes';
import type { Field } from './arenaWalls';
import { FRONT_H, SIDE_W, STEP, YARD_ART, yardPlan, type Mouth, type Prop } from './yardPlan';
import type { YardSet } from './yardSets';

// Draws a yard's walls and gates (yardPlan.ts says where) from its map's art (yardSets.ts): a
// wall under its coping, gatehouses in the top wall, lantern posts at the other gates. A side the horde
// comes from burns ghost fire in its lanterns and pours violet mist through its gates over the ground.
// Everything is made once; a frame sets the sides' alphas and drifts the mist and the flames.

const LIGHT = 0x8f78ea;
const LIGHT_HEART = 0xd6ccff;
/** A door's light: warm, the hero's (docs/art-direction.md). */
const DOOR_LIGHT = 0xf2ab34;
const DOOR_HEART = 0xfff0c4;
/** The dark in an archway, behind its light. */
const HOLLOW = 0x0a0c14;
const SHADE = 0x0b0d14;
/** The wall's hard shadow on the yard's ground. */
const SHADE_W = 26;
/** The opening's share of the mist's picture (MIST_OPEN in tools/yard_walls.py), and how far it reaches into the yard. */
const MIST = { open: 0.6, reach: 300 };
/** The mist's slow swell and the flames' flicker, in radians a second. */
const SWELL = 1.6;
const FLICKER = 9;
/** A window's flame, in world units; a low window's is smaller. */
const FLAME_H = 46;

export class YardWalls {
  readonly view = new Container();
  /** Each side's light: the mist and glow under the walls, the flames in the lanterns over them. */
  private readonly low = YARD_SIDES.map(() => new Container());
  private readonly high = YARD_SIDES.map(() => new Container());
  /** The doors' light, in the top wall's archways under its stone. */
  private readonly doors = new Container();
  private readonly mists: Sprite[] = [];
  private readonly flames: Sprite[] = [];
  private time = 0;

  constructor(f: Field, private readonly art: YardArt) {
    const plan = yardPlan(f);
    const shade = new Graphics();
    // the light falls from the top left: the top and the left wall shade the yard's edge
    shade.rect(-f.w, -f.h, 2 * f.w, SHADE_W).rect(-f.w, -f.h + SHADE_W, SHADE_W, 2 * f.h - SHADE_W).fill({ color: SHADE, alpha: 0.3 });
    const hollows = new Graphics();
    this.view.addChild(outside(f), shade, hollows, ...this.low, this.doors);
    for (const m of plan.mouths) this.mouth(f, m);
    // the top wall, the side walls over its foot, the bottom wall over theirs
    for (const w of plan.fronts) if (w.y < 0) this.tile(art.front, w.x, w.y, w.w, FRONT_H);
    for (const w of plan.flanks) this.tile(art.side, w.x, w.y, SIDE_W, w.h);
    for (const w of plan.fronts) if (w.y > 0) this.tile(art.front, w.x, w.y, w.w, FRONT_H);
    for (const p of plan.props) {
      if (p.kind === 'gate') opening(hollows, this.art.set, p, HOLLOW, 1);
      this.prop(p);
    }
    this.view.addChild(...this.high);
  }

  /** Side `side`'s light at `level`, 0 to 1. */
  light(side: number, level: number): void {
    this.low[side].alpha = level;
    this.high[side].alpha = level;
  }

  /** A door's warm light in the top wall's archway at (x, y), on the field's edge, and over the ground before it; dark until shown. */
  door(x: number, y: number): Container {
    const at = new Container();
    const g = new Graphics();
    opening(g, this.art.set, { x: 0, y: STEP }, DOOR_LIGHT, 1);
    at.addChild(g, ...this.archLight(DOOR_LIGHT, DOOR_HEART));
    at.position.set(x, y);
    at.alpha = 0;
    this.doors.addChild(at);
    return at;
  }

  /** The mist and the flames `dt` seconds on. */
  drift(dt: number): void {
    this.time += dt;
    for (let i = 0; i < this.mists.length; i++) {
      const s = this.mists[i];
      // the two layers at a gate swell against each other
      const swell = 1 + 0.08 * Math.sin(this.time * SWELL + i * Math.PI + (i >> 1) * 0.9);
      s.scale.y = (MIST.reach * (i % 2 ? 0.6 : 1) * swell) / s.texture.height;
    }
    for (let i = 0; i < this.flames.length; i++) {
      const s = this.flames[i];
      s.scale.y = s.scale.x * (1.02 + 0.1 * Math.sin(this.time * FLICKER + i * 2.1));
    }
  }

  private tile(texture: Texture, x: number, y: number, width: number, height: number): void {
    const s = new TilingSprite({ texture, width, height });
    s.tileScale.set(YARD_ART);
    // laid from the world's grid, so the stretches either side of a gate line up
    if (texture === this.art.front) s.tilePosition.x = -x;
    else s.tilePosition.y = -y;
    s.position.set(x, y);
    this.view.addChild(s);
  }

  private prop(p: Prop): void {
    const { gate, lamp, window } = this.art.set;
    const s = new Sprite(this.art.props.get(p.kind));
    s.anchor.set(0.5, 1);
    s.position.set(p.x, p.y);
    const size = p.kind === 'gate' ? gate : lamp;
    s.setSize(size.w, size.h);
    this.view.addChild(s);
    if (p.side < 0) return;
    if (p.kind === 'gate') {
      const g = new Graphics();
      opening(g, this.art.set, p, LIGHT, 0.75);
      this.low[p.side].addChild(g);
      return;
    }
    const x = p.x + window.x;
    const y = p.y - window.up;
    const glow = new Graphics().rect(x - window.w, y - window.h, 2 * window.w, 2 * window.h).fill({ color: LIGHT, alpha: 0.55 });
    const flame = new Sprite(this.art.props.get('flame'));
    flame.anchor.set(0.5, 1);
    flame.position.set(x, y + window.h - 2);
    flame.scale.set(Math.min(FLAME_H, 1.8 * window.h) / flame.texture.height);
    this.flames.push(flame);
    this.high[p.side].addChild(glow, flame);
  }

  /** The light in a gate's opening and the mist it pours into the yard. */
  private mouth(f: Field, m: Mouth): void {
    const at = new Container();
    at.position.set(m.x, m.y);
    at.rotation = m.turn;
    // an archway is narrower than the other gates' openings, and brightest at its foot; elsewhere the
    // light runs back through the wall. The walls, posts and gatehouses stand over its spread.
    const top = m.turn === 0;
    if (top) at.addChild(...this.archLight(LIGHT, LIGHT_HEART));
    else {
      at.addChild(this.mist(f.open, -(Math.abs(m.turn) === Math.PI ? FRONT_H : SIDE_W) * 1.2, LIGHT, 1),
        ...this.pour(f.open, LIGHT, LIGHT_HEART));
    }
    this.low[m.side].addChild(at);
  }

  /** The light through an archway, brightest at its foot, and what it pours out. */
  private archLight(tint: number, heart: number): Sprite[] {
    const { arch, gate } = this.art.set;
    const open = 2 * arch.half * gate.w;
    return [this.mist(open, -arch.h * gate.h, heart, 0.8), ...this.pour(open, tint, heart)];
  }

  /** The two layers of mist over the ground before an opening `open` wide. */
  private pour(open: number, tint: number, heart: number): Sprite[] {
    const deep = this.mist(open, MIST.reach, tint, 1);
    const near = this.mist(open, MIST.reach * 0.6, heart, 0.55);
    near.scale.x *= -0.86;
    this.mists.push(deep, near);
    return [deep, near];
  }

  /** The light from a threshold `open` wide, `reach` far (negative: up the picture, through the wall). */
  private mist(open: number, reach: number, tint: number, alpha: number): Sprite {
    const s = new Sprite(this.art.mist);
    s.anchor.set(0.5, 0);
    s.tint = tint;
    s.alpha = alpha;
    s.scale.set(open / MIST.open / s.texture.width, reach / s.texture.height);
    return s;
  }
}

/** The opening of the gatehouse `p` stands for, filled: under an arch, or square under a beam. */
function opening(g: Graphics, { arch, gate }: YardSet, p: { x: number; y: number }, color: number, alpha: number): void {
  const x = p.x + arch.x * gate.w;
  const r = arch.half * gate.w + 3;
  const top = p.y - arch.h * gate.h;
  g.moveTo(x - r, p.y - 4);
  if (arch.round) g.lineTo(x - r, top + r).arc(x, top + r, r, Math.PI, 0);
  else g.lineTo(x - r, top).lineTo(x + r, top);
  g.lineTo(x + r, p.y - 4).closePath().fill({ color, alpha });
}
