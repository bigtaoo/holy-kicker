import { Container, Sprite, type Texture } from 'pixi.js';
import { FP, LANTERNS, LIONS, type Dummy, type Lantern, type Lion, type SimEvent } from '@hk/engine';
import type { FxPool } from './fx';
import { makeShadow, sizeShadow } from './shadow';
import { nova, rubble, type RingMode } from './spells';
import { summonPose } from './summonPose';
import { ViewPool } from './viewPool';

// The summons of engine 65 (engine summons.ts, systems/guardians.ts): the Temple Lions trotting round the
// hero and pouncing in an arc, the Wooden Men rising out of the ground and twisting at each sweep, the
// Sky Lanterns drifting up from the hero to where their fire falls (the fire itself is a field, drawn
// with the incense's). Each is a sticker sprite (art/monk/icons, art/summons), at a mob's size or less.

/** Heights in the world: a lion 85 (a mob is 80), a wooden man 100, a lantern 80; the hero is 120. */
const HEIGHT = { lion: 85, wooden: 100, lantern: 80 };
/** The pounce's dust and the ring of its landing: warm gold, the hero's side. */
const POUNCE_RING = 0xffc94a;
const LANTERN_GLOW = 0xffa53a;

type Kind = keyof typeof HEIGHT;

interface Shown {
  sprite: Sprite;
  shadow: Sprite;
  seen: boolean;
  /** Where the sim had it a tick ago and now, in world units, to draw between them. */
  px: number;
  py: number;
  x: number;
  y: number;
  /** A wooden man's sweep timer last tick: when it jumps up, it swept. */
  next: number;
  /** Seconds since it last swept, for its twist. */
  twist: number;
}

export class SummonView {
  private readonly sprites: ViewPool<Sprite>;
  private readonly shadows: ViewPool<Sprite>;
  private readonly lions = new Map<number, Shown>();
  private readonly dummies = new Map<number, Shown>();
  private readonly lanterns = new Map<number, Shown>();
  private tick = -1;
  private time = 0;

  constructor(
    layer: Container,
    private readonly tex: { lion: Texture; wooden: Texture; lantern: Texture },
    shadowTex: Texture,
    private readonly pool: FxPool,
    private readonly ground: FxPool,
    private readonly ring: RingMode,
    private readonly rand: () => number = Math.random,
  ) {
    this.sprites = new ViewPool(() => new Sprite({ anchor: { x: 0.5, y: 1 } }), (s) => layer.addChild(s));
    this.shadows = new ViewPool(() => makeShadow(shadowTex, 30, 10), (s) => layer.addChild(s));
  }

  /** A lion's landing, or a wooden man or a lantern summoned. */
  on(e: Extract<SimEvent, { type: 'pounce' | 'summon' }>): void {
    const x = e.x / FP;
    const y = e.y / FP;
    if (e.type === 'pounce') {
      const r = e.radius / FP;
      nova(this.ground, x, y, r * 0.3, r, 0.35, POUNCE_RING, this.ring, 0.14, 0.8);
      rubble(this.pool, this.rand, x, y, r * 0.6);
      return;
    }
    if ('spell' in e && e.spell === 'lanterns') nova(this.ground, x, y, 20, 90, 0.4, LANTERN_GLOW, this.ring, 0.2, 0.6);
  }

  /** The sim's summons on tick `tick`, drawn `alpha` of the way to the next. */
  draw(lions: readonly Lion[], dummies: readonly Dummy[], lanterns: readonly Lantern[], tick: number, alpha: number, dt: number): void {
    this.time += dt;
    const moved = tick !== this.tick;
    this.tick = tick;
    this.sync(this.lions, lions, 'lion', moved, (q) => [q.x / FP, q.y / FP]);
    this.sync(this.dummies, dummies, 'wooden', moved, (q) => [q.x / FP, q.y / FP]);
    this.sync(this.lanterns, lanterns, 'lantern', moved, (q) => {
      const u = Math.min(1, q.t / LANTERNS.drift);
      return [(q.x0 + (q.tx - q.x0) * u) / FP, (q.y0 + (q.ty - q.y0) * u) / FP];
    });
    for (const q of lions) {
      const v = this.lions.get(q.id);
      if (v) this.place(v, 'lion', alpha, summonPose('lion', q.leap > 0 ? 1 - q.leap / LIONS.leap : -1, 0, this.time + q.id));
    }
    for (const q of dummies) {
      const v = this.dummies.get(q.id);
      if (!v) continue;
      if (moved && q.next > v.next) v.twist = 0;
      v.next = q.next;
      v.twist += dt;
      this.place(v, 'wooden', alpha, summonPose('wooden', q.age, v.twist, 0));
    }
    for (const q of lanterns) {
      const v = this.lanterns.get(q.id);
      if (v) this.place(v, 'lantern', alpha, summonPose('lantern', Math.min(1, (q.t + alpha) / LANTERNS.drift), 0, this.time + q.id));
    }
  }

  private place(v: Shown, kind: Kind, alpha: number, pose: { lift: number; sx: number; sy: number; turn: number; alpha: number }): void {
    const x = v.px + (v.x - v.px) * alpha;
    const y = v.py + (v.y - v.py) * alpha;
    const k = HEIGHT[kind] / Math.max(1, v.sprite.texture.height);
    v.sprite.position.set(x, y - pose.lift);
    v.sprite.scale.set(k * pose.sx, k * pose.sy);
    v.sprite.rotation = pose.turn;
    v.sprite.alpha = pose.alpha;
    v.sprite.zIndex = y;
    v.shadow.position.set(x, y);
    const far = Math.max(0.4, 1 - pose.lift / 300);
    sizeShadow(v.shadow, HEIGHT[kind] * 0.36 * far, HEIGHT[kind] * 0.12 * far);
  }

  private sync<T extends { id: number }>(views: Map<number, Shown>, list: readonly T[], kind: Kind, moved: boolean,
    at: (q: T) => [number, number]): void {
    for (const v of views.values()) v.seen = false;
    for (const q of list) {
      const [x, y] = at(q);
      let v = views.get(q.id);
      if (!v) {
        const sprite = this.sprites.take();
        sprite.texture = this.tex[kind];
        const shadow = this.shadows.take();
        v = { sprite, shadow, seen: false, px: x, py: y, x, y, next: 0, twist: 1 };
        views.set(q.id, v);
      } else if (moved) {
        v.px = v.x;
        v.py = v.y;
        v.x = x;
        v.y = y;
      }
      v.seen = true;
    }
    for (const [id, v] of views) {
      if (v.seen) continue;
      this.sprites.give(v.sprite);
      this.shadows.give(v.shadow);
      views.delete(id);
    }
  }
}
