import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { t } from '../i18n';
import { motionInstant } from '../ui/motion/policy';
import { SLIP_INK, paperSlip } from '../ui/widgets/paperSlip';
import { fit, label } from '../ui/widgets/text';
import { TEMPLE } from '../ui/widgets/palette';
import type { Field } from './arenaWalls';
import type { Vec } from './camera';
import { doorCam, doorZoom, signSpots, type DoorSight, type SignSize } from './doorCam';
import { DOOR_GATES, doorLevel, doorMarks, nearestDoor, throughIn, wayLevel, type DoorMark, type DoorSign } from './doorPlan';
import { SHADOW_Z } from './shadow';
import type { YardWalls } from './yardWalls';

// The doors between a stage's yards (docs/yard-design.md "Doors"): two gates of the north wall, or the
// middle one alone for the hall, lit gold, each under a paper sign with its picture and its name. A
// hero who lingers sees a soft light on the ground from his feet towards the nearest one.

/** The sign's size, in UI units: it is drawn at one size on screen, whatever the camera's zoom. */
const SIGN = { w: 250, h: 188, pad: 26, most: 420, icon: 104, iconY: -28, nameY: 58 };
/** The cords it hangs by, and how far it sways (radians) and how fast (a second). */
const CORD = { up: 46, in: 44, width: 8 };
/** The sign's whole height with its cords. */
const SIGN_TALL = CORD.up + SIGN.h;
const SWAY = { turn: 0.025, speed: 1.7 };
/** The light towards the door: where it starts from the hero's feet, how long and wide it is, and how far short of the door it stops. */
const WAY = { from: 90, long: 520, near: 34, far: 96, stop: 120, alpha: 0.5, bands: 10 };

export class DoorView {
  private readonly lights: Container[] = [];
  private readonly signs = new Container();
  private readonly way = new Container();
  private marks: readonly DoorMark[] = [];
  /** Each sign's width, by its name. */
  private sizes: SignSize[] = [];
  private time = 0;

  constructor(world: Container, walls: YardWalls, private readonly field: Field, private readonly icons: ReadonlyMap<string, Texture>,
    private readonly map: number, top: number) {
    for (const gate of DOOR_GATES) this.lights[gate] = walls.door(field.gates[gate].x, field.gates[gate].y);
    this.way.addChild(wayLight());
    this.way.visible = false;
    this.way.zIndex = SHADOW_Z - 0.4;
    this.signs.zIndex = top;
    world.addChild(this.way, this.signs);
  }

  /** This frame's open `doors`, open for `openT` ticks, `alpha` of the way through the last tick, the hero's feet at (hx, hy). */
  draw(doors: readonly { gate: number; sign: DoorSign }[], openT: number, alpha: number, dt: number, hx: number, hy: number): void {
    // set once as they open and once as he walks through: a yard's doors never change while they stand
    if (doors.length !== this.marks.length) this.hang(doorMarks(doors, this.field.gates, this.map));
    if (this.marks.length === 0) return;
    this.time += dt;
    const up = doorLevel(openT, alpha);
    for (const d of doors) this.lights[d.gate].alpha = up;
    const still = motionInstant();
    this.signs.children.forEach((s, k) => {
      s.alpha = up;
      s.rotation = still ? 0 : SWAY.turn * Math.sin(this.time * SWAY.speed + k * 2);
    });
    this.show(nearestDoor(this.marks, hx, hy), wayLevel(openT, alpha), hx, hy);
  }

  /** Seconds until a hero at `at`, moving `step` a tick, is through a door `openT` ticks open; Infinity when he is not on his way. */
  through(openT: number, alpha: number, at: Vec, step: Vec): number {
    return this.marks.length > 0 ? throughIn(this.marks, openT, alpha, at, step) : Infinity;
  }

  /** The zoom and the camera's middle that show the open doors to a hero at `at`. */
  view(at: Vec, v: DoorSight): { zoom: number; cam: Vec } {
    const zoom = doorZoom(this.marks, v, SIGN_TALL);
    return { zoom, cam: doorCam(at, this.marks, v, zoom, SIGN_TALL) };
  }

  /** Hangs the signs for this frame's camera, its middle at `cam`. */
  place(cam: Vec, v: DoorSight, zoom: number): void {
    signSpots(this.marks, this.sizes, cam, v, zoom).forEach((at, k) => {
      this.signs.children[k].position.set(at.x, at.y);
      this.signs.children[k].scale.set(at.scale);
    });
  }

  private hang(marks: readonly DoorMark[]): void {
    this.marks = marks;
    this.way.visible = false;
    for (const l of this.lights) l.alpha = 0;
    for (const old of this.signs.removeChildren()) old.destroy({ children: true });
    this.sizes = marks.map((m) => {
      const { view, w } = sign(m, this.icons.get(m.icon));
      this.signs.addChild(view);
      return { w, h: SIGN_TALL };
    });
  }

  /** The light towards `door`, `level` strong, no longer than the way there. */
  private show(door: DoorMark | null, level: number, hx: number, hy: number): void {
    const far = door ? Math.hypot(door.x - hx, door.y - hy) - WAY.from - WAY.stop : 0;
    this.way.visible = level > 0 && far > 0;
    if (!door || !this.way.visible) return;
    this.way.position.set(hx, hy);
    this.way.rotation = Math.atan2(door.y - hy, door.x - hx);
    this.way.scale.x = Math.min(1, far / WAY.long);
    this.way.alpha = level * (motionInstant() ? 1 : 0.8 + 0.2 * Math.sin(this.time * 3));
  }
}

/** A door's sign, `w` wide: a paper slip on two cords, its picture over its name. It turns about where it hangs. */
function sign(m: DoorMark, texture: Texture | undefined): { view: Container; w: number } {
  const at = new Container();
  const name = fit(label(m.sign === 'next' ? t('results.nextStage') : t(`site.sign.${m.sign}`), 52, SLIP_INK.text), SIGN.most, 64);
  const w = Math.max(SIGN.w, name.width + 2 * SIGN.pad);
  const cords = new Graphics();
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - CORD.in);
    cords.moveTo(x, -SIGN.h / 2 + 12).lineTo(x * 0.8, -SIGN.h / 2 - CORD.up);
  }
  cords.stroke({ color: TEMPLE.outline, width: CORD.width, cap: 'round' });
  const body = new Container();
  body.addChild(cords, paperSlip(w, SIGN.h, 'lit', 18, TEMPLE.lacquer));
  if (m.sign === 'next') body.addChild(onward());
  if (texture) {
    const icon = new Sprite(texture);
    icon.anchor.set(0.5);
    icon.setSize(SIGN.icon);
    icon.y = SIGN.iconY;
    body.addChild(icon);
  }
  name.anchor.set(0.5);
  name.y = SIGN.nameY;
  body.addChild(name);
  body.y = SIGN.h / 2 + CORD.up;
  at.addChild(body);
  return { view: at, w };
}

/** The picture of the way on: an arrow up through the door. */
function onward(): Graphics {
  const g = new Graphics().poly([0, -46, 44, 2, 18, 2, 18, 42, -18, 42, -18, 2, -44, 2])
    .fill(TEMPLE.goldLeaf).stroke({ color: TEMPLE.outline, width: 9, join: 'round' });
  g.y = SIGN.iconY;
  return g;
}

/** The light on the ground, along x from the hero: bands that widen and fade towards the door. */
function wayLight(): Graphics {
  const g = new Graphics();
  const half = (k: number): number => (WAY.near + (WAY.far - WAY.near) * k) / 2;
  for (let i = 0; i < WAY.bands; i++) {
    const [a, b] = [i / WAY.bands, (i + 1) / WAY.bands];
    const [x0, x1] = [WAY.from + a * WAY.long, WAY.from + b * WAY.long];
    for (const wide of [1, 0.55]) {
      g.poly([x0, -half(a) * wide, x1, -half(b) * wide, x1, half(b) * wide, x0, half(a) * wide])
        .fill({ color: TEMPLE.goldLeaf, alpha: WAY.alpha * (1 - a) * 0.5 });
    }
  }
  return g;
}
