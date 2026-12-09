import { Graphics, Sprite, type Container, type Texture } from 'pixi.js';
import { CASTER, EMERGE, FP, FROST, HERO, SHOOTER, TEMPLE, frozen, rising, rolled, underground, type Mob, type MobKind } from '@hk/engine';
import type { FxPool } from './fx';
import { lerpX, lerpY } from './fixedStep';
import { marketPeakLines } from './marketPeakFx';
import { beatRing, lane } from './telegraph';
import { depthShade, settleWalk, swaysOnFeet } from './mobAnim';
import { MobView, type MobLook } from './mobView';
import { BOSS_SIZE, NIGHT_SCALE } from './nightSize';
import { rimOffsets } from './outline';
import { dangerColor, dangerShapes, vision } from '../ui/layout/vision';
import { SHADOW_Z, ShadowBatch } from './shadow';
import { THREAT_REACH } from './threat';
import type { Viewport } from './viewport';

// Draws the horde: one MobView per sim mob, made when the mob joins (a mob keeps its kind for
// the run), plus chapter 2's tells. A water ghost under the ground is hidden; on its last
// stretch down there its mark shows on the ground (rings in the enemy-attack violet rippling
// in, the disc filling as it nears), and it rises with a splash. A toad about to spit swells.
// Chapter 3: an ice wraith swells as it raises its arms (its frost circle is the threat
// layer's), a mob a howl drives runs its cycle fast and kicks up snow, and a fallen skeleton
// or shard lies hidden under the ground until the witch calls it up again. Chapter 4: a paper
// effigy tears into flying scraps of paper as it falls (its scraps are small effigies).
// The marsh's clam is drawn open over its pearl while it sits (its alt sheet); the snow's
// snowball grows as it rolls, a frost child breathes a pale ring of frost on the ground (its
// slowing reach), and an ice tomb trembles as it is about to break, then runs as the freed jiangshi.
// Chapter 4's black Wuchang is drawn from its look's alt sheet, the peddler faces the way it flees
// and an umbrella the way it flies; the chains, beams and hook lines lie on the ground marks (marketPeakFx.ts).
// A mob that just hurt the hero, or rose beside him, wears a red rim (threat.ts): its white
// silhouette stamped round it, tinted, just under it, from a pool, as only a few ever wear one.
//
// A mob outside the view (by more than a mob's size) is still stepped, so it comes back in at
// its true place and pose, but not drawn. The view is the world's transform as the last frame
// left it (the camera is set after the figures are drawn); the margin covers a frame's move.

/** In-world height by mob kind. */
export const MOB_HEIGHT: Record<MobKind, number> = {
  chaser: 80,
  runner: 76,
  swarm: 62,
  emerger: 84,
  shooter: 66,
  wolf: 70,
  caster: 90,
  skeleton: 84,
  shard: 50,
  effigy: 86,
  scrap: 48,
  monk: 84,
  jar: 82,
  rat: 52,
  hungry: 86,
  crow: 78,
  beast: 112,
  clam: 84,
  leech: 80,
  mosquito: 46,
  snowball: 84,
  frostchild: 72,
  icetomb: 96,
  wuchang: 104,
  umbrella: 84,
  peddler: 84,
  drum: 100,
  eyepillar: 130,
  hook: 92,
  mask: 108,
  serpent: 84,
  fuse: 80,
  // the puppeteer's puppets stand as tall as he does (drawn at the scene's bossSize, cast.ts)
  puppet: BOSS_SIZE * NIGHT_SCALE.puppeteer,
};
const FOX_TINT = 0xc8a8ff;
const VIOLET = 0xb04cff;
const OUTLINE = 0x140c18;
const SPLASH = 0x9fe0e6;
/** The rising ghost's ring: a red violet, hotter than the spells' gold and the enemies' violet. */
const MARK_RING = 0xff3c8c;
/**
 * The threats' rim: the danger colour, like their eyes, this wide in world units, stamped this many
 * times round. Where the palette asks for a shape cue (vision.ts) it is doubled: a dark ring, then a
 * second danger ring outside it, so the rim reads by its shape as well as its hue.
 */
const RIM_OFFSETS = rimOffsets(6, 10);
const RIM_GAP = rimOffsets(11, 12);
const RIM_OUTER = rimOffsets(16, 14);
const RIM_DARK = 0x1a1420;
/** How much a toad swells at the end of its wind-up. */
const SWELL = 0.22;
/** An ice wraith's swell at the end of its wind-up. */
const CAST_SWELL = 0.15;
/** A hungry ghost grows this much for each point of experience it ate, up to GORGED. */
const GULP_SWELL = 0.03;
const GORGED = 0.45;
/** A night crow's dive lane: this far to each side of its line, world units (as near as a mob's touch hurts, engine HERO.hurtDist). */
const DIVE_HALF = HERO.hurtDist / FP;
/** A drum's beat ring runs out over this many seconds. */
const BEAT_LIFE = 0.45;
/** How much a fully rolled snowball has grown. */
const ROLL_SWELL = 0.45;
/** The frost child's breath on the ground, and an ice tomb's tremble: this many ticks before it breaks, this far at most. */
const FROST_RING = 0xd8ecff;
const TREMBLE_TICKS = 45;
const TREMBLE = 3;
/** A hasted mob's cycle runs this much faster, and kicks up this many snow puffs a second. */
const HASTE_CYCLE = 1.7;
const HASTE_PUFFS = 5;
const SNOW = 0xc8d4ec;
const PAPER = 0xc4ccdc;
/** World units past the view's edge a mob is still drawn: more than any mob's frame reaches from its feet. */
const CULL_MARGIN = 300;

export interface HordeOptions {
  calm: boolean;
  settle: boolean;
  sway: boolean;
  foxTint: boolean;
}

export class HordeView {
  private readonly mobs: MobView[] = [];
  /** The kind each view was made for. */
  private readonly kinds: MobKind[] = [];
  private readonly marks = new Graphics();
  /** Marks were drawn last frame: clearing an empty Graphics still makes Pixi rebuild it. */
  private marked = false;
  /** Every shown mob's ground shadow, at the shadows' depth: the world does not sort them one by one. */
  private readonly shadows: ShadowBatch;
  /** The world's transform has been set by a frame's camera, so it can be culled against. */
  private placed = false;
  /** The red rims' stamps; the first `rimsUsed` are shown this frame. */
  private readonly rims: Sprite[] = [];
  private rimsUsed = 0;
  /** Drumbeats' rings still running out, oldest first. */
  private readonly beats: { x: number; y: number; r: number; age: number }[] = [];
  /** Where the hero was last drawn, to find the mobs touching him. */
  private hx = NaN;
  private hy = NaN;
  /** The run was won: the horde fell with the last boss and is drawn no more. */
  routed = false;

  constructor(
    private readonly world: Container,
    private readonly looks: Record<MobKind, MobLook[]>,
    private readonly opts: HordeOptions,
    private readonly fx: FxPool,
  ) {
    // on the ground, so the horde stands on it, but over the spells' fields and rings, so it shows through them
    this.marks.zIndex = SHADOW_Z + 1.25;
    // over the other shadows (the hero's, the bosses'), as when each mob's shadow joined the world after them
    // (the horde's looks share one shadow texture)
    this.shadows = new ShadowBatch(Object.values(looks)[0][0].shadowTex);
    this.shadows.view.zIndex = SHADOW_Z + 0.25;
    world.addChild(this.shadows.view, this.marks);
  }

  /** A view for mob `i`, of `kind`: the kind's looks are dealt out by index. */
  private viewOf(i: number, kind: MobKind): MobView {
    const look = this.looks[kind][i % this.looks[kind].length];
    const v = new MobView(look, this.world, this.opts.calm, this.shadows);
    // a multiply tint is free: it turns the pale fox lavender, away from the teal jiangshi
    if (this.opts.foxTint && kind === 'runner') v.tint(FOX_TINT);
    if (look.tint !== undefined) v.tint(look.tint);
    this.kinds[i] = kind;
    return v;
  }

  /** The first look of a kind of mob (a kicked body's, kickView.ts). */
  lookOf(kind: MobKind): MobLook {
    return this.looks[kind][0];
  }

  /** The view of mob i, if it has one yet. */
  at(i: number): MobView | undefined {
    return this.mobs[i];
  }

  /** The hero was hurt by the horde: every shown mob touching him becomes a threat. */
  threaten(): void {
    const reach = THREAT_REACH * THREAT_REACH;
    for (const v of this.mobs) {
      if (!v.sprite.visible) continue;
      const { x, y } = v.sprite.position;
      if ((x - this.hx) ** 2 + (y - this.hy) ** 2 <= reach) v.threaten();
    }
  }

  /** Water ghost `index` rose at (x, y), world units: a threat whether it caught the hero or not. */
  emerge(x: number, y: number, index = -1): void {
    this.mobs[index]?.threaten();
    const r = EMERGE.grab / FP;
    this.fx.emit({ shape: 'ring', x, y, vx: 0, vy: 0, life: 0.3, size0: r * 0.6, size1: r * 2, rotation: 0, spin: 0, drag: 1, color: SPLASH,
      alpha: 0.9, aspect: 0.45 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.random() * 0.5;
      const v = 160 + Math.random() * 120;
      this.fx.emit({
        shape: 'puff',
        x,
        y: y - 10,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.5 - 140,
        life: 0.35,
        size0: 14,
        size1: 4,
        rotation: 0,
        spin: 0,
        drag: 0.05,
        color: SPLASH,
        alpha: 0.95,
      });
    }
  }

  /** `vp` and the world's transform give the view to cull against (nothing is culled without it). */
  draw(mobs: readonly Mob[], alpha: number, dt: number, hx: number, hy: number, vp?: Viewport): void {
    while (this.mobs.length < mobs.length) this.mobs.push(this.viewOf(this.mobs.length, mobs[this.mobs.length].kind));
    const g = this.marks;
    if (this.marked) g.clear();
    this.marked = false;
    this.hx = hx;
    this.hy = hy;
    this.shadows.begin();
    this.rimsUsed = 0;
    if (this.routed) {
      for (const v of this.mobs) v.setVisible(false);
      this.shadows.end();
      this.hideRims();
      return;
    }
    const w = this.world, k = w.scale.x, cull = this.placed && vp;
    const x0 = cull ? -w.x / k - CULL_MARGIN : -Infinity, y0 = cull ? -w.y / k - CULL_MARGIN : -Infinity;
    const x1 = cull ? (vp.playW - w.x) / k + CULL_MARGIN : Infinity, y1 = cull ? (vp.playH - w.y) / k + CULL_MARGIN : Infinity;
    this.placed = true;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = mobs[i];
      // the temple's fallen mobs come back as another kind (engine recast)
      if (this.kinds[i] !== m.kind) {
        this.mobs[i].sprite.destroy();
        this.mobs[i] = this.viewOf(i, m.kind);
      }
      const v = this.mobs[i];
      const x = lerpX(m, alpha);
      const y = lerpY(m, alpha);
      const hidden = underground(m);
      v.setVisible(!hidden && x >= x0 && x <= x1 && y >= y0 && y <= y1);
      if (hidden) {
        if (rising(m, EMERGE.warn)) this.mark(g, x, y, 1 - (m.t - alpha) / EMERGE.warn);
        continue;
      }
      // a snowball grows as it rolls, a toad swells over its wind-up, an ice wraith over its cast
      v.swell = m.kind === 'snowball' ?
        (ROLL_SWELL * rolled(m)) / 100
        : m.stun > 0 ?
        0
        : m.kind === 'shooter' && m.t <= SHOOTER.windup ?
        SWELL * (1 - (m.t - alpha) / SHOOTER.windup)
        : m.kind === 'caster' && m.t <= CASTER.windup ?
        CAST_SWELL * (1 - (m.t - alpha) / CASTER.windup)
        : m.kind === 'hungry' ?
        Math.min(GORGED, m.ate * GULP_SWELL)
        : 0;
      let drawX = x;
      if (m.kind === 'clam') v.useAlt(m.t < 0);
      else if (m.kind === 'icetomb') {
        const ice = frozen(m);
        v.useAlt(!ice);
        if (ice && m.t <= TREMBLE_TICKS) drawX += (Math.random() * 2 - 1) * TREMBLE * (1 - m.t / TREMBLE_TICKS);
      } else if (m.kind === 'frostchild' && v.sprite.visible) this.breath(g, x, y);
      else if (m.kind === 'wuchang') v.useAlt(m.vy === 1);
      // a night crow stares down its line before it dives
      if (m.kind === 'crow' && m.stun === 0 && m.t > 0 && m.t <= TEMPLE.crow.warn)
        this.diveLine(g, x, y, m.vx, m.vy, 1 - (m.t - alpha) / TEMPLE.crow.warn);
      if (m.haste > 0 && m.stun === 0 && Math.random() < dt * HASTE_PUFFS) this.kick(x, y);
      // a stunned mob (the Stunning Bell) freezes mid-pose
      const walk = this.opts.settle ? settleWalk(m.kind) : 0;
      const face = m.kind === 'peddler' ? x - hx : m.kind === 'umbrella' ? m.vx : hx - x;
      v.update(dt, drawX, y, face, m.stun > 0 ? 0 : m.haste > 0 ? HASTE_CYCLE : 1, walk, this.opts.sway && swaysOnFeet(m.kind));
      if (this.opts.calm) v.shade(depthShade(Math.sqrt((x - hx) * (x - hx) + (y - hy) * (y - hy))));
      if (v.sprite.visible && v.rim > 0) this.rimOf(v.sprite, v.frameTexture(true), v.rim);
    }
    if (marketPeakLines(g, mobs, alpha, hx, hy)) this.marked = true;
    this.drawBeats(g, dt);
    this.shadows.end();
    this.hideRims();
  }

  /** A drum demon beat at (x, y), world units: a ring runs out to `r`, how far its haste reaches. */
  beat(x: number, y: number, r: number): void {
    this.beats.push({ x, y, r, age: 0 });
  }

  private drawBeats(g: Graphics, dt: number): void {
    while (this.beats.length > 0 && this.beats[0].age >= BEAT_LIFE) this.beats.shift();
    for (const b of this.beats) {
      beatRing(g, b.x, b.y, b.r, b.age / BEAT_LIFE);
      b.age += dt;
      this.marked = true;
    }
  }

  /** Stamps the danger rim round a threat's sprite, drawing `white`, its frame's flash copy. */
  private rimOf(s: Sprite, white: Texture, alpha: number): void {
    const v = vision();
    const danger = dangerColor(v);
    if (dangerShapes(v)) {
      this.stamp(s, white, alpha, RIM_OUTER, danger, 0.03);
      this.stamp(s, white, alpha, RIM_GAP, RIM_DARK, 0.02);
    }
    this.stamp(s, white, alpha, RIM_OFFSETS, danger, 0.01);
  }

  /** Stamps `white` round `s` at `offsets`, tinted `tint`, `under` below it. */
  private stamp(s: Sprite, white: Texture, alpha: number, offsets: [number, number][], tint: number, under: number): void {
    for (const [dx, dy] of offsets) {
      let r = this.rims[this.rimsUsed++];
      if (!r) {
        r = new Sprite();
        this.rims.push(r);
        this.world.addChild(r);
      }
      r.visible = true;
      r.tint = tint;
      r.texture = white;
      r.anchor.copyFrom(s.anchor);
      r.scale.copyFrom(s.scale);
      r.position.set(s.x + dx, s.y + dy);
      r.alpha = alpha;
      r.zIndex = s.zIndex - under;
    }
  }

  /** Hides the stamps not used this frame. */
  private hideRims(): void {
    for (let i = this.rimsUsed; i < this.rims.length && this.rims[i].visible; i++) this.rims[i].visible = false;
  }

  /** A paper effigy tore at (x, y), world units: scraps of paper flutter off. */
  tear(x: number, y: number): void {
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI * (0.15 + 0.7 * Math.random());
      const v = 140 + Math.random() * 160;
      this.fx.emit({
        shape: 'spark',
        x,
        y: y - 40,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.5,
        size0: 18,
        size1: 8,
        rotation: Math.random() * Math.PI,
        spin: 8,
        drag: 0.08,
        color: k % 3 ? PAPER : VIOLET,
        alpha: 0.95,
      });
    }
  }

  /** A puff of snow kicked up behind a running mob. */
  private kick(x: number, y: number): void {
    this.fx.emit({
      shape: 'puff',
      x: x + (Math.random() - 0.5) * 30,
      y: y - 6,
      vx: (Math.random() - 0.5) * 60,
      vy: -50,
      life: 0.35,
      size0: 14,
      size1: 4,
      rotation: 0,
      spin: 0,
      drag: 0.1,
      color: SNOW,
      alpha: 0.8,
    });
  }

  /** A night crow's dive lane from (x, y) along (vx, vy), its speed a tick, `k` (0..1) of the way to the dive. */
  private diveLine(g: Graphics, x: number, y: number, vx: number, vy: number, k: number): void {
    const d = Math.hypot(vx, vy);
    const len = (TEMPLE.crow.diveTicks * d) / FP;
    if (len <= 0) return;
    this.marked = true;
    lane(g, x, y, vx / d, vy / d, len, DIVE_HALF, k, 'arrow');
  }

  /** A frost child's breath at (x, y): a pale ring on the ground as wide as its slowing reach. */
  private breath(g: Graphics, x: number, y: number): void {
    const r = FROST.frostchild.radius / FP;
    this.marked = true;
    g.ellipse(x, y, r, r * 0.45).fill({ color: FROST_RING, alpha: 0.1 }).stroke({ color: FROST_RING, width: 4, alpha: 0.35 });
  }

  /** A water ghost's mark, `k` (0..1) of the way to its rising. */
  private mark(g: Graphics, x: number, y: number, k: number): void {
    const r = EMERGE.grab / FP;
    this.marked = true;
    k = Math.max(0, Math.min(1, k));
    // flattened like the shadows: it lies on the ground
    const flat = 0.45;
    g.ellipse(x, y, r, r * flat).fill({ color: VIOLET, alpha: 0.12 + 0.18 * k });
    g.ellipse(x, y, r * k, r * k * flat).fill({ color: VIOLET, alpha: 0.28 });
    g.ellipse(x, y, r, r * flat).stroke({ color: OUTLINE, width: 12, alpha: 0.7 }).ellipse(x, y, r, r * flat).stroke({ color: MARK_RING,
      width: 7 });
    // ripples running in to the middle
    for (let j = 0; j < 2; j++) {
      const q = 1 - ((k * 2 + j * 0.5) % 1);
      g.ellipse(x, y, r * q, r * q * flat).stroke({ color: SPLASH, width: 3, alpha: 0.7 * (1 - q) + 0.2 });
    }
  }
}
