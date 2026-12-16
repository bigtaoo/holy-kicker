import { Container, Graphics } from 'pixi.js';
import type { Spot } from '../../game/dragStick';
import { sideX } from './hudLayout';
import type { UiFrame } from '../layout/uiLayout';
import { motionInstant } from '../motion/policy';
import { COLORS } from '../widgets/colors';
import { TEMPLE } from '../widgets/palette';
import { beadRing, litBeads } from './beads';
import { iconSprite, type IconSheet } from './buildBar';
import { bump } from './hudFx';

// The Holy Kick's charge on the HUD (docs/art-direction.md section 12, docs/kick.md): a
// ring of twelve prayer beads round the cuju in the bottom corner, lit one by one as kills fill
// the charge; full, every bead turns gold and a lantern's warm light breathes behind the ball. Every
// run has the kick (engine 62); each monk fills and spends it his own way (engine kick.ts MONK_KICK).
// A finger on the ring kicks at once and never takes the stick (spot, DragStick.kickAt); a quick tap
// anywhere else is the kick as well.

export const KICK_BEADS = 12;
const RING_R = 74;
const BEAD_R = 14;
const BALL = 96;
/** The ring's tap reach past its outer beads, so a thumb need not land on it exactly. */
const REACH = (RING_R + BEAD_R) * 1.3;
/** Seconds of one breath of the ready glow. */
const BREATH = 1.2;
const UNLIT = TEMPLE.lacquerUnlit;
const LIT = TEMPLE.goldLeaf;
const READY = COLORS.gold;

export class HudKick {
  /** Rebuilt by build with every layout; null until then. */
  view: Container | null = null;
  private beads: Graphics[] = [];
  private glow: Graphics | null = null;
  private ball: Container | null = null;
  private charge: number | undefined;
  private full = 1;
  /** The beads lit as drawn (-1 before the first reading), and whether the kick is ready. */
  private lit = -1;
  private ready = false;
  private clock = 0;

  /** The ring in the frame's bottom corner on the stick hand's far side (hands.ts mirrors it). */
  build(f: UiFrame, icons: IconSheet): Container {
    const v = (this.view = new Container());
    v.position.set(sideX(f, f.w - 150), f.h - 190);
    v.eventMode = 'none';
    const glow = (this.glow = new Graphics());
    for (const k of [2, 1.7, 1.4]) glow.circle(0, 0, RING_R * k).fill({ color: TEMPLE.cinnabar, alpha: 0.2 });
    glow.blendMode = 'add';
    const cord = new Graphics().circle(0, 0, RING_R).stroke({ color: COLORS.outline, width: 11 }).circle(0, 0, RING_R).stroke({
      color: TEMPLE.vermilion,
      width: 4,
    });
    const disc = new Graphics().circle(0, 0, RING_R - BEAD_R - 6).fill({ color: TEMPLE.lacquerDeep, alpha: 0.85 }).stroke({
      color: COLORS.outline,
      width: 5,
    });
    v.addChild(glow, cord, disc);
    const ball = (this.ball = iconSprite(icons, 'ball', BALL));
    if (ball) v.addChild(ball);
    const ring = beadRing(KICK_BEADS, RING_R, BEAD_R);
    this.beads = ring.map((b) => {
      const g = new Graphics().circle(0, 0, b.r).fill(0xffffff).stroke({ color: COLORS.outline, width: 4 });
      g.position.set(b.x, b.y);
      v.addChild(g);
      return g;
    });
    // the shine stays white over any bead's tint
    const shine = new Graphics();
    for (const b of ring) shine.circle(b.x - b.r * 0.36, b.y - b.r * 0.36, b.r * 0.28);
    v.addChild(shine.fill({ color: 0xffffff, alpha: 0.45 }));
    this.lit = -1;
    this.draw(false);
    return v;
  }

  /** The ring's place and tap reach in screen pixels, null while it does not show. */
  spot(): Spot | null {
    const v = this.view;
    if (!v || v.destroyed) return null;
    for (let c: Container | null = v; c; c = c.parent) if (!c.visible) return null;
    const p = v.getGlobalPosition();
    return { x: p.x, y: p.y, r: REACH * Math.abs(v.worldTransform.a) };
  }

  /** The player's charge out of `full`, every frame; undefined (no hero to show) hides the ring. */
  set(charge: number | undefined, full: number): void {
    this.charge = charge;
    this.full = Math.max(1, full);
    this.draw(true);
  }

  update(dt: number): void {
    const glow = this.glow;
    if (!glow || !glow.visible) return;
    this.clock += dt;
    const beat = motionInstant() ? 1 : 0.5 + 0.5 * Math.sin((this.clock / BREATH) * 2 * Math.PI);
    glow.alpha = 0.55 + 0.45 * beat;
    glow.scale.set(0.94 + 0.08 * beat);
  }

  private draw(live: boolean): void {
    const v = this.view;
    if (!v) return;
    v.visible = this.charge !== undefined;
    if (this.charge === undefined) return;
    const ready = this.charge >= this.full;
    const lit = litBeads(this.charge / this.full, KICK_BEADS);
    if (lit === this.lit && ready === this.ready) return;
    const before = this.lit;
    this.beads.forEach((b, i) => (b.tint = i >= lit ? UNLIT : ready ? READY : LIT));
    // a bead newly lit pops; the ring pops once as the kick comes ready
    if (live && before >= 0 && lit > before && !ready) bump(this.beads[lit - 1], 0.5, 0.24);
    if (live && ready && !this.ready && this.ball) bump(v, 0.18, 0.32);
    this.lit = lit;
    this.ready = ready;
    if (this.glow) this.glow.visible = ready;
    this.clock = 0;
  }
}
