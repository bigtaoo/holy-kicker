import { Graphics, type Container, type Renderer, type Sprite } from 'pixi.js';
import { DASH_TICKS, DOOR_GOD, ELITE, FP, THREATS, TOAD_KING, WOLF_LEADER, YAKSHA, type Elite, type EliteKind } from '@hk/engine';
import { AffixBadges } from './affixBadge';
import type { BossBar } from './bossBar';
import type { EliteBar } from './eliteBar';
import type { FxPool } from './fx';
import { lerpX, lerpY } from './fixedStep';
import { MobView, type MobLook } from './mobView';
import { makeRing } from './stageArt';

// The elite, the big jiangshi that charges (engine systems/elite.ts): a large tinted jiangshi
// over a ring that marks it in the crowd. While it aims it crouches and trembles and its lane
// is marked on the ground in the enemy-attack violet, filling in as the dash nears; during
// the dash it hops at a run and the lane ahead of it fades out; resting, it barely moves.
// Chapter 2's toad king (engine systems/marsh.ts) marks no lane: it swells up as it winds up,
// and its bullets and pools are drawn by the threat layer. Chapter 3's wolf leader charges
// down the same lane and, every other time, swells up to howl (the ring is howlFx). Chapter 4's
// door god faces where it turns, not at the hero, and a pale arc on the ground marks the side
// its shield guards; it rises and trembles while its halberd is up (the circle is the threat
// layer's) and, winded, sags with the arc gone: the time to hit it from the front. Chapter 5's rock
// yaksha swells and trembles as it heaves its boulder; the throw itself is the threat layer's.

const VIOLET = 0xb04cff;
const OUTLINE = 0x140c18;
/** Closer to the hero than this (world units), it has stopped walking. */
const STOP: Record<EliteKind, number> = {
  charger: ELITE.stopDist / FP,
  toadKing: TOAD_KING.stopDist / FP,
  wolfLeader: ELITE.stopDist / FP,
  doorGod: DOOR_GOD.stopDist / FP,
  yaksha: YAKSHA.stopDist / FP,
};
const SHIELD = 0xd8f0ff;
/** The door god's guarded arc on the ground: its radius (world units), flattened like the shadows. */
const SHIELD_R = 105;
const FLAT = 0.45;
/** How much the toad king swells at the end of its wind-up, and the wolf leader before it howls. */
const SWELL = 0.18;
const HOWL_SWELL = 0.14;
/** The mid-boss twins stand this much bigger than a wave's elite. */
const TWIN_SWELL = 0.2;

export class EliteView {
  readonly mob: MobView;
  private readonly lane = new Graphics();
  /** Its affixes (act 3 on), over its head. */
  private readonly badges = new AffixBadges(56);
  private readonly height: number;
  private time = 0;

  /** `onTop` draws it and its ring over the horde, just under `topZ` (the hero). */
  constructor(
    readonly kind: EliteKind,
    world: Container,
    look: MobLook,
    private readonly ring: Sprite,
    tint: number,
    onTop: boolean,
    topZ: number,
  ) {
    this.mob = new MobView(look, world);
    this.mob.tint(tint);
    if (onTop) {
      world.addChild(ring);
      this.mob.pinZ(topZ - 1);
      ring.zIndex = topZ - 2;
    }
    // over the horde, under the elite itself
    this.lane.zIndex = topZ - 3;
    this.badges.view.zIndex = topZ + 1;
    this.height = look.height;
    world.addChild(this.lane, this.badges.view);
  }

  static ring(renderer: Renderer, color: number, outline: boolean): Sprite {
    return makeRing(renderer, color, 1.8, outline);
  }

  /** `twin`: one of the mid-boss twins, drawn bigger than a wave's elite so it reads as a boss. */
  draw(e: Elite | null, alpha: number, dt: number, hx: number, hy: number, twin = false): void {
    this.mob.setVisible(!!e);
    this.ring.visible = !!e;
    this.badges.set(e?.affixes ?? 0, e?.guard ?? 0);
    const charger = this.kind === 'charger' || this.kind === 'wolfLeader';
    const statue = this.kind === 'doorGod';
    const thrower = this.kind === 'yaksha';
    this.lane.visible = !!e && charger && (e.phase === 'aim' || e.phase === 'dash');
    if (!e) return;
    this.time += dt;
    let x = lerpX(e, alpha);
    const y = lerpY(e, alpha);
    let speed = Math.hypot(x - hx, y - hy) > STOP[this.kind] + 5 ? 1 : 0.35;
    this.mob.swell = e.stun > 0 ?
      0
      : statue && e.phase === 'aim' ?
      HOWL_SWELL * Math.min(1, (e.t + alpha) / THREATS.warn)
      : thrower && e.phase === 'aim' ?
      SWELL * Math.min(1, (e.t + alpha) / YAKSHA.lift)
      : !charger && e.phase === 'aim' ?
      SWELL * Math.min(1, (e.t + alpha) / TOAD_KING.windup)
      : e.phase === 'howl' ?
      HOWL_SWELL * Math.min(1, (e.t + alpha) / WOLF_LEADER.howl)
      : 0;
    if (twin) this.mob.swell += TWIN_SWELL;
    if (e.stun > 0 || e.phase === 'howl') speed = 0;
    else if ((statue || thrower) && e.phase === 'aim') {
      speed = 0;
      x += Math.sin(this.time * 60) * 3;
    } else if (!charger) {
      if (e.phase !== 'walk') speed = e.phase === 'aim' ? 0 : 0.25;
    } else if (e.phase === 'aim') {
      speed = 0;
      x += Math.sin(this.time * 70) * 4;
    } else if (e.phase === 'dash') speed = 2.6;
    else if (e.phase === 'rest') speed = 0.25;
    // it faces along its charge (the door god where it turned), else at the hero
    const face = statue || (charger && (e.phase === 'aim' || e.phase === 'dash')) ? e.vx : hx - x;
    this.mob.update(dt, x, y, face, speed);
    this.ring.position.set(x, y);
    this.badges.view.position.set(x, y - this.height * (twin ? 1 + TWIN_SWELL : 1) - 40);
    if (this.lane.visible) this.drawLane(e, alpha);
    if (statue) this.drawShield(e, x, y);
  }

  /** The arc of ground the door god's shield guards, while it is up. */
  private drawShield(e: Elite, x: number, y: number): void {
    const g = this.lane.clear();
    this.lane.visible = e.phase !== 'rest';
    if (!this.lane.visible) return;
    g.position.set(x, y);
    g.rotation = 0;
    g.scale.set(1, FLAT);
    const a = Math.atan2(e.vy, e.vx);
    const half = (DOOR_GOD.blockHalf / 65536) * Math.PI * 2;
    g.arc(0, 0, SHIELD_R, a - half, a + half).stroke({ color: OUTLINE, width: 14, alpha: 0.45 });
    g.arc(0, 0, SHIELD_R, a - half, a + half).stroke({ color: SHIELD, width: 8, alpha: 0.85 });
  }

  private drawLane(e: Elite, alpha: number): void {
    const g = this.lane.clear();
    const len = ELITE.dashLength / FP;
    const half = ELITE.laneHalf / FP;
    // the lane starts where it aimed from: during the dash that is behind the elite
    const gone = e.phase === 'dash' ? Math.min(len, ((e.t + alpha) * ELITE.dashSpeed) / FP) : 0;
    const k = e.phase === 'aim' ? Math.min(1, (e.t + alpha) / ELITE.aim) : 1 - (e.t + alpha) / DASH_TICKS;
    const a = Math.atan2(e.vy, e.vx);
    const ox = lerpX(e, alpha) - Math.cos(a) * gone;
    const oy = lerpY(e, alpha) - Math.sin(a) * gone;
    g.position.set(ox, oy);
    g.rotation = a;
    g.scale.set(1, 1);
    const from = gone;
    const fill = Math.max(0, k);
    g.rect(from, -half, len - from, half * 2).fill({ color: VIOLET, alpha: 0.06 + 0.1 * fill });
    // the part already filled in grows from the elite to the end while it aims
    if (e.phase === 'aim') g.rect(0, -half * 0.3, len * fill, half * 0.6).fill({ color: VIOLET, alpha: 0.22 });
    for (const side of [-half, half]) {
      g.moveTo(from, side).lineTo(len, side).stroke({ color: OUTLINE, width: 9, alpha: 0.5 * Math.max(0.3, fill) });
      g.moveTo(from, side).lineTo(len, side).stroke({ color: VIOLET, width: 5, alpha: Math.max(0.3, fill) });
    }
    // an arrow head at the far end
    g.moveTo(len - half, -half).lineTo(len + half * 0.6, 0).lineTo(len - half, half)
      .stroke({ color: VIOLET, width: 6, alpha: Math.max(0.3, fill), join: 'round' });
  }
}

/**
 * Every elite standing (one, or the mid-boss twins), each drawn by its own EliteView: a view
 * keeps the elite it took by id while that one stands, so a twin falling does not swap the
 * other's look or lane; a free view takes only an elite of its kind. `make(k, kind)` makes the
 * k-th view; the twins share one health bar.
 */
export class EliteCrowd {
  private readonly views: EliteView[] = [];
  private readonly ids: number[] = [];
  /** The health of the elites that stood together since the field was last without one. */
  private full = 0;

  constructor(private readonly make: (k: number, kind: EliteKind) => EliteView, readonly bar: BossBar | null) {
    if (bar) bar.view.visible = false;
  }

  /** The view drawing elite `id`, if one is. */
  byId(id: number): EliteView | null {
    const k = this.ids.indexOf(id);
    return k >= 0 ? this.views[k] : null;
  }

  /** `bar`: what the one bar over the elites' health shows (eliteBar.ts), null for none. */
  draw(elites: readonly Elite[], alpha: number, dt: number, hx: number, hy: number, bar: EliteBar | null): void {
    for (let k = 0; k < this.ids.length; k++) if (!elites.some((e) => e.id === this.ids[k])) this.ids[k] = -1;
    for (const e of elites) {
      if (this.ids.includes(e.id)) continue;
      let k = this.ids.findIndex((id, j) => id === -1 && this.views[j].kind === e.kind);
      if (k < 0) {
        k = this.views.length;
        this.views.push(this.make(k, e.kind));
        this.ids.push(-1);
      }
      this.ids[k] = e.id;
    }
    for (let k = 0; k < this.views.length; k++) {
      const e = elites.find((x) => x.id === this.ids[k]) ?? null;
      this.views[k].draw(e, alpha, dt, hx, hy, !!bar?.boss);
    }
    if (!this.bar) return;
    this.bar.view.visible = bar !== null && elites.length > 0;
    let hp = 0;
    let full = 0;
    for (const e of elites) {
      hp += e.hp;
      full += e.maxHp;
    }
    this.full = elites.length === 0 ? 0 : Math.max(this.full, full);
    if (!bar || !this.bar.view.visible) return;
    this.bar.rename(bar.name);
    this.bar.set(hp, bar.hp ?? this.full);
  }
}

/** The elite standing nearest (x, y) (FP), or null. */
export function nearestElite(elites: readonly Elite[], x: number, y: number): Elite | null {
  let best: Elite | null = null;
  let bestD = Infinity;
  for (const e of elites) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

/** A door god's shield took a hit; it stands at (x, y), world units: a bright ping off the shield. */
export function blockFx(fx: FxPool, x: number, y: number, toward: number, lift = 80): void {
  const sx = x + Math.sign(toward || 1) * 50;
  const sy = y - lift;
  fx.emit({ shape: 'ring', x: sx, y: sy, vx: 0, vy: 0, life: 0.2, size0: 30, size1: 110, rotation: 0, spin: 0, drag: 1, color: SHIELD,
    alpha: 0.9 });
  for (let k = 0; k < 4; k++) {
    const a = Math.random() * Math.PI * 2;
    fx.emit({
      shape: 'spark',
      x: sx,
      y: sy,
      vx: Math.cos(a) * 260,
      vy: Math.sin(a) * 260,
      life: 0.22,
      size0: 16,
      size1: 3,
      rotation: a,
      spin: 0,
      drag: 0.1,
      color: SHIELD,
      alpha: 1,
    });
  }
}

/** A wolf leader howled at (x, y), world units: rings in the enemy-attack violet running out to `r`. */
export function howlFx(fx: FxPool, x: number, y: number, r: number): void {
  for (let k = 0; k < 3; k++) {
    fx.emit({
      shape: 'ring',
      x,
      y: y - 40,
      vx: 0,
      vy: 0,
      life: 0.4 + k * 0.12,
      size0: 60,
      size1: r * 2 * (0.5 + k * 0.25),
      rotation: 0,
      spin: 0,
      drag: 1,
      color: k === 1 ? 0xc8d4ec : VIOLET,
      alpha: 0.8 - k * 0.2,
      aspect: 0.6,
    });
  }
}
