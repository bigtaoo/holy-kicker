import { Container, Graphics } from 'pixi.js';
import { FP, LATE, MAP_RULES, TRIG_ONE, type Ground, type Hazard, type HazardKind, type Mob, type Prop } from '@hk/engine';
import { SHADOW_Z } from './shadow';
import { hazardGlow, warnShare } from './groundLook';

// Placeholder look of the late ground (docs/content.md "Map mechanics", "Late mobs") until its
// art lands: flat Graphics redrawn each frame, cold for the enemies' danger, warm gold for the
// incense altar. A hazard warns as a ring filling in, then strikes as a filled floor; a band (the
// ghost soldiers' column) is a rectangle along its way. Props: a gas bubble, an ice pillar, a vent.

/** Each hazard's colour: cold teal, purple and grey (docs/art-direction.md, enemies stay cold). */
const HAZARD: Record<HazardKind, number> = {
  mask: 0xa070f0,
  trail: 0x7a50c8,
  fuse: 0x60c8d8,
  gas: 0x7fa890,
  soldiers: 0x8a9ab8,
  vent: 0x50c0e8,
};
const OUTLINE = 0x140c18;
const ALTAR = 0xf2b33d;
const BUBBLE = 0x8fb8a0;
const PILLAR = 0xb8e0f0;
const VENT = 0x283848;

export class GroundView {
  /** On the ground with the shadows, so the horde stands on it. */
  private readonly floor = new Graphics();
  /** Props stand among the bodies, sorted at their feet. */
  private readonly props = new Container();
  private readonly propG: Graphics[] = [];

  constructor(world: Container) {
    this.floor.zIndex = SHADOW_Z + 0.6;
    this.props.zIndex = SHADOW_Z + 0.7;
    world.addChild(this.floor, this.props);
  }

  draw(g: Ground, mobs: readonly Mob[], alpha: number): void {
    const f = this.floor.clear();
    const a = g.altar;
    if (a) {
      const k = MAP_RULES.altar;
      const x = a.x / FP;
      const y = a.y / FP;
      const r = k.radius / FP;
      // the ring dims as it burns out; the arc fills while a hero stands in it
      const life = Math.min(1, a.life / (k.life / 4));
      f.circle(x, y, r).fill({ color: ALTAR, alpha: 0.1 * life }).stroke({ color: ALTAR, width: 8, alpha: 0.4 + 0.5 * life });
      if (a.t > 0) f.arc(x, y, r - 14, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * a.t) / k.need).stroke({ color: 0xfff0b0, width: 14 });
    }
    for (const h of g.hazards) this.hazard(f, h, alpha);
    // a fuse ghost is about to blow whenever its clock runs (lit and dashing below 0, a standing
    // countdown above 0); a mask dancer while it marks (below 0)
    for (const m of mobs) if (m.hp > 0 && (m.kind === 'fuse' ? m.t !== 0 : m.kind === 'mask' && m.t < 0)) this.mark(f, m);
    this.drawProps(g.props);
  }

  private hazard(f: Graphics, h: Hazard, alpha: number): void {
    const color = HAZARD[h.kind];
    const age = h.age + alpha;
    const w = warnShare(age, h.warn);
    const glow = hazardGlow(age, h.warn, h.life);
    if (h.len === 0) {
      const x = h.x / FP;
      const y = h.y / FP;
      const r = h.radius / FP;
      f.circle(x, y, r).stroke({ color: OUTLINE, width: 9, alpha: 0.5 * glow }).circle(x, y, r).stroke({ color, width: 5, alpha: glow });
      f.circle(x, y, r * w).fill({ color, alpha: (w < 1 ? 0.22 : 0.38) * glow });
      return;
    }
    // a band moving along (dx, dy) once its warning is over
    const step = age >= h.warn && h.speed > 0 ? (h.speed * alpha) / FP : 0;
    const ux = h.dx / TRIG_ONE;
    const uy = h.dy / TRIG_ONE;
    const cx = h.x / FP + ux * step;
    const cy = h.y / FP + uy * step;
    const l = h.len / FP;
    const r = h.radius / FP;
    const pts = [
      cx - ux * l - uy * r, cy - uy * l + ux * r,
      cx + ux * l - uy * r, cy + uy * l + ux * r,
      cx + ux * l + uy * r, cy + uy * l - ux * r,
      cx - ux * l + uy * r, cy - uy * l - ux * r,
    ];
    f.poly(pts).fill({ color, alpha: (w < 1 ? 0.14 : 0.32) * glow }).stroke({ color, width: 6, alpha: glow });
  }

  /** A late mob about to act: a lit fuse ghost's blast ring (filling as its standing countdown runs out), a mask dancer's wind-up. */
  private mark(f: Graphics, m: Mob): void {
    const x = m.x / FP;
    const y = m.y / FP;
    if (m.kind === 'fuse') {
      const r = LATE.fuse.radius / FP;
      f.circle(x, y, r).stroke({ color: HAZARD.fuse, width: 4, alpha: 0.6 });
      if (m.t > 0) f.circle(x, y, r * (1 - Math.min(1, m.t / LATE.fuse.mark))).fill({ color: HAZARD.fuse, alpha: 0.25 });
      else if (m.vx !== 0 || m.vy !== 0) f.moveTo(x, y).lineTo(x + (m.vx * -m.t) / FP, y + (m.vy * -m.t) / FP).stroke({ color: HAZARD.fuse, width: 10, alpha: 0.35 });
    } else if (m.kind === 'mask') f.circle(x, y - 40, 60).stroke({ color: HAZARD.mask, width: 6, alpha: 0.7 });
  }

  private drawProps(ps: readonly Prop[]): void {
    while (this.propG.length < ps.length) this.propG.push(this.props.addChild(new Graphics()));
    this.propG.forEach((g, i) => {
      const q = ps[i];
      g.visible = !!q;
      if (!q) return;
      g.clear().position.set(q.x / FP, q.y / FP);
      g.zIndex = q.y / FP;
      const r = q.radius / FP;
      // worn by a hero's touch, it shrinks a little before it breaks
      const k = q.kind === 'vent' ? 1 : 0.7 + (0.3 * q.hp) / MAP_RULES.kick;
      if (q.kind === 'bubble') {
        g.circle(0, -r * k, r * k).fill({ color: BUBBLE, alpha: 0.8 }).stroke({ color: OUTLINE, width: 5 });
        g.circle(-r * 0.35 * k, -r * 1.35 * k, r * 0.22 * k).fill({ color: 0xffffff, alpha: 0.7 });
      } else if (q.kind === 'pillar') {
        g.ellipse(0, 0, r, r * 0.45).fill({ color: OUTLINE, alpha: 0.35 });
        g.rect(-r * 0.7 * k, -r * 3 * k, r * 1.4 * k, r * 3 * k).fill(PILLAR).stroke({ color: OUTLINE, width: 5 });
      } else {
        g.ellipse(0, 0, r, r * 0.5).fill(VENT).stroke({ color: OUTLINE, width: 5 });
        g.ellipse(0, 0, r * 0.5, r * 0.25).fill({ color: HAZARD.vent, alpha: 0.6 });
      }
    });
  }
}
