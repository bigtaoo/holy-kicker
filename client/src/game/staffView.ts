import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { CORGI, CORGI_FX } from './corgiFx';
import { relicAlpha, relicExtra, relicSize } from './relicBlow';
import { jabOut, swingAngle, swingArc, type SwingArc } from './swing';

// The staff relic's swing (engine systems/staff.ts): on a sweep the staff appears in the
// hero's hand and turns through its arc, a half circle toward the target (all the way round
// for the Ruyi Staff, which swaps the ringed head for a gold ruyi cloud and leaves a brighter
// ring), leaving a gold crescent over the ground that fades. advance() gives the
// staff's angle, which the hero's front arm follows (hero.ts), and draw() puts the staff in
// that hand. One swing at a time: a new sweep restarts it. The corgi's Plasma Saber leaves an
// orange plasma arc, the Twin Saber's with a white-hot edge. `heat` (relicBlow.ts, set every
// frame) makes the crescent wider and brighter, with a bright edge, while the screen is quiet.
// The Thrust form jabs instead: the staff shoots out along the aim and back, over a narrow gold
// wedge with a bright edge at its reach and a streak down its middle.

const TRAIL = CORGI ? CORGI_FX.orange : 0xffd860;
/** The staff is held this far up the sprite (from the top), near its bottom end. */
const GRIP = 0.88;
/** Height of the trail's centre above the hero's feet. */
const TRAIL_Y = 18;
/** The staff's length as a share of the sweep's reach (the hand is already out from his body). */
const LENGTH = 0.82;
const TRAIL_ALPHA = 0.45;
/** The Ruyi Staff's ring: paler gold, a bright edge along its outside. */
const RUYI_TRAIL = CORGI ? CORGI_FX.hot : 0xffe9a0;
const RUYI_EDGE = CORGI ? 0xffffff : 0xfff8e0;
/** The plain staff's edge, bright in the opening and faint late. */
const EDGE = CORGI ? CORGI_FX.hot : 0xfff4c0;
/** The jab's staff as a share of its (long) reach, and how far the hand pushes it out at most. */
const JAB_LENGTH = 0.5;
const JAB_PUSH = 0.42;
/** The jab's wedge starts this far out (a share of its reach), clear of the hero. */
const JAB_INNER = 0.22;

export class StaffSwing {
  /** 0 the empty opening screen .. 1 a full late-game one; set by HitFeedback every frame. */
  heat = 0;
  private readonly staff: Sprite;
  private readonly trail = new Graphics();
  private arc: SwingArc | null = null;
  private t = 0;
  private ruyi = false;

  constructor(
    world: Container,
    private readonly tex: Texture,
    private readonly ruyiTex: Texture,
    private readonly trailZ: number,
  ) {
    this.staff = new Sprite(tex);
    this.staff.anchor.set(0.5, GRIP);
    this.staff.visible = false;
    this.trail.visible = false;
    this.trail.zIndex = trailZ;
    world.addChild(this.trail, this.staff);
  }

  /** A sweep landed: `brad` the aim (65536 per turn), `reach` in world units; `full` for the Ruyi Staff, `half` (brads) for the Thrust. */
  swing(brad: number, reach: number, full: boolean, facing: number, half?: number): void {
    this.arc = swingArc(brad, reach, full, facing, half);
    this.t = 0;
    this.ruyi = full;
    this.staff.texture = full ? this.ruyiTex : this.tex;
    this.staff.scale.set((reach * (half === undefined ? LENGTH : JAB_LENGTH)) / this.staff.texture.height);
  }

  /** Advances the swing; the staff's screen angle while it is out, else null. */
  advance(dt: number): number | null {
    const a = this.arc;
    if (!a) return null;
    this.t += dt;
    if (this.t >= a.swing + a.fade) {
      this.arc = null;
      this.staff.visible = this.trail.visible = false;
      return null;
    }
    // the jab's arm stays out along the aim while the staff slides
    return this.t < a.swing ? swingAngle(a, this.t / a.swing) : null;
  }

  /** Draws the staff from the hero's hand (`handX`, `handY`) and the trail round his feet. */
  draw(hx: number, hy: number, handX: number, handY: number, heroZ: number): void {
    const a = this.arc;
    if (!a) return;
    const k = Math.min(1, this.t / a.swing);
    const fade = Math.max(0, 1 - (this.t - a.swing) / a.fade);
    const angle = swingAngle(a, k);
    this.staff.visible = k < 1;
    const out = a.jab ? jabOut(k) * a.reach * JAB_PUSH : 0;
    this.staff.position.set(handX + Math.cos(angle) * out, handY + Math.sin(angle) * out);
    // the sprite points up: rotate its up axis onto the angle
    this.staff.rotation = angle + Math.PI / 2;
    this.staff.zIndex = heroZ + 0.5;

    if (a.jab) return this.drawJab(hx, hy - TRAIL_Y, a, angle, fade);
    // the crescent from where the swing began to where the staff is now
    const r = a.reach * 0.72;
    const from = Math.min(a.from, angle);
    const to = Math.max(a.from, angle);
    this.trail.visible = true;
    this.trail.zIndex = this.trailZ;
    const g = this.trail.clear();
    // wider and brighter on a quiet screen, its outer edge kept at the reach
    const w = a.reach * 0.4 * relicSize(this.heat);
    const mid = r + a.reach * 0.2 - w / 2;
    const alpha = 1.3 * relicAlpha(this.heat) * fade;
    if (!this.ruyi) {
      g.arc(hx, hy - TRAIL_Y, mid, from, to).stroke({ color: TRAIL, width: w, alpha: TRAIL_ALPHA * alpha, cap: 'butt' });
      g.arc(hx, hy - TRAIL_Y, r + a.reach * 0.2, from, to).stroke({ color: EDGE, width: 12, alpha: 0.9 * relicExtra(this.heat) * fade,
        cap: 'butt' });
      return;
    }
    g.arc(hx, hy - TRAIL_Y, mid, from, to).stroke({ color: RUYI_TRAIL, width: w, alpha: (TRAIL_ALPHA + 0.1) * alpha, cap: 'butt' });
    g.arc(hx, hy - TRAIL_Y, r + a.reach * 0.2, from, to).stroke({ color: RUYI_EDGE, width: 8, alpha: 0.9 * fade, cap: 'butt' });
  }

  /** The Thrust's wedge, all of it at once: flat gold, a bright rim at its reach, a streak along its aim. */
  private drawJab(x: number, y: number, a: SwingArc, aim: number, fade: number): void {
    this.trail.visible = true;
    this.trail.zIndex = this.trailZ;
    const g = this.trail.clear();
    const inner = a.reach * JAB_INNER;
    const alpha = relicAlpha(this.heat) * fade;
    g.arc(x, y, a.reach, a.from, a.to).arc(x, y, inner, a.to, a.from, true).closePath();
    g.fill({ color: TRAIL, alpha: TRAIL_ALPHA * 1.1 * alpha });
    g.arc(x, y, a.reach, a.from, a.to).stroke({ color: EDGE, width: 12, alpha: 0.9 * fade, cap: 'round' });
    g.moveTo(x + Math.cos(aim) * inner, y + Math.sin(aim) * inner).lineTo(x + Math.cos(aim) * a.reach, y + Math.sin(aim) * a.reach);
    g.stroke({ color: EDGE, width: 14 * relicSize(this.heat), alpha: 0.8 * fade, cap: 'round' });
  }
}
