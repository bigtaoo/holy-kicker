import { Container, Graphics } from 'pixi.js';
import { COLORS } from './colors';
import { TEMPLE } from './palette';

// The temple's paper lantern (docs/art-direction.md section 6): lit means done or ready. A lit one
// is vermilion paper with the flame's light showing through and a warm glow round it; an unlit one is
// the same lantern in unlit lacquer with no glow, so a row of them reads as a count of what is done.
// The title screen hangs two under its eave; the chapter card marks its milestones with small ones.

/** The warm light a lit lantern throws round itself. */
const GLOW = 0xff9a4a;
/** The flame's light through the paper. */
const FLAME = 0xffb060;

/**
 * A paper lantern `w` by `h` hanging on its cord from y 0, its middle `y` below; drawn about x 0.
 * `glow` false leaves out the halo (a small marker on a busy card wants only the lantern).
 */
export function paperLantern(w: number, h: number, y: number, o: { lit?: boolean; glow?: boolean } = {}): Container {
  const lit = o.lit ?? true;
  const c = new Container();
  if (lit && (o.glow ?? true)) {
    const glow = new Graphics();
    glow.label = 'glow';
    for (let i = 0; i < 14; i++) glow.circle(0, y, w * (0.6 + i * 0.12)).fill({ color: GLOW, alpha: 0.03 });
    c.addChild(glow);
  }
  const line = Math.max(2, w / 18);
  const g = new Graphics();
  if (y - h / 2 > 0) g.moveTo(0, 0).lineTo(0, y - h / 2).stroke({ color: COLORS.outline, width: line * 1.2 });
  const cap = h * 0.12;
  const trim = lit ? TEMPLE.goldLeaf : TEMPLE.bronze;
  g.roundRect(-w * 0.3, y - h / 2 - cap * 0.4, w * 0.6, cap, cap / 3).fill(trim).stroke({ color: COLORS.outline, width: line });
  g.roundRect(-w * 0.3, y + h / 2 - cap * 0.6, w * 0.6, cap, cap / 3).fill(trim).stroke({ color: COLORS.outline, width: line });
  g.ellipse(0, y, w / 2, h * 0.42).fill(lit ? TEMPLE.vermilion : TEMPLE.lacquerUnlit).stroke({ color: COLORS.outline, width: line * 1.2 });
  // the ribs, and (lit) the light inside showing through the paper
  const rib = lit ? TEMPLE.lacquerDeep : TEMPLE.outline;
  g.ellipse(0, y, w * 0.24, h * 0.42).stroke({ color: rib, width: line * 0.7 });
  g.moveTo(0, y - h * 0.42).lineTo(0, y + h * 0.42).stroke({ color: rib, width: line * 0.7 });
  if (lit) g.ellipse(0, y, w * 0.18, h * 0.26).fill({ color: FLAME, alpha: 0.45 });
  // the tassel
  g.moveTo(0, y + h / 2 + cap * 0.4).lineTo(0, y + h / 2 + h * 0.3).stroke({ color: trim, width: line * 1.4, cap: 'round' });
  c.addChild(g);
  return c;
}
