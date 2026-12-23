import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { YARD_SIDES, type Yard } from '@hk/engine';
import { multiplyTint, nightTint } from './actLook';
import { FAR, gateGlow, outside, stoneWalls } from './arenaView';
import { POST, WALL, inSideWall, yardField, type Field } from './arenaWalls';
import type { Vec } from './camera';
import { SHADOW_Z } from './shadow';
import { clampView, gateLevel, yardDim, yardTint, type Bounds } from './yardLook';

// A yard on the ground (the yard prototype, engine yard.ts): the arena's walls and pillars with
// three gates a side, a cold light at the gates the horde comes through, the ground's tint by yard and
// the short dark while the hero changes yards. Everything is drawn once; a frame only sets alphas.

const LIGHT = 0x9a86e8;
const LIGHT_HEART = 0xd6ccff;
/** How far a lit gate's light reaches into the yard, and how much wider than the gate it ends. */
const SPILL = 200;
const SPILL_SPREAD = 36;
/** The gates' light eases to a new level over about this many seconds. */
const LIGHT_EASE = 0.08;
/** What the view shows past the walls' outer edge: the pillars' overhang and a strip of the dark. */
const PAST_WALL = (POST - WALL) / 2 + 26;
/** More above the top wall, where the HUD's rows lie over the field: a phone's stack them higher than a wide screen's. */
const HUD_ROOM = { tall: 230, wide: 90 };
/**
 * Seconds the camera stays on the hero as a yard changes: his step to its entrance is drawn between two
 * ticks, so one frame's cut would land on the way.
 */
const CUT = 0.1;
/** The dark lies over everything in the world. */
const DIM_Z = 1e9;

/** One side's gates burning at full: the arena's glow, a bright threshold and a fan of light on the ground. */
function sideLight(f: Field, side: number): Graphics {
  const gates = f.gates.filter((_, i) => Math.floor((i * YARD_SIDES.length) / f.gates.length) === side);
  const g = gateGlow(f, gates);
  const half = f.open / 2;
  for (const at of gates) {
    const flank = inSideWall(f, at);
    // from a point `along` the wall and `into` the yard to the world
    const p = (along: number, into: number): [number, number] =>
      flank ? [at.x - Math.sign(at.x) * into, at.y + along] : [at.x + along, at.y - Math.sign(at.y) * into];
    // the fan fades out in steps
    for (const [k, alpha] of [[1, 0.2], [0.7, 0.24], [0.42, 0.32]] as const) {
      const far = half + SPILL_SPREAD * k;
      g.poly([...p(-half, 0), ...p(half, 0), ...p(far, SPILL * k), ...p(-far, SPILL * k)]).fill({ color: LIGHT, alpha });
    }
    // the threshold: the whole opening across the wall alight
    g.poly([...p(-half, -WALL), ...p(half, -WALL), ...p(half, 0), ...p(-half, 0)]).fill({ color: LIGHT, alpha: 0.8 });
    g.poly([...p(-half, -10), ...p(half, -10), ...p(half, 8), ...p(-half, 8)]).fill({ color: LIGHT_HEART, alpha: 0.95 });
  }
  return g;
}

export class YardView {
  private readonly lights: readonly Graphics[];
  private readonly dark = new Sprite(Texture.WHITE);
  private readonly bounds: Bounds;
  private n: number;
  /** Seconds since the yard last changed; a run opens on its first with no dark. */
  private since = Infinity;

  /** `ground` is the stage's, tinted by yard under its chapter's night. */
  constructor(world: Container, private readonly ground: Container, private readonly chapter: number, wide: boolean, y: Yard) {
    const f = yardField(wide);
    const [x, y0] = [f.w + WALL + PAST_WALL, f.h + WALL + PAST_WALL];
    this.bounds = { left: -x, right: x, top: -y0 - (wide ? HUD_ROOM.wide : HUD_ROOM.tall), bottom: y0 };
    this.lights = YARD_SIDES.map((_, side) => sideLight(f, side));
    this.lights.forEach((l, side) => (l.alpha = gateLevel(y, side, 1)));
    const walls = new Container();
    walls.addChild(outside(f), ...this.lights, stoneWalls(f));
    walls.zIndex = SHADOW_Z - 0.5;
    this.dark.anchor.set(0.5);
    this.dark.setSize(2 * FAR, 2 * FAR);
    this.dark.tint = 0x05060a;
    this.dark.visible = false;
    this.dark.zIndex = DIM_Z;
    world.addChild(walls, this.dark);
    this.n = y.n;
    this.tint();
  }

  /**
   * This frame's light and dark, `alpha` of the way through the last tick; true while the camera stays on
   * the hero, just come into another yard.
   */
  draw(y: Yard, alpha: number, dt: number): boolean {
    const k = 1 - Math.exp(-dt / LIGHT_EASE);
    for (let side = 0; side < this.lights.length; side++) {
      const l = this.lights[side];
      l.alpha += (gateLevel(y, side, alpha) - l.alpha) * k;
    }
    const entered = y.n !== this.n;
    this.since = entered ? 0 : this.since + dt;
    if (entered) {
      this.n = y.n;
      this.tint();
    }
    const dim = yardDim(y, alpha, this.since);
    this.dark.visible = dim > 0;
    this.dark.alpha = dim;
    return this.since < CUT;
  }

  /** Keeps the camera's middle `cam` where a view of half size `w` by `h` shows no more than a strip past the walls. */
  clamp(cam: Vec, w: number, h: number): void {
    clampView(cam, w, h, this.bounds);
  }

  private tint(): void {
    this.ground.tint = multiplyTint(nightTint(this.chapter), yardTint(this.n));
  }
}
