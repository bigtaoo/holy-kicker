import { Container, Graphics, Rectangle, Sprite, TilingSprite, type Renderer, type Texture } from 'pixi.js';
import { bakeTexture } from './bake';
import { periodStart, type Vec } from './camera';
import { makeDeco, type DecoSheet, type DecoStyle } from './decoView';
import { Mist, type MistLayer } from './mistView';
import { arenaWalls } from './arenaView';
import type { DecoMode } from './scene';
import { fixedStickAt, type DragStick } from './dragStick';
import { handed, stickMode } from '../ui/layout/hands';
import { SHADOW_Z } from './shadow';
import { multiplyTint, nightTint } from './actLook';

// Stage pieces the game scene is built from: the ground, rings under figures, the hero's dark
// backing, the touch stick, and the hero's hurt tint.

const GROUND = 0x3a4a3c;
const TUFT = 0x2f3e31;
const FIELD = 4000;
/** World units per pixel of a 512 px ground tile; a 1024 px one (sharper on a phone) covers the same ground. */
const GROUND_SCALE = 1.5;
const GROUND_TILE = 512;

/** World units per pixel of the ground tile `tex`. */
function groundScale(tex: Texture): number {
  return (GROUND_SCALE * GROUND_TILE) / tex.width;
}
/** The ground under the side bars is dimmed, so the play area stands out. */
const SIDE_TINT = 0x6a6a6a;

/** A chapter's ground: the repeating tile (null draws the flat placeholder field), the
 * decorations scattered over it (null when the scene turns them off) and its low mist, if any. */
export interface StageArt {
  ground: Texture | null;
  deco: DecoSheet | null;
  style: DecoStyle;
  mist: readonly MistLayer[] | null;
}

/** White at 0, a soft red at 1. */
/**
 * Lays a map on the world: its ground, its props (unless `deco` is 'none'; 'props' leaves out the
 * plants), the arena's walls over the props, and its mist. Returns the ground and the mist to update, or null.
 */
export function layStage(world: Container, renderer: Renderer, stage: StageArt, o: {
  chapter: number;
  cam: Vec;
  heroAt: () => Vec;
  deco: DecoMode;
  mist: boolean;
  arena: boolean;
}): { ground: Container; mist: Mist | null } {
  const ground = world.addChild(stageGround(stage.ground, o.cam, o.chapter));
  if (stage.deco && o.deco !== 'none') {
    const deco = makeDeco(stage.deco, o.deco === 'props', stage.style, o.cam, o.heroAt, nightTint(o.chapter));
    world.addChild(deco).zIndex = SHADOW_Z - 1;
  }
  // the arena's walls lie on the ground, over its props
  if (o.arena) world.addChild(arenaWalls()).zIndex = SHADOW_Z - 0.5;
  const mist = stage.mist && o.mist ? new Mist(renderer, stage.mist, o.cam) : null;
  if (mist) world.addChild(mist.view);
  return { ground, mist };
}

export function hurtTint(k: number): number {
  const gb = Math.round(255 - 130 * k);
  return 0xff0000 | (gb << 8) | gb;
}

/** Flat field with scattered grass tufts, so movement is visible. */
function makeGround(): Graphics {
  const g = new Graphics();
  g.rect(-FIELD, -FIELD, FIELD * 2, FIELD * 2).fill(GROUND);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) {
    g.rect(-FIELD + rand() * FIELD * 2, -FIELD + rand() * FIELD * 2, 14 + rand() * 10, 8).fill(TUFT);
  }
  g.zIndex = -Infinity;
  return g;
}

/** Chapter `chapter`'s ground (tiled, or the plain field), under its act's night (actLook.ts). */
function stageGround(tex: Texture | null, cam: Vec, chapter: number): Container {
  const g = tex ? makeTiledGround(tex, cam) : makeGround();
  g.tint = nightTint(chapter);
  return g;
}

/** The repeating ground, kept under the camera `cam` (the world has no edge). */
function makeTiledGround(tex: Texture, cam: Vec): TilingSprite {
  const g = new TilingSprite({ texture: tex, width: FIELD * 2, height: FIELD * 2 });
  g.tileScale.set(groundScale(tex));
  g.zIndex = -Infinity;
  const span = GROUND_SCALE * GROUND_TILE;
  g.onRender = () => g.position.set(periodStart(cam.x, span) - FIELD, periodStart(cam.y, span) - FIELD);
  return g;
}

/**
 * The ground again under the side bars of a wide screen (and the bands of a very tall one),
 * dimmed and scrolling with the play area's, so the stage seems to go on past the frame.
 * It sits on the stage under the play area: `root` is the play area, `world` the scene in it.
 */
export function sideGround(tex: Texture | null, screen: Rectangle, root: Container, world: Container, chapter = 1): Container {
  if (!tex) return new Container();
  const g = new TilingSprite({ texture: tex });
  g.tint = multiplyTint(SIDE_TINT, nightTint(chapter));
  g.onRender = () => {
    if (g.width !== screen.width || g.height !== screen.height) g.setSize(screen.width, screen.height);
    const k = world.scale.x;
    g.tileScale.set(groundScale(tex) * k);
    // the play area's tiles start at -FIELD in the world (makeTiledGround)
    g.tilePosition.set(root.x + world.x - FIELD * k, root.y + world.y - FIELD * k);
  };
  return g;
}

// Rings and the stick are baked into textures with MSAA on the render target: phones run
// without MSAA on the screen, where Graphics edges would come out jagged.

/** A flat ring on the ground around a figure's feet, optionally over a dark outline. */
export function makeRing(renderer: Renderer, color: number, size = 1, outline = false): Sprite {
  const rx = 62 * size;
  const ry = 22 * size;
  const g = new Graphics();
  if (outline) g.ellipse(rx + 6, ry + 6, rx, ry).stroke({ color: 0x140c18, width: 11, alpha: 0.6 });
  g.ellipse(rx + 6, ry + 6, rx, ry).stroke({ color, width: 6, alpha: outline ? 1 : 0.8 });
  const s = new Sprite(bake(renderer, g, rx * 2 + 12, ry * 2 + 12, 1));
  s.anchor.set(0.5);
  s.zIndex = SHADOW_Z;
  return s;
}

/** A soft dark glow behind the hero's figure, so he stands out on bright spells. */
export function heroBacking(renderer: Renderer, heroHeight: number): Sprite {
  const w = 90;
  const h = 110;
  const g = new Graphics();
  for (let i = 8; i >= 1; i--) g.ellipse(w, h, (w * i) / 8, (h * i) / 8).fill({ color: 0x140c18, alpha: 0.11 });
  const s = new Sprite(bake(renderer, g, w * 2, h * 2, 1));
  s.anchor.set(0.5);
  // centred on his chest; he is drawn from his feet
  s.y = -heroHeight / 2;
  return s;
}

export function stickSprites(renderer: Renderer, radius: number): [Sprite, Sprite] {
  const r = radius;
  const k = r * 0.45;
  const res = renderer.resolution;
  const base = new Graphics().circle(r + 3, r + 3, r).fill({ color: 0xffffff, alpha: 0.12 }).stroke({ color: 0xffffff, alpha: 0.35,
    width: 3 });
  const knob = new Graphics().circle(k + 2, k + 2, k).fill({ color: 0xffffff, alpha: 0.4 });
  return [bake(renderer, base, r * 2 + 6, r * 2 + 6, res), bake(renderer, knob, k * 2 + 4, k * 2 + 4, res)].map((t) => {
    const s = new Sprite(t);
    s.anchor.set(0.5);
    s.visible = false;
    return s;
  }) as [Sprite, Sprite];
}

function bake(renderer: Renderer, g: Graphics, w: number, h: number, resolution: number): Texture {
  const tex = bakeTexture(renderer, { target: g, frame: new Rectangle(0, 0, w, h), resolution, antialias: true });
  return tex;
}

/** How faint a fixed stick's base waits while no thumb is on it. */
const FIXED_IDLE = 0.45;

/**
 * Shows the stick's base where the drag began and its knob where it is now, or hides both. A fixed
 * stick (hands.ts) is placed on the `w`×`h` screen first, and its base always shows, faint until held.
 */
export function drawStick(stick: DragStick, base: Sprite, knob: Sprite, radius: number, w: number, h: number): void {
  stick.fixed = stickMode() === 'fixed' ? fixedStickAt(w, h, handed(), radius) : null;
  const b = stick.base();
  const held = stick.origin() !== null;
  base.visible = !!b;
  knob.visible = !!b && (held || !!stick.fixed);
  if (!b) return;
  const v = stick.read();
  base.alpha = knob.alpha = held ? 1 : FIXED_IDLE;
  base.position.set(b.x, b.y);
  knob.position.set(b.x + v.x * radius, b.y + v.y * radius);
}
