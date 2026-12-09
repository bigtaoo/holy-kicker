import { Assets, FillPattern, Matrix, Rectangle, Texture, type Graphics } from 'pixi.js';
import { THEME } from '../../theme';
import ATLAS from './frames.json';
import { innerBox, nineSlices, type AtlasFrame, type Inner } from './frameSlices';

// The UI's lacquer-and-gold frames: one small atlas (art/ui/frames.png, packed by
// art/ui_v2/pack.py from art/ui_v2/lacquer/parts) drawn as 9-slices into a Graphics, so a framed
// panel is still the plain Graphics its callers draw on. It loads with the first screen's art
// (art.ts); until then, and in the corgi's build, panels and buttons keep their drawn look. Inside
// a board's or a card's rim lies the lacquer's wood grain (art/ui/grain.png, a grey tile tinted
// with the frame's fill), so no panel is one flat colour.

export type FrameName = keyof typeof ATLAS.frames;

export const FRAMES_PNG = 'art/ui/frames.png';
export const GRAIN_PNG = 'art/ui/grain.png';
/** Logical units per texel of the grain: its streaks as long as the sheet's. */
const GRAIN_UNITS = 2;

/** A frame as frames.json has it: a board or a card also has its flat centre and the centre's tint. */
interface FrameData extends AtlasFrame {
  inner?: Inner;
  fill?: string;
}

let atlas: Texture | null = null;
let grain: Texture | null = null;
/** Each frame's grain, shifted by its own amount so neighbouring cards do not show the same streaks. */
const patterns = new Map<string, FillPattern>();
/** The atlas's sub-textures, by their source rectangle. */
const pieces = new Map<string, Texture>();

/** Loads the atlas (with `load`, art.ts's WebP-aware loader); a failed load leaves the drawn look. */
export async function loadFrames(load: (png: string) => Promise<Texture> = (png) => Assets.load<Texture>(png)): Promise<void> {
  if (atlas || THEME === 'corgi') return;
  try {
    const [tex, wood] = await Promise.all([load(FRAMES_PNG), load(GRAIN_PNG).catch((err) => (console.error(err), null))]);
    pieces.clear();
    patterns.clear();
    atlas = tex;
    grain = wood;
  } catch (err) {
    console.error(err);
  }
}

/** Whether frames draw (the atlas is in). */
export function framesReady(): boolean {
  return atlas !== null;
}

/** Forgets the atlas (tests). */
export function unloadFrames(): void {
  atlas = null;
  grain = null;
  pieces.clear();
  patterns.clear();
}

function piece(source: Texture, sx: number, sy: number, sw: number, sh: number): Texture {
  const key = `${sx},${sy},${sw},${sh}`;
  let tex = pieces.get(key);
  if (!tex) {
    tex = new Texture({ source: source.source, frame: new Rectangle(source.frame.x + sx, source.frame.y + sy, sw, sh) });
    pieces.set(key, tex);
  }
  return tex;
}

function pattern(name: string, wood: Texture): FillPattern {
  let p = patterns.get(name);
  if (!p) {
    let shift = 0;
    for (const ch of name) shift = (shift * 31 + ch.charCodeAt(0)) % 251;
    p = new FillPattern(wood, 'repeat');
    p.setTransform(new Matrix().scale(GRAIN_UNITS, GRAIN_UNITS).translate(shift * 7, shift * 3));
    patterns.set(name, p);
  }
  return p;
}

/** `fill` lifted by the grain's mean (so the grain averages to it) and multiplied by `tint`, channel by channel. */
export function grainColor(fill: number, tint: number, mean: number): number {
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const v = Math.min(255, Math.round((((fill >> shift) & 0xff) / mean) * (((tint >> shift) & 0xff) / 255)));
    out |= v << shift;
  }
  return out;
}

export interface FrameOptions {
  /** The corners' size as a share of their full size (frameSlices.ts). */
  corner?: number;
  /** Multiplies the frame's colours: a darker grey for a locked panel. */
  tint?: number;
}

/**
 * Draws frame `name` over the box (x, y, w, h) into `g`, in logical units. False, drawing
 * nothing, while the atlas is not in.
 */
export function drawFrame(g: Graphics, name: FrameName, x: number, y: number, w: number, h: number, o: FrameOptions = {}): boolean {
  if (!atlas) return false;
  const frame: FrameData = ATLAS.frames[name];
  for (const s of nineSlices(frame, ATLAS.scale, x, y, w, h, o.corner)) {
    g.texture(piece(atlas, s.sx, s.sy, s.sw, s.sh), o.tint ?? 0xffffff, s.dx, s.dy, s.dw, s.dh);
  }
  if (grain && frame.inner && frame.fill) {
    const b = innerBox(frame, frame.inner, ATLAS.scale, x, y, w, h, o.corner);
    if (b.w > 2 && b.h > 2) {
      const color = grainColor(Number(frame.fill), o.tint ?? 0xffffff, ATLAS.grain);
      // a FillPattern as `fill` would force the colour to white; its texture and transform keep the tint
      const p = pattern(name, grain);
      g.roundRect(b.x, b.y, b.w, b.h, Math.min(b.r, b.w / 2, b.h / 2)).fill({ texture: p.texture, matrix: p.transform,
        textureSpace: 'global', color });
    }
  }
  return true;
}
