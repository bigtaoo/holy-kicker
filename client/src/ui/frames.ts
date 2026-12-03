import { Assets, Rectangle, Texture, type Graphics } from 'pixi.js';
import { THEME } from '../theme';
import ATLAS from './frames.json';
import { nineSlices, type AtlasFrame } from './frameSlices';

// The UI's lacquer-and-gold frames: one small atlas (art/ui/frames.png, packed by
// art/ui_v2/pack.py from art/ui_v2/lacquer/parts) drawn as 9-slices into a Graphics, so a framed
// panel is still the plain Graphics its callers draw on. It loads with the first screen's art
// (art.ts); until then, and in the corgi's build, panels and buttons keep their drawn look.

export type FrameName = keyof typeof ATLAS.frames;

export const FRAMES_PNG = 'art/ui/frames.png';

let atlas: Texture | null = null;
/** The atlas's sub-textures, by their source rectangle. */
const pieces = new Map<string, Texture>();

/** Loads the atlas (with `load`, art.ts's WebP-aware loader); a failed load leaves the drawn look. */
export async function loadFrames(load: (png: string) => Promise<Texture> = (png) => Assets.load<Texture>(png)): Promise<void> {
  if (atlas || THEME === 'corgi') return;
  try {
    const tex = await load(FRAMES_PNG);
    pieces.clear();
    atlas = tex;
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
  pieces.clear();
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
  const frame: AtlasFrame = ATLAS.frames[name];
  for (const s of nineSlices(frame, ATLAS.scale, x, y, w, h, o.corner)) {
    g.texture(piece(atlas, s.sx, s.sy, s.sw, s.sh), o.tint ?? 0xffffff, s.dx, s.dy, s.dw, s.dh);
  }
  return true;
}
