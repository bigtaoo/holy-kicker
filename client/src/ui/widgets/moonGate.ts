import { Graphics } from 'pixi.js';
import { TEMPLE } from './palette';

// The moon gate (docs/art-direction.md section 6): a round frame of red lacquer with the night
// inside it and moonlight round it, for portraits, the boss face on "Up next" and the relic picker,
// in place of plain circles. Draw the back, then what sits in the gate (cut to radius `r`), then the
// lip, a gold-leaf rim that tucks the picture's edge under the ring.

export interface GateLook {
  /** The lacquer ring's width outside `r`. */
  ring?: number;
  /** How far the moonlight reaches past the ring; 0 for none. */
  glow?: number;
  /** The moonlight's strength. */
  glowAlpha?: number;
  /** The lip's colour: gold leaf by default, bronze for a gate that is not the chosen one. */
  lip?: number;
}

const DEFAULTS = { ring: 16, glow: 8, glowAlpha: 0.22, lip: TEMPLE.goldLeaf };

/** The moonlight, the lacquer ring and the night inside, round a picture of radius `r`. */
export function moonGateBack(r: number, look: GateLook = {}): Graphics {
  const o = { ...DEFAULTS, ...look };
  const g = new Graphics();
  if (o.glow > 0) g.circle(0, 0, r + o.ring + o.glow).fill({ color: TEMPLE.paperLit, alpha: o.glowAlpha });
  g.circle(0, 0, r + o.ring).fill(TEMPLE.lacquer).stroke({ color: TEMPLE.outline, width: 6 });
  return g.circle(0, 0, r).fill(TEMPLE.night);
}

/** The ink line and gold-leaf lip on the inner edge of the ring, drawn over the picture. */
export function moonGateLip(r: number, look: GateLook = {}): Graphics {
  const o = { ...DEFAULTS, ...look };
  return new Graphics()
    .circle(0, 0, r).stroke({ color: TEMPLE.outline, width: 6 })
    .circle(0, 0, r + 5).stroke({ color: o.lip, width: 4 });
}
