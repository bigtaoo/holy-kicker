import { Container, Graphics } from 'pixi.js';
import { COLORS } from '../widgets/colors';
import { TEMPLE } from '../widgets/palette';
import { beadRow, litBeads } from './beads';

// How far the hero is through a yard (the yard prototype, engine yard.ts yardProgress), under the
// HUD's wave line: a slim string of prayer beads on a red cord like the experience bar's
// (docs/art-direction.md section 6), lit one by one.

const W = 380;
const BEAD_D = 18;
const BEADS = beadRow(W, BEAD_D);

export class YardBar {
  readonly view = new Container();
  private readonly lit = new Graphics();
  /** The beads lit, so the string is redrawn only as another lights. */
  private shown = 0;

  constructor() {
    const cord = new Graphics().moveTo(-4, 0).lineTo(W + 4, 0).stroke({ color: COLORS.outline, width: 10, cap: 'round' })
      .moveTo(-4, 0).lineTo(W + 4, 0).stroke({ color: TEMPLE.vermilion, width: 4, cap: 'round' });
    for (const b of BEADS) cord.circle(b.x, 0, b.r + 3);
    cord.fill(COLORS.outline);
    for (const b of BEADS) cord.circle(b.x, 0, b.r);
    cord.fill(TEMPLE.lacquerDeep);
    this.view.addChild(cord, this.lit);
    this.view.eventMode = 'none';
  }

  /** `percent` of the yard is done, 0 to 100. */
  set(percent: number): void {
    const n = litBeads(percent / 100, BEADS.length);
    if (n === this.shown) return;
    this.shown = n;
    this.lit.clear();
    for (let i = 0; i < n; i++) this.lit.circle(BEADS[i].x, 0, BEADS[i].r);
    if (n > 0) this.lit.fill(COLORS.gold);
    for (let i = 0; i < n; i++) this.lit.circle(BEADS[i].x - BEADS[i].r * 0.36, -BEADS[i].r * 0.36, BEADS[i].r * 0.26);
    if (n > 0) this.lit.fill({ color: 0xffffff, alpha: 0.5 });
  }
}
