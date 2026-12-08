import { Graphics } from 'pixi.js';
import { THEME } from '../../theme';
import { COLORS, shade } from './colors';
import { cloudCurl } from './cloudCurl';
import { drawFrame, type FrameName } from './frames';

// Panels sit on a dark drop shadow with a thin light rim inside and gold cloud curls in the corners
// (the corgi's: brackets), or in their lacquer frame once the atlas is in, whose painted corners are
// cloud curls too; and the dark layer behind a modal panel.

/** How far a panel's and a button's hard shadow drops. */
export const DROP = 12;

/** The lacquer frame (frames.ts) a panel of `fill` takes by default, with a tint; others keep the
 *  drawn look unless the caller names a frame (panel's `frame`). */
const PANEL_FRAMES = new Map<number, [FrameName, number]>([
  [COLORS.panel, ['panel', 0xffffff]],
  [COLORS.panelLocked, ['panel', 0xb4b4b4]],
]);

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The panels drawn in a lacquer frame, whose art brings its own inner rim. */
const framedPanels = new WeakSet<Graphics>();

/** Whether `panel()` drew `g` in a lacquer frame (so a caller adds no rim of its own). */
export function isFramed(g: Graphics): boolean {
  return framedPanels.has(g);
}

/**
 * An invisible fill over the box: a frame is drawn only with textures, which Pixi's hit test
 * skips, so this is what a tap on a framed panel or button lands on. Drawn after the frame: Pixi's
 * texture() takes its alpha from the last fill, so a frame drawn after this one would be clear too.
 */
export function hitPath(g: Graphics, x: number, y: number, w: number, h: number, radius: number): void {
  g.roundRect(x, y, w, h, radius).fill({ color: 0x000000, alpha: 0 });
}

/**
 * A panel in its lacquer frame, or null (the corgi, no frame for its fill or a `frame` of null, an
 * inner row drawn with a small radius, the atlas not in). The frame's art reaches a little past its
 * outline, so the box is grown to put the outline where the drawn panel's is.
 */
function framedPanel(w: number, h: number, fill: number, radius: number, frame: FrameName | null | undefined): Graphics | null {
  if (THEME === 'corgi' || radius < 24 || frame === null) return null;
  const f: [FrameName, number] | undefined = frame ? [frame, 0xffffff] : PANEL_FRAMES.get(fill);
  if (!f) return null;
  const c = clamp(Math.min(w, h) / 240, 0.4, 1.4);
  const g = new Graphics();
  const side = 6 * c;
  if (!drawFrame(g, f[0], -w / 2 - side, -h / 2 - 9 * c, w + 2 * side, h + 16 * c, { corner: c, tint: f[1] })) return null;
  hitPath(g, -w / 2, -h / 2, w, h, radius);
  framedPanels.add(g);
  return g;
}

/**
 * A w x h panel of `fill` centred on its origin. COLORS.panel and panelLocked take the lacquer
 * frame once the atlas is in; `frame` names another (a card's kind) or, null, keeps the drawn look.
 */
export function panel(w: number, h: number, fill = COLORS.panel, radius = 28, frame?: FrameName | null): Graphics {
  const framed = framedPanel(w, h, fill, radius, frame);
  if (framed) return framed;
  const g = new Graphics()
    .roundRect(-w / 2, -h / 2 + DROP, w, h, radius).fill({ color: 0x000000, alpha: 0.4 })
    .roundRect(-w / 2, -h / 2, w, h, radius).fill(fill).stroke({ color: COLORS.outline, width: 8 });
  // a thin lighter rim inside the outline, and gold brackets in the corners of the big ones
  const inset = 14;
  g.roundRect(-w / 2 + inset, -h / 2 + inset, w - 2 * inset, h - 2 * inset, Math.max(4, radius - inset / 2))
    .stroke({ color: shade(fill, 0.14), width: 3 });
  if (w >= 300 && h >= 200) (THEME === 'corgi' ? corners : clouds)(g, w, h, inset + 10);
  return g;
}

/** Gold L-shaped brackets in the four corners of a w x h box, `inset` in. */
function corners(g: Graphics, w: number, h: number, inset: number): void {
  const n = 34;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x = sx * (w / 2 - inset);
      const y = sy * (h / 2 - inset);
      g.moveTo(x, y - sy * n).lineTo(x, y).lineTo(x - sx * n, y);
    }
  }
  g.stroke({ color: COLORS.trim, width: 6, cap: 'round', join: 'round' });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.circle(sx * (w / 2 - inset - 14), sy * (h / 2 - inset - 14), 4);
  g.fill(COLORS.trim);
}

/** Gold cloud curls (cloudCurl.ts) in the four corners of a w x h box, `inset` in. */
function clouds(g: Graphics, w: number, h: number, inset: number): void {
  const paths = cloudCurl(Math.min(56, w * 0.12, h * 0.16));
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x0 = sx * (w / 2 - inset);
      const y0 = sy * (h / 2 - inset);
      for (const p of paths) {
        g.moveTo(x0 - sx * p[0]!, y0 - sy * p[1]!);
        for (let i = 2; i < p.length; i += 2) g.lineTo(x0 - sx * p[i]!, y0 - sy * p[i + 1]!);
      }
    }
  }
  g.stroke({ color: COLORS.trim, width: 5, cap: 'round', join: 'round' });
}

/** A dark full-screen layer that swallows taps, for modal panels. */
export function backdrop(w: number, h: number, alpha = 0.6, color = 0x000000): Graphics {
  // reaches past the frame's top and bottom, over the safe-area bands the UI keeps clear of
  const g = new Graphics().rect(0, -h, w, 3 * h).fill({ color, alpha });
  g.eventMode = 'static';
  return g;
}
