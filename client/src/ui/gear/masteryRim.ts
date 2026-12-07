import { Container, Graphics } from 'pixi.js';
import { TIER_COLORS } from './gearText';
import { COLORS } from '../widgets/widgets';

// A mastered relic's gold rim (docs/mastery.md Part 2): the Sacred tier's colour as a ring
// between two outlines, the same rim a Sacred item wears on the gear page (gearDoll.ts).

export const MASTERED_RIM = TIER_COLORS[4];

/** The rim around a relic icon of radius `r`. */
export function masteryRim(r: number, width = 10): Graphics {
  return new Graphics()
    .circle(0, 0, r + width / 2).stroke({ color: COLORS.outline, width: 3 })
    .circle(0, 0, r).stroke({ color: MASTERED_RIM, width })
    .circle(0, 0, r - width / 2).stroke({ color: COLORS.outline, width: 3 });
}

/** `icon` with the rim behind it at radius `r` when `on`. */
export function rimmed(icon: Container, r: number, on: boolean): Container {
  if (!on) return icon;
  const c = new Container();
  c.addChild(masteryRim(r), icon);
  return c;
}
