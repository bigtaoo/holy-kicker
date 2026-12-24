import { Sprite, Texture, type Container } from 'pixi.js';
import { YARD_SIDES, type Yard } from '@hk/engine';
import { multiplyTint, nightTint } from './actLook';
import { FAR } from './arenaView';
import { yardField } from './arenaWalls';
import type { YardArt } from './artTypes';
import type { Vec } from './camera';
import { doorLevel } from './doorPlan';
import { DoorView } from './doorView';
import { SHADOW_Z } from './shadow';
import { clampView, gateLevel, yardDim, yardTint, type Bounds } from './yardLook';
import { FRONT_H, SIDE_W } from './yardPlan';
import { YardWalls } from './yardWalls';

// A yard on the ground (the yard prototype, engine yard.ts): its walls and gates (yardWalls.ts) with the
// light at the gates the horde comes through, the ground's tint by yard, the short dark while the hero
// changes yards, and the camera kept inside the walls.

/** The gates' light eases to a new level over about this many seconds. */
const LIGHT_EASE = 0.08;
/** What the view shows past the walls' outer edge: the posts' overhang and a strip of the dark. */
const PAST_WALL = 30;
/** More above the top wall, where the HUD's rows lie over the field: a phone's stack them higher than a wide screen's. */
const HUD_ROOM = { tall: 150, wide: 60 };
/**
 * While the doors stand open the view leans this far up to them, and may go `room` further past the wall:
 * the signs hang clear of the HUD's rows.
 */
const DOOR_VIEW = { tall: { lean: 300, room: 220 }, wide: { lean: 320, room: 240 } };
/**
 * Seconds the camera stays on the hero as a yard changes: his step to its entrance is drawn between two
 * ticks, so one frame's cut would land on the way.
 */
const CUT = 0.1;
/** The dark lies over everything in the world. */
const DIM_Z = 1e9;

export class YardView {
  private readonly walls: YardWalls;
  /** A stage's doors; the prototype's yards have none. */
  private readonly doors: DoorView | null;
  /** Each side's light, eased. */
  private readonly levels: number[];
  private readonly dark = new Sprite(Texture.WHITE);
  private readonly bounds: Bounds;
  /** The bounds' top while no door is open. */
  private readonly top: number;
  private readonly doorView: { lean: number; room: number };
  /** How far open the doors are, 0 to 1. */
  private open = 0;
  private n: number;
  /** Seconds since the yard last changed; a run opens on its first with no dark. */
  private since = Infinity;

  /** `ground` is the stage's, tinted by yard under its chapter's night. */
  constructor(world: Container, private readonly ground: Container, private readonly chapter: number, wide: boolean, y: Yard, art: YardArt,
    icons: ReadonlyMap<string, Texture>) {
    const f = yardField(wide);
    const [x, y0] = [f.w + SIDE_W + PAST_WALL, f.h + FRONT_H + PAST_WALL];
    const rows = wide ? 'wide' : 'tall';
    this.top = -y0 - HUD_ROOM[rows];
    this.doorView = DOOR_VIEW[rows];
    this.bounds = { left: -x, right: x, top: this.top, bottom: y0 };
    this.walls = new YardWalls(f, art);
    this.levels = YARD_SIDES.map((_, side) => gateLevel(y, side, 1));
    this.levels.forEach((level, side) => this.walls.light(side, level));
    this.walls.view.zIndex = SHADOW_Z - 0.5;
    this.dark.anchor.set(0.5);
    this.dark.setSize(2 * FAR, 2 * FAR);
    this.dark.tint = 0x05060a;
    this.dark.visible = false;
    this.dark.zIndex = DIM_Z;
    world.addChild(this.walls.view, this.dark);
    this.doors = y.stage ? new DoorView(world, this.walls, f, icons, DIM_Z - 1) : null;
    this.n = y.n;
    this.tint();
  }

  /**
   * This frame's light and dark, `alpha` of the way through the last tick; true while the camera stays on
   * the hero, just come into another yard. (hx, hy) are his feet, in world units.
   */
  draw(y: Yard, alpha: number, dt: number, hx: number, hy: number): boolean {
    const k = 1 - Math.exp(-dt / LIGHT_EASE);
    for (let side = 0; side < this.levels.length; side++) {
      this.levels[side] += (gateLevel(y, side, alpha) - this.levels[side]) * k;
      this.walls.light(side, this.levels[side]);
    }
    this.walls.drift(dt);
    this.doors?.draw(y, alpha, dt, hx, hy);
    this.open = y.stage && y.stage.doors.length > 0 ? doorLevel(y.stage.openT, alpha) : 0;
    this.bounds.top = this.top - this.doorView.room * this.open;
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
    cam.y -= this.doorView.lean * this.open;
    clampView(cam, w, h, this.bounds);
  }

  private tint(): void {
    this.ground.tint = multiplyTint(nightTint(this.chapter), yardTint(this.n));
  }
}
