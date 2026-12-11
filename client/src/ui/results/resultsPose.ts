import { Container, Graphics } from 'pixi.js';
import { TaoActor, type TaoAsset } from '../../game/tao/TaoActor';
import { breath } from '../lobby/lobbyAmbient';
import { eave } from '../widgets/eave';
import { mixColor, TEMPLE } from '../widgets/palette';
import { paperLantern } from '../widgets/paperLantern';

// The landscape results' left column (ResultsScreen.ts, docs/design.md "Results"): a window onto
// the temple courtyard at night, the header's title and wave over its sky, and the run's monk on
// its flagstones under the hall: after a win he kicks now and then in a warm pool of light, after
// a loss he stands bowed, hurt, in the cold. Flat colours and ink outlines (docs/art-direction.md):
// lacquer pillars with paper lanterns frame it, the hall behind is a far silhouette in night blue.

/** The run's monk and how the run ended, for the pose. */
export interface PoseInput {
  rig: TaoAsset;
  won: boolean;
}

/** The room under the header for the monk and his floor. */
export const POSE_ROOM = 430;
/** The least room under the header that still shows him whole on his floor (his head stands 326 up). */
export const POSE_LEAST = 335;
/** The monk's height in the scene. */
const MONK_H = 290;
/** The floor's depth under the horizon. */
const FLOOR = 130;
/** A won pose kicks once in this many seconds. */
const KICK_EVERY = 2.8;
/** Where the hurt clip is held after a loss: the flinch, before it settles back. */
const BOWED_AT = 0.16;
const PILLAR = 34;
const RADIUS = 36;

const SKY_MID = mixColor(TEMPLE.night, 0x3b4170, 0.45);
const SKY_LOW = mixColor(TEMPLE.night, 0x5a5f92, 0.7);
const HALL = mixColor(TEMPLE.nightDeep, TEMPLE.outline, 0.3);
const STONE = mixColor(TEMPLE.night, 0x4a4f70, 0.5);
const JOINT = mixColor(TEMPLE.nightDeep, TEMPLE.outline, 0.4);
const WARM = 0xffc860;
const COLD = 0x6d7fb8;

export class ResultsPose {
  readonly view = new Container();
  private readonly actor: TaoActor;
  private readonly body = new Container();
  private readonly won: boolean;
  private clock = 0;

  /** A scene `w` wide and `h` tall, its top centre at the view's origin (as a results part). */
  constructor(input: PoseInput, w: number, h: number) {
    this.view.label = 'resultsPose';
    this.view.eventMode = 'none';
    const scene = new Container();
    const mask = new Graphics().roundRect(-w / 2, 0, w, h, RADIUS).fill(0xffffff);
    scene.mask = mask;
    const ground = h - FLOOR;
    scene.addChild(sky(w, ground), moon(-w / 2 + 130, 250), hall(w, ground), floor(w, h, ground));
    const feet = ground + FLOOR * 0.72;
    scene.addChild(glow(feet, input.won));
    const shadow = new Graphics().ellipse(0, feet, MONK_H * 0.32, MONK_H * 0.07).fill({ color: TEMPLE.outline, alpha: 0.35 });
    this.actor = new TaoActor(input.rig);
    const s = MONK_H / this.actor.height;
    // the rig faces left; he faces the right column, what the run brought
    this.actor.view.scale.set(-s, s);
    this.body.position.set(0, feet);
    this.body.addChild(this.actor.view);
    scene.addChild(shadow, this.body);
    this.view.addChild(mask, scene, frame(w, h));
    if (input.won) tryPlay(this.actor, 'idle');
    else {
      tryPlay(this.actor, 'hurt');
      try {
        this.actor.setImage('face', 'face_hurt');
      } catch {
        /* a rig without the hurt face keeps its own */
      }
      this.actor.update(BOWED_AT);
      // bowed a little, leaning away from the column he faced
      this.body.rotation = 0.06;
    }
    this.won = input.won;
  }

  update(dt: number): void {
    this.clock += dt;
    const [sx, sy] = breath(this.clock * (this.won ? 1 : 0.6));
    this.body.scale.set(sx, sy);
    // the bowed pose holds still: only the breath moves him
    if (!this.won) return;
    const t = this.clock % KICK_EVERY;
    if (t < dt && this.clock > 0.6) tryPlay(this.actor, 'kick', true);
    else if (this.actor.finished) tryPlay(this.actor, 'idle');
    this.actor.update(dt);
  }
}

/** Plays `clip` where the rig has it (another theme's rig names its clips its own way). */
function tryPlay(actor: TaoActor, clip: string, restart = false): void {
  try {
    actor.play(clip, restart);
  } catch {
    actor.play('idle');
  }
}

/** The night sky in three flat bands, lighter to the horizon at `ground`, with a few stars. */
function sky(w: number, ground: number): Graphics {
  const g = new Graphics().rect(-w / 2, 0, w, ground).fill(TEMPLE.nightDeep);
  g.rect(-w / 2, ground * 0.4, w, ground * 0.6).fill(TEMPLE.night);
  g.rect(-w / 2, ground * 0.62, w, ground * 0.38).fill(SKY_MID);
  g.rect(-w / 2, ground * 0.82, w, ground * 0.18).fill(SKY_LOW);
  // clear of the header's middle, where the title and the wave stand
  const stars: [number, number, number][] = [[-0.4, 0.06, 4], [0.38, 0.05, 5], [0.34, 0.4, 3], [-0.36, 0.52, 3], [0.42, 0.58, 4], [0.3,
    0.22, 3]];
  for (const [x, y, r] of stars) g.circle(x * w, y * ground, r).fill({ color: TEMPLE.cream, alpha: 0.7 });
  return g;
}

/** The moon at `x`, `y`: a flat paper disc with two soft rings round it. */
function moon(x: number, y: number): Graphics {
  const r = 54;
  return new Graphics()
    .circle(x, y, r * 1.9).fill({ color: TEMPLE.paperLit, alpha: 0.05 })
    .circle(x, y, r * 1.4).fill({ color: TEMPLE.paperLit, alpha: 0.08 })
    .circle(x, y, r).fill(TEMPLE.paperLit)
    .circle(x + r * 0.3, y - r * 0.2, r * 0.22).fill({ color: TEMPLE.paperAged, alpha: 0.6 })
    .circle(x - r * 0.35, y + r * 0.3, r * 0.14).fill({ color: TEMPLE.paperAged, alpha: 0.6 });
}

/** The hall behind the courtyard as one far silhouette: a two-tier roof with upturned eaves on its wall. */
function hall(w: number, ground: number): Container {
  const c = new Container();
  const wallW = w * 0.62;
  const wallH = 120;
  const g = new Graphics()
    .rect(-wallW / 2, ground - wallH, wallW, wallH).fill(HALL)
    // the doors: three dark bays
    .rect(-wallW * 0.36, ground - wallH * 0.72, wallW * 0.18, wallH * 0.72).fill(TEMPLE.nightDeep)
    .rect(-wallW * 0.09, ground - wallH * 0.8, wallW * 0.18, wallH * 0.8).fill(TEMPLE.lacquerUnlit)
    .rect(-wallW * 0.07, ground - wallH * 0.72, wallW * 0.14, wallH * 0.72).fill({ color: WARM, alpha: 0.28 })
    .rect(wallW * 0.18, ground - wallH * 0.72, wallW * 0.18, wallH * 0.72).fill(TEMPLE.nightDeep);
  // the upper tier's wall and the ridge over it
  const upW = wallW * 0.56;
  g.rect(-upW / 2, ground - wallH - 96, upW, 70).fill(HALL);
  g.poly([-upW * 0.42, ground - wallH - 150, upW * 0.42, ground - wallH - 150, upW * 0.3, ground - wallH - 170, -upW * 0.3,
    ground - wallH - 170]).fill(HALL);
  c.addChild(g);
  const roof = (rw: number, y: number, depth: number, curl: number) => {
    const e = eave(rw, depth, curl, { fill: HALL, trim: null, outline: 0 });
    e.position.set(-rw / 2, y);
    c.addChild(e);
  };
  roof(wallW * 1.2, ground - wallH - 26, 34, 40);
  roof(upW * 1.3, ground - wallH - 150, 28, 34);
  // the ridge's two fish tails
  const tail = new Graphics()
    .poly([-upW * 0.3, ground - wallH - 170, -upW * 0.36, ground - wallH - 200, -upW * 0.24, ground - wallH - 170]).fill(HALL)
    .poly([upW * 0.3, ground - wallH - 170, upW * 0.36, ground - wallH - 200, upW * 0.24, ground - wallH - 170]).fill(HALL);
  c.addChild(tail);
  return c;
}

/** The courtyard's flagstones from `ground` to `h`: flat slabs in rows, their joints in ink. */
function floor(w: number, h: number, ground: number): Graphics {
  const g = new Graphics().rect(-w / 2, ground, w, h - ground).fill(STONE);
  g.moveTo(-w / 2, ground).lineTo(w / 2, ground).stroke({ color: TEMPLE.outline, width: 5 });
  const rows = [ground + 38, ground + 84];
  for (const y of rows) g.moveTo(-w / 2, y).lineTo(w / 2, y).stroke({ color: JOINT, width: 4 });
  // the joints fan out from the middle, a slab's width growing row by row toward the viewer
  const bands = [ground, ...rows, h];
  for (let r = 0; r < bands.length - 1; r++) {
    const step = 110 + r * 40;
    const shift = r % 2 ? step / 2 : 0;
    for (let x = -w / 2 + shift; x < w / 2; x += step) {
      g.moveTo(x, bands[r]).lineTo(x * 1.08, bands[r + 1]).stroke({ color: JOINT, width: 4 });
    }
  }
  return g;
}

/** The pool of light round the monk's feet at `feet`: warm after a win, a cold wash after a loss. */
function glow(feet: number, won: boolean): Graphics {
  const g = new Graphics();
  const rings = 24;
  for (let i = 0; i < rings; i++) {
    const k = 1 - i / rings;
    g.ellipse(0, feet - MONK_H * 0.45, MONK_H * 0.75 * k, MONK_H * 0.68 * k).fill({ color: won ? WARM : COLD, alpha: won ? 0.03 : 0.022 });
  }
  return g;
}

/** The window's frame: lacquer pillars down both sides with a paper lantern each, the ink outline round it. */
function frame(w: number, h: number): Container {
  const c = new Container();
  const g = new Graphics();
  for (const side of [-1, 1]) {
    const x = side < 0 ? -w / 2 : w / 2 - PILLAR;
    g.rect(x, 0, PILLAR, h).fill(TEMPLE.lacquer);
    g.rect(x + (side < 0 ? PILLAR - 8 : 0), 0, 8, h).fill(TEMPLE.lacquerDeep);
  }
  g.roundRect(-w / 2, 0, w, h, RADIUS).stroke({ color: TEMPLE.outline, width: 6 });
  g.roundRect(-w / 2 + PILLAR, 6, w - 2 * PILLAR, h - 12, RADIUS * 0.6).stroke({ color: TEMPLE.goldLeaf, width: 3, alpha: 0.5 });
  c.addChild(g);
  for (const side of [-1, 1]) {
    const lantern = paperLantern(52, 78, 120);
    lantern.position.set(side * (w / 2 - PILLAR - 46), 0);
    c.addChild(lantern);
  }
  return c;
}
