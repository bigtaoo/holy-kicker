import { Sprite, Texture, type Container } from 'pixi.js';
import { JARS, mapOf, type Terrain, type Yard } from '@hk/engine';
import { lerp } from '../ui/motion/ease';
import { multiplyTint, nightTint, softTint } from './actLook';
import { FAR } from './arenaView';
import { yardField } from './arenaWalls';
import type { YardArt } from './artTypes';
import type { Vec } from './camera';
import type { DoorSight } from './doorCam';
import { doorLevel, WAY_OUT } from './doorPlan';
import { DoorView } from './doorView';
import { JarView } from './jarView';
import { SHADOW_Z } from './shadow';
import { StoneView } from './stoneView';
import { clampView, DIM_HALF, gateLevel, yardDim, yardTint, type Bounds, type Crossing } from './yardLook';
import { FRONT_H, SIDE_W } from './yardPlan';
import { YardWalls } from './yardWalls';

// A yard on the ground (engine yard.ts): its walls and gates (yardWalls.ts) with the
// light at the gates the horde comes through, the ground's tint by yard, the short dark while the hero
// changes yards, and the camera kept inside the walls.

/** The gates' light eases to a new level over about this many seconds. */
const LIGHT_EASE = 0.08;
/** What the view shows past the walls' outer edge: the posts' overhang and a strip of the dark. */
const PAST_WALL = 30;
/** More above the top wall, where the HUD's rows lie over the field: a phone's stack them higher than a wide screen's. */
const HUD_ROOM = { tall: 150, wide: 60 };
/**
 * Real seconds the camera stays on the hero as a yard changes: his step to its entrance is drawn between
 * two ticks, so one frame's cut would land on the way.
 */
const CUT = 0.1;
/** The dark lies over everything in the world. */
const DIM_Z = 1e9;

/** The share of the ground's night on stones and jars: they are painted cold, like the walls, which take none. */
const STONE_NIGHT = 0.45;

export class YardView {
  private readonly walls: YardWalls;
  /** A stage's doors; the empty yards have none. */
  private readonly doors: DoorView | null;
  private readonly stones: StoneView;
  private readonly jars: JarView;
  /** Each gate's light, eased. */
  private readonly levels: number[];
  private readonly dark = new Sprite(Texture.WHITE);
  private readonly bounds: Bounds;
  /** How far open the doors are, 0 to 1. */
  private open = 0;
  /** Ticks the way out of a won stage's hall stands open; null while there is none. */
  wayOut: number | null = null;
  private n: number;
  private dim = 0;
  /** Real seconds since the yard last changed; a run opens on its first with no dark. */
  private since = Infinity;

  /** `ground` is the stage's, tinted by yard under its chapter's night; `plan` gives the stones and ponds of the yard he is in. */
  constructor(world: Container, private readonly ground: Container, private readonly chapter: number, wide: boolean, y: Yard, art: YardArt,
    shadowTex: Texture, private readonly plan: () => Terrain | null) {
    const f = yardField(wide);
    const [x, y0] = [f.w + SIDE_W + PAST_WALL, f.h + FRONT_H + PAST_WALL];
    this.bounds = { left: -x, right: x, top: -y0 - HUD_ROOM[wide ? 'wide' : 'tall'], bottom: y0 };
    this.walls = new YardWalls(f, art);
    this.levels = f.gates.map((_, gate) => gateLevel(y, gate, 1));
    this.levels.forEach((level, gate) => this.walls.light(gate, level));
    this.walls.view.zIndex = SHADOW_Z - 0.5;
    this.dark.anchor.set(0.5);
    this.dark.setSize(2 * FAR, 2 * FAR);
    this.dark.tint = 0x05060a;
    this.dark.visible = false;
    this.dark.zIndex = DIM_Z;
    world.addChild(this.walls.view, this.dark);
    this.doors = y.stage ? new DoorView(world, this.walls, f, art.signs, mapOf(chapter), DIM_Z - 1) : null;
    this.stones = new StoneView(world, art.stones);
    this.jars = new JarView(world, art.stones.get('breakable'), shadowTex);
    this.n = y.n;
    this.enter();
  }

  /**
   * This frame's light and dark, `alpha` of the way through the last tick; true while the camera stays on
   * the hero, just come into another yard. `at` are his feet and `step` his last tick's move, in world
   * units. The dark clears by `real` time: a yard that opens on cards stops the run's. `crossing` is the
   * trail serpent about to set off, whose gate blinks.
   */
  draw(y: Yard, alpha: number, dt: number, real: number, at: Vec, step: Vec, crossing: Crossing): boolean {
    const k = 1 - Math.exp(-dt / LIGHT_EASE);
    for (let gate = 0; gate < this.levels.length; gate++) {
      this.levels[gate] += (gateLevel(y, gate, alpha, crossing) - this.levels[gate]) * k;
      this.walls.light(gate, this.levels[gate]);
    }
    this.walls.drift(dt);
    this.jars.draw(y.plot?.jars ?? [], JARS.hp, softTint(this.night(), STONE_NIGHT), dt);
    const doors = this.wayOut === null ? y.stage?.doors ?? [] : WAY_OUT;
    const openT = this.wayOut ?? y.stage?.openT ?? 0;
    this.doors?.draw(doors, openT, alpha, dt, at.x, at.y);
    this.open = doors.length > 0 ? doorLevel(openT, alpha) : 0;
    const entered = y.n !== this.n;
    this.since = entered ? 0 : this.since + real;
    if (entered) {
      this.n = y.n;
      this.enter();
    }
    const through = this.doors ? this.doors.through(openT, alpha, at, step) : Infinity;
    // a hero who turns away at the door takes the dark back as gently as it clears
    this.dim = Math.max(yardDim(y, alpha, this.since, through), this.dim - real / DIM_HALF);
    this.dark.visible = this.dim > 0;
    this.dark.alpha = this.dim;
    return this.since < CUT;
  }

  /**
   * Keeps the camera's middle `cam` where the view `v` shows no more than a strip past the walls, and gives
   * its zoom: 1, but while the doors stand open it pulls out to show them and their signs (doorCam.ts).
   */
  frame(cam: Vec, v: DoorSight): number {
    if (this.open === 0 || !this.doors) {
      clampView(cam, v.w, v.h, this.bounds);
      return 1;
    }
    const doors = this.doors.view(cam, v);
    const zoom = lerp(1, doors.zoom, this.open);
    clampView(cam, v.w / zoom, v.h / zoom, this.bounds);
    cam.x = lerp(cam.x, doors.cam.x, this.open);
    cam.y = lerp(cam.y, doors.cam.y, this.open);
    this.doors.place(cam, v, zoom);
    return zoom;
  }

  /** The ground's colour and the stones of the yard he is in. */
  private enter(): void {
    this.ground.tint = this.night();
    this.stones.lay(this.plan(), softTint(this.night(), STONE_NIGHT));
  }

  private night(): number {
    return multiplyTint(nightTint(this.chapter), yardTint(this.n));
  }
}
