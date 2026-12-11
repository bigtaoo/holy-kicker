import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { BELL, crackAt, FP, GOLEM, nightImmune, OGRE, PUPPETEER, TRIG_ONE, TURTLE, leashed, type Boss as BossState, type NightKind,
  type NightMove, type Prop } from '@hk/engine';
import { BossBar } from './bossBar';
import { BossFall, placeFallen } from './bossFall';
import type { FxPool } from './fx';
import { lerpX, lerpY } from './fixedStep';
import type { MobSheet } from './mobView';
import { galeBand, icePillar, leash, strikeCircle, tollRing, type Lee } from './nightDecals';
import { SHADOW_Z, makeShadow } from './shadow';
import { FLIP_LIFT, FLIP_SY, flippedEyes } from './nightSize';
import { lane } from './telegraph';
import { ZONE_TOP_Z } from './threatView';

// A night boss on screen (engine night.ts; docs/enemies.md "Night bosses"), drawn from the sim's
// boss: its baked cutout-rig sheet (art/ch1-ch4/mobs/, chapterArt.ts nightPiece; the corgi's builds tint the jiangshi), its warning
// marks on the floor (nightDecals.ts) and its bar, which goes grey with a padlock while no blow gets
// through and pulses while blows count more. The bell rises before it drops and shakes while stuck;
// the softshell squashes into its shell, spins, and lies on its back with crossed-out eyes; the
// ogre's ice pillars stand among the bodies; the puppeteer's leash runs to the hero; the stone fiend
// rears up while the circles of its crack light up one by one, and sags while stuck. Same surface
// as the other boss views, so BossStage drives it.

const OUTLINE = 0x140c18;
const HURT_TINT_TIME = 0.15;
/** Each boss's multiply tint over the stand-in sheet (no art of its own): verdigris, slate teal, grey-white fur, grey violet. */
const STAND_IN_TINT: Record<NightKind, number> = { bell: 0x5fb0a0, turtle: 0x6f9a9a, ogre: 0xd8dde4, puppeteer: 0xa898c0, golem: 0x9aa2ac };
/** Each boss's strike colour, for the rings and puffs of its blows (cold, the enemies' side). */
const STRIKE: Record<NightKind, number> = { bell: 0x7fd8c0, turtle: 0x9fe0e6, ogre: 0xdff2fa, puppeteer: 0xc8b8f0, golem: 0xb8c4d0 };
/** How much the stone fiend rears up as it winds up its stamp. */
const REAR = 0.12;
/** How high the bell lifts before it drops, in world units. */
const LIFT = 240;

export class NightView {
  readonly view = new Container();
  private readonly bar: BossBar;
  readonly hud: Container;
  private readonly sprite: Sprite;
  private readonly shadow: Sprite;
  /** The X eyes of the flipped softshell. */
  private readonly eyes = new Graphics();
  /** Warning marks on the floor, over the bodies like the other telegraphs. */
  private readonly marks = new Graphics();
  /** The ogre's ice pillars, standing among the bodies. */
  private readonly pillars = new Container();
  private readonly pillarG: Graphics[] = [];
  private readonly scale: number;
  private readonly fall = new BossFall();
  private facing = -1;
  private tint = 0;
  /** The sprite's resting tint: white over its own art. */
  private readonly base: number;
  private time = 0;
  private spin = 0;

  constructor(readonly kind: NightKind, private readonly sheet: MobSheet, private readonly own: boolean, world: Container,
    shadowTex: Texture, readonly height: number, private readonly fx: FxPool) {
    this.bar = new BossBar(`boss.${kind}`);
    this.base = own ? 0xffffff : STAND_IN_TINT[kind];
    this.hud = this.bar.view;
    const m = sheet.meta;
    this.sprite = new Sprite(sheet.textures[0]);
    this.sprite.anchor.set(m.anchor[0] / m.frameW, m.anchor[1] / m.frameH);
    this.scale = height / m.height;
    this.eyes.visible = false;
    this.view.addChild(this.sprite, this.eyes);
    this.shadow = makeShadow(shadowTex, height * 0.36, height * 0.09);
    this.marks.zIndex = ZONE_TOP_Z;
    this.pillars.zIndex = SHADOW_Z + 0.7;
    world.addChild(this.shadow, this.pillars, this.view, this.marks);
  }

  draw(b: BossState, alpha: number, dt: number, hx: number, hy: number, props: readonly Prop[]): void {
    const x = lerpX(b, alpha);
    const y = lerpY(b, alpha);
    const n = b.night;
    this.time += dt;
    const pose = this.fall.step(b.phase === 'down', dt);
    if (b.phase === 'walk' && Math.abs(hx - x) > 30) this.facing = hx < x ? -1 : 1;
    const m = this.sheet.meta;
    this.sprite.texture = this.sheet.textures[Math.floor(this.time * m.fps) % m.frames];
    if (this.tint > 0) this.tint = Math.max(0, this.tint - dt);
    this.sprite.tint = flash(this.tint / HURT_TINT_TIME, this.base);
    placeFallen(this.view, this.shadow, pose, x, y);
    this.pose(b, alpha, dt);
    const g = this.marks.clear();
    if (n && b.phase !== 'down') this.drawMarks(g, b, x, y, alpha, hx, hy, props);
    this.drawPillars(b.phase === 'down' ? [] : (n?.pillars ?? []));
    this.bar.set(b.hp, b.maxHp);
    this.bar.state(nightImmune(b), (n?.weak ?? 0) > 0 && b.phase !== 'down', dt);
  }

  /** The body's own motion: the bell's lift and shake, the softshell's shell, spin and flip. */
  private pose(b: BossState, alpha: number, dt: number): void {
    const n = b.night;
    const s = this.scale;
    const sp = this.sprite;
    const sx = -this.facing * s;
    let sy = s;
    sp.position.set(0, 0);
    sp.rotation = 0;
    this.eyes.visible = false;
    if (n && b.phase !== 'down') {
      const weak = n.weak > 0;
      if (this.kind === 'bell') {
        if (b.phase === 'windup' && n.move === 'drop') sp.y = -LIFT * Math.min(1, (b.t + alpha) / BELL.lift);
        if (weak) sp.x = Math.sin(this.time * 40) * 5;
      } else if (this.kind === 'turtle') {
        const shell = nightImmune(b);
        if (shell) {
          sy *= 0.62;
          if (b.phase === 'act' && b.t > TURTLE.aim) this.spin += dt * 18;
          sp.rotation = Math.sin(this.spin) * 0.25;
        } else if (weak && b.phase === 'recover') {
          // flipped: on its back, legs up, eyes crossed out
          sy = s * FLIP_SY;
          sp.y = -this.height * FLIP_LIFT;
          this.drawEyes(sx > 0 ? 1 : -1);
        }
      } else if (this.kind === 'ogre' && weak) sy *= 1 + 0.04 * Math.sin(this.time * 6);
      else if (this.kind === 'golem') {
        if (b.phase === 'windup') sy *= 1 + REAR * Math.min(1, (b.t + alpha) / (n.move === 'quake' ? GOLEM.quakeWindup : GOLEM.rockWindup));
        else if (weak) sy *= 0.94;
      }
    }
    sp.scale.set(sx, sy);
    this.shadow.alpha = this.kind === 'bell' && sp.y < 0 ? 0.6 : 1;
  }

  /** Crossed-out eyes over the flipped body; `side` is the sheet's x sign (1 drawn as baked, facing left). */
  private drawEyes(side: number): void {
    const e = this.eyes.clear();
    this.eyes.visible = true;
    const h = this.height;
    const r = h * 0.05;
    // the softshell's own eye is baked into its sheet's meta (art/monk/mobs/softshell.json "eyes")
    for (const [fx, fy] of flippedEyes(this.own, this.sheet.meta.eyes, side)) {
      const ex = fx * h;
      const ey = fy * h;
      e.moveTo(ex - r, ey - r).lineTo(ex + r, ey + r).moveTo(ex + r, ey - r).lineTo(ex - r, ey + r);
    }
    e.stroke({ color: OUTLINE, width: 9, cap: 'round' });
  }

  private drawMarks(g: Graphics, b: BossState, x: number, y: number, alpha: number, hx: number, hy: number, props: readonly Prop[]): void {
    const n = b.night!;
    const t = b.t + alpha;
    if (this.kind === 'bell' && b.phase === 'windup') {
      if (n.move === 'toll') tollRing(g, x, y, BELL.inner / FP, BELL.outer / FP, t / BELL.toll);
      else if (n.move === 'drop') strikeCircle(g, b.zoneX / FP, b.zoneY / FP, BELL.dropRadius / FP, t / BELL.lift);
    } else if (this.kind === 'turtle' && b.phase === 'act' && n.move === 'spin' && b.t <= TURTLE.aim) {
      const len = (TURTLE.spinSpeed * TURTLE.roll) / FP;
      lane(g, x, y, n.dx / TRIG_ONE, n.dy / TRIG_ONE, len, TURTLE.radius / FP, t / TURTLE.aim, 'arrow');
    } else if (this.kind === 'ogre') {
      for (const q of n.pillars) if (!q.solid) strikeCircle(g, q.x / FP, q.y / FP, q.radius / FP, q.t / OGRE.warn);
      if (b.phase === 'windup' && n.move === 'gale') {
        const lees: Lee[] = [];
        for (const q of [...n.pillars, ...props]) {
          if (q.kind === 'pillar' && q.solid && q.hp > 0) lees.push({ x: q.x / FP, y: q.y / FP, r: (q.radius + OGRE.leeMargin) / FP });
        }
        galeBand(g, x, y, n.dx / TRIG_ONE, n.dy / TRIG_ONE, OGRE.length / FP, OGRE.half / FP, lees, t / OGRE.gale);
      }
    } else if (this.kind === 'golem' && b.phase === 'windup' && n.move === 'quake') {
      // the crack's circles light up from its feet out, the last as the stamp falls
      const k = t / GOLEM.quakeWindup;
      for (let i = 0; i < GOLEM.quakes; i++) {
        const at = crackAt(b, i);
        strikeCircle(g, at.x / FP, at.y / FP, GOLEM.quakeRadius / FP, Math.min(1, Math.max(0, k * GOLEM.quakes - i)) * 0.5);
      }
    } else if (this.kind === 'puppeteer' && leashed(b)) {
      leash(g, x, y, hx, hy, PUPPETEER.leashDist / FP, t / PUPPETEER.leash);
    }
  }

  private drawPillars(ps: readonly Prop[]): void {
    const solid = ps.filter((q) => q.solid);
    while (this.pillarG.length < solid.length) this.pillarG.push(this.pillars.addChild(new Graphics()));
    this.pillarG.forEach((g, i) => {
      const q = solid[i];
      g.visible = !!q;
      if (!q) return;
      g.clear().position.set(q.x / FP, q.y / FP);
      g.zIndex = q.y / FP;
      icePillar(g, 0, 0, q.radius / FP);
    });
  }

  show(on: boolean): void {
    this.view.visible =
      this.shadow.visible =
      this.hud.visible =
      this.marks.visible =
      this.pillars.visible =
        on;
  }

  /** Its wind-up began; the marks show from the sim state. */
  windup(_b: BossState): void {}

  hit(b: BossState): number {
    // the shell turns blows aside: no hurt flash, a glint instead
    if (nightImmune(b)) this.ring(b.x / FP, b.y / FP - this.height * 0.3, 40, 90, 0xffffff, 0.2);
    else this.tint = HURT_TINT_TIME;
    return this.height;
  }

  /** One of its attacks struck (or a leash broke) at (x, y), world units. */
  struck(move: NightMove, x: number, y: number): void {
    const c = STRIKE[this.kind];
    if (move === 'toll') this.ring(x, y, BELL.inner / FP, BELL.outer / FP, c, 0.45);
    else if (move === 'gale') {
      for (let k = 0; k < 8; k++) this.fx.puff(x + (Math.random() - 0.5) * 300, y + (Math.random() - 0.5) * 300);
    } else if (move === 'leash') this.ring(x, y - 120, 40, 240, c, 0.3);
    else if (move === 'quake') {
      this.ring(x, y, 60, 260, c, 0.4);
      for (let k = 0; k < 6; k++) this.fx.puff(x + (k - 2.5) * 50, y + (k % 2) * 20);
    } // the drop's landing is drawn once, by the boss slam it also sends (BossStage → impact)
    else if (move !== 'drop') this.ring(x, y, 40, 160, c, 0.3);
  }

  down(b: BossState): void {
    this.marks.clear();
    for (let i = 0; i < 6; i++) this.fx.puff(b.x / FP + (i - 2.5) * 40, b.y / FP - (i % 2) * 60);
  }

  back(): void {}

  layout(playW: number, scale: number): void {
    this.bar.layout(playW, scale);
  }

  /** The bell landed at (x, y), world units, over radius r. */
  impact(x: number, y: number, r: number): void {
    this.ring(x, y, r * 0.6, r * 1.8, STRIKE[this.kind], 0.35);
    for (let i = 0; i < 6; i++) this.fx.puff(x + Math.cos(i) * r * 0.6, y + Math.sin(i) * r * 0.3);
  }

  private ring(x: number, y: number, r0: number, r1: number, color: number, life: number): void {
    this.fx.emit({ shape: 'ring', x, y, vx: 0, vy: 0, life, size0: r0, size1: r1, rotation: 0, spin: 0, drag: 1, color, alpha: 0.9,
      aspect: 0.5 });
  }
}

/** `base` at 0; a pale cold flash at 1. */
function flash(k: number, base: number): number {
  const ch = (shift: number, to: number) => {
    const c = (base >> shift) & 0xff;
    return Math.round(c + (to - c) * k);
  };
  return (ch(16, 195) << 16) | (ch(8, 195) << 8) | ch(0, 255);
}
