import { Container, Sprite, type Text } from 'pixi.js';
import { FP, type Flyer, type MobKind, type SimEvent } from '@hk/engine';
import { t } from '../i18n';
import { COLORS } from '../ui/widgets/colors';
import { label } from '../ui/widgets/text';
import type { FxPool } from './fx';
import { lerpX, lerpY } from './fixedStep';
import type { MobLook } from './mobView';
import type { Shake } from './shake';
import { LOCAL } from './simEvents';

// The Holy Kick's look (engine kick.ts, docs/kick.md): the kicked bodies
// spinning through the horde with a short trail, a "×7" at his shoulder as the chain grows, a beat of
// hit-stop on the kick and a gold burst where a body meets a wall, an elite or the boss. The fat
// monk's belly bump rolls saffron rings out over the ground; the novice's flying kick leaves a
// trail of dust and white streaks behind him, and a gold ring where he comes down. The charge
// shows on the HUD's bead ring alone (ui/hud/hudKick.ts); a ring at the monk's feet as well was
// dropped, as it sat under his health bar and the horde's numbers (docs/art-direction.md section 12).

/** How fast a body spins, in turns a second. */
const SPIN = 2.2;
/** Real seconds the view stands still as the kick lands. */
const HIT_STOP = 0.06;
/** How long the chain counter stays up after its last step. */
const COUNTER_TIME = 0.9;
/** Where it stands from the monk's feet: over his right shoulder. */
const COUNTER_X = 130;
const COUNTER_Y = 130;
const GOLD = COLORS.gold;
const SAFFRON = 0xffb030;
/** Ground rings are drawn squashed like the spell fields (spellView.ts). */
const GROUND = 0.45;

export class KickView {
  private readonly bodies = new Map<number, Sprite>();
  private readonly counter: Text;
  private counterT = 0;
  private stop = 0;
  /** The local novice's flying kick while he is in the air: its direction (unit vector). */
  private dash: { x: number; y: number } | null = null;

  constructor(
    private readonly world: Container,
    private readonly look: (kind: MobKind) => MobLook,
    private readonly fx: FxPool,
    private readonly shake: Shake,
    counterZ: number,
  ) {
    this.counter = label('', 96, GOLD, { stroke: { color: COLORS.outline, width: 12 } }, true);
    this.counter.zIndex = counterZ;
    this.counter.visible = false;
    world.addChild(this.counter);
  }

  /** One of the kick's events (simEvents.ts). Positions arrive in FP. */
  on(e: SimEvent): void {
    switch (e.type) {
      case 'holyKick':
        if (e.owner !== LOCAL) break;
        this.stop = HIT_STOP;
        this.shake.punch(e.dx, e.dy, 26);
        this.fx.emit({ shape: 'glow', x: e.x / FP, y: e.y / FP - 50, vx: 0, vy: 0, life: 0.14, size0: 170, size1: 60, rotation: 0, spin: 0,
          drag: 1, color: 0xffffff, alpha: 0.95 }, true);
        this.fx.emit({ shape: 'ring', x: e.x / FP, y: e.y / FP - 50, vx: 0, vy: 0, life: 0.25, size0: 40, size1: 260, rotation: 0, spin: 0,
          drag: 1, color: GOLD, alpha: 0.9 }, true);
        break;
      case 'kickRing': {
        if (e.owner !== LOCAL) break;
        this.stop = HIT_STOP;
        this.shake.blow(12);
        const x = e.x / FP, y = e.y / FP, r = e.radius / FP;
        for (let k = 0; k < 2; k++) {
          this.fx.emit({ shape: 'ring', x, y, vx: 0, vy: 0, life: 0.3 + k * 0.1, size0: 60, size1: r * 2 * (1 - k * 0.2), rotation: 0,
            spin: 0, drag: 1, color: k ? 0xffffff : SAFFRON, alpha: 0.9 - k * 0.2, aspect: GROUND }, true);
        }
        this.fx.emit({ shape: 'glow', x, y: y - 50, vx: 0, vy: 0, life: 0.16, size0: 220, size1: 80, rotation: 0, spin: 0, drag: 1,
          color: 0xfff4c0, alpha: 0.9 }, true);
        break;
      }
      case 'kickDash': {
        if (e.owner !== LOCAL) break;
        const n = Math.hypot(e.dx, e.dy) || 1;
        this.dash = { x: e.dx / n, y: e.dy / n };
        this.shake.punch(e.dx, e.dy, 14);
        this.fx.emit({ shape: 'glow', x: e.x / FP, y: e.y / FP - 50, vx: 0, vy: 0, life: 0.14, size0: 150, size1: 50, rotation: 0, spin: 0,
          drag: 1, color: 0xffffff, alpha: 0.9 }, true);
        break;
      }
      case 'kickDashEnd': {
        if (e.owner !== LOCAL) break;
        this.dash = null;
        if (!e.stopped && e.hits === 0) break;
        this.stop = HIT_STOP;
        this.shake.blow(e.stopped ? 14 : 8);
        this.fx.emit({ shape: 'ring', x: e.x / FP, y: e.y / FP, vx: 0, vy: 0, life: 0.3, size0: 40, size1: 300, rotation: 0, spin: 0,
          drag: 1, color: GOLD, alpha: 0.9, aspect: GROUND }, true);
        break;
      }
      case 'kickChain':
        if (e.owner !== LOCAL || e.n < 2) break;
        this.counter.text = t('gear.count', { n: e.n });
        this.counter.scale.set(1 + Math.min(0.6, e.n * 0.05) + 0.35);
        this.counterT = COUNTER_TIME;
        break;
      case 'kickBurst': {
        this.shake.blow(e.wall ? 16 : 10);
        const x = e.x / FP, y = e.y / FP, r = e.radius / FP;
        for (let k = 0; k < 3; k++) {
          this.fx.emit({ shape: 'ring', x, y: y - 30, vx: 0, vy: 0, life: 0.3 + k * 0.1, size0: 40, size1: r * 2 * (0.6 + k * 0.25),
            rotation: 0, spin: 0, drag: 1, color: k === 1 ? 0xffffff : GOLD, alpha: 0.9 - k * 0.2, aspect: 0.6 }, true);
        }
        this.fx.emit({ shape: 'glow', x, y: y - 30, vx: 0, vy: 0, life: 0.2, size0: r * 1.4, size1: r * 0.4, rotation: 0, spin: 0, drag: 1,
          color: 0xfff4c0, alpha: 0.8 }, true);
        break;
      }
    }
  }

  /** The hit-stop: true while the view should stand still this frame (real seconds). */
  hold(real: number): boolean {
    if (this.stop <= 0) return false;
    this.stop -= real;
    return true;
  }

  draw(flyers: readonly Flyer[], alpha: number, dt: number, hx: number, hy: number): void {
    this.drawBodies(flyers, alpha, dt);
    if (this.dash && dt > 0) this.trail(this.dash, hx, hy);
    this.counterT = Math.max(0, this.counterT - dt);
    this.counter.visible = this.counterT > 0;
    if (!this.counter.visible) return;
    // pops in large, settles, and fades out at the end
    const s = this.counter.scale.x;
    this.counter.scale.set(s + (1 - s) * Math.min(1, dt * 12));
    this.counter.alpha = Math.min(1, this.counterT / 0.25);
    // beside his head, over neither his face nor the banner above it (ui/hud/hudLayout.ts)
    this.counter.position.set(hx + COUNTER_X, hy - COUNTER_Y);
  }

  /** Dust at the flying novice's feet and white streaks thrown back from his chest. */
  private trail(d: { x: number; y: number }, hx: number, hy: number): void {
    this.fx.emit({ shape: 'puff', x: hx, y: hy - 10, vx: 0, vy: 0, life: 0.3, size0: 70, size1: 20, rotation: 0, spin: 0, drag: 1,
      color: 0xfff4c0, alpha: 0.6 });
    for (const side of [-1, 1]) {
      const ox = -d.y * side * 40, oy = d.x * side * 40;
      this.fx.emit({ shape: 'band', x: hx + ox - d.x * 60, y: hy - 60 + oy - d.y * 60, vx: -d.x * 300, vy: -d.y * 300, life: 0.16,
        size0: 90, size1: 30, rotation: Math.atan2(d.y, d.x), spin: 0, drag: 1, color: 0xffffff, alpha: 0.85, aspect: 0.14 });
    }
  }

  private drawBodies(flyers: readonly Flyer[], alpha: number, dt: number): void {
    const seen = new Set<number>();
    for (const f of flyers) {
      seen.add(f.id);
      let s = this.bodies.get(f.id);
      if (!s) {
        const look = this.look(f.kind);
        const tex = look.sheet.textures[0];
        s = new Sprite(tex);
        s.anchor.set(0.5);
        s.scale.set(look.height / tex.height);
        if (look.tint !== undefined) s.tint = look.tint;
        this.bodies.set(f.id, s);
        this.world.addChild(s);
      }
      const x = lerpX(f, alpha), y = lerpY(f, alpha) - 60;
      s.position.set(x, y);
      s.rotation += (f.vx >= 0 ? 1 : -1) * SPIN * 2 * Math.PI * dt;
      s.zIndex = y + 60;
      this.fx.emit({ shape: 'puff', x, y, vx: 0, vy: 0, life: 0.22, size0: 46, size1: 12, rotation: 0, spin: 0, drag: 1, color: 0xfff4c0,
        alpha: 0.55 });
    }
    for (const [id, s] of this.bodies) {
      if (seen.has(id)) continue;
      s.destroy();
      this.bodies.delete(id);
    }
  }

  destroy(): void {
    for (const s of this.bodies.values()) s.destroy();
    this.bodies.clear();
  }
}
