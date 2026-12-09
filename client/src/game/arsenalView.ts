import { Container, Graphics, Rectangle, Sprite, Texture, type Renderer } from 'pixi.js';
import { FP, TICK_RATE, type Knife, type SimEvent, type Talisman } from '@hk/engine';
import { bakeTexture } from './bake';
import { CORGI } from './corgiFx';
import { lerpX, lerpY } from './fixedStep';
import type { FxPool } from './fx';
import { BOOM_SLOW, bladeTrail, explosion, sealBurst, type RingMode } from './spells';
import { SHADOW_Z } from './shadow';
import { ViewPool } from './viewPool';

// The talismans, the cluster bomb and the Blade Circle (engine systems/talismans.ts, bombs.ts,
// knives.ts), drawn with their build icons (art/monk/icons; the corgi's homing missiles, grenade
// and plasma stars): talismans and knives from the sim's lists, bombs flown along an arc from
// their 'bomb' events (the sim only knows where they land). The evolved forms: a Heavenly Seal
// stamps its talisman big where it bursts, and the Thousand Blades leave streaks in flight.

/** Talismans and knives fly at chest height. */
const LIFT = 50;
/** How high a bomb's arc rises, and a bomblet's. */
const ARC = 320;
const SMALL_ARC = 130;
/**
 * How far each icon is turned from pointing along +x (the talisman and missile stand nose up; the
 * monk's knife points up and right), and its size in the world. The corgi's plasma star has no
 * point to aim: it spins instead, at KNIFE_SPIN radians a second.
 */
const TALISMAN_TURN = Math.PI / 2;
const KNIFE_TURN = Math.PI / 4;
const KNIFE_SPIN = 14;
const TALISMAN_SCALE = 0.7;
const KNIFE_SCALE = CORGI ? 0.8 : 0.65;
const BOMB_SCALE = 0.65;
/** A seal's stamp grows from the talisman's size to this over STAMP seconds as it fades. */
const STAMP_SCALE = 1.5;
const STAMP = 0.3;
/** An evolved talisman is drawn this much bigger. */
const SEAL_SCALE = 1.2;

function bake(renderer: Renderer, g: Graphics, w: number, h: number): Texture {
  const tex = bakeTexture(renderer, { target: g, frame: new Rectangle(0, 0, w, h), resolution: 1, antialias: true });
  return tex;
}

interface Flying {
  sprite: Sprite;
  shadow: Sprite;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  dur: number;
  small: boolean;
}

interface Stamp {
  sprite: Sprite;
  t: number;
}

interface Seen {
  sprite: Sprite;
  seen: boolean;
}

export class ArsenalView {
  private readonly talismanTex: Texture;
  private readonly bombTex: Texture;
  private readonly knifeTex: Texture;
  /** How far the corgi's plasma stars have spun. */
  private spin = 0;
  private readonly shadowTex: Texture;
  private readonly sprites: ViewPool<Sprite>;
  private readonly bombs: Flying[] = [];
  private readonly stamps: Stamp[] = [];
  private readonly talismans = new Map<number, Seen>();
  private readonly knives = new Map<number, Seen>();

  constructor(
    renderer: Renderer,
    layer: Container,
    private readonly pool: FxPool,
    /** Effects under the figures (Game's ground layer). */
    private readonly ground: FxPool,
    private readonly ring: RingMode,
    icons: ReadonlyMap<string, Texture>,
    private readonly rand: () => number = Math.random,
  ) {
    this.talismanTex = icons.get('talisman') ?? Texture.EMPTY;
    this.bombTex = icons.get('bomb') ?? Texture.EMPTY;
    this.knifeTex = icons.get('knives') ?? Texture.EMPTY;
    this.shadowTex = bake(renderer, new Graphics().ellipse(32, 12, 30, 10).fill({ color: 0x000000, alpha: 0.35 }), 64, 24);
    this.sprites = new ViewPool(() => new Sprite({ anchor: 0.5 }), (s) => layer.addChild(s));
  }

  /** The sim's bomb, boom and seal events. */
  on(e: Extract<SimEvent, { type: 'bomb' | 'boom' | 'seal' }>): void {
    if (e.type === 'bomb') this.throw(e);
    else this.boom(e);
  }

  /** A bomb or a bomblet thrown: it flies its arc over `flight` ticks. */
  throw(e: Extract<SimEvent, { type: 'bomb' }>): void {
    const sprite = this.sprites.take();
    sprite.texture = this.bombTex;
    sprite.alpha = 1;
    sprite.scale.set(BOMB_SCALE * (e.small ? 0.55 : 1));
    const shadow = this.sprites.take();
    shadow.texture = this.shadowTex;
    shadow.alpha = 1;
    shadow.rotation = 0;
    shadow.scale.set(e.small ? 0.6 : 1.1);
    shadow.zIndex = SHADOW_Z + 1;
    this.bombs.push({ sprite, shadow, x0: e.x0 / FP, y0: e.y0 / FP, x1: e.x1 / FP, y1: e.y1 / FP, t: 0, dur: e.flight / TICK_RATE,
      small: e.small });
  }

  /** A bomb went off, or a Heavenly Seal burst. */
  boom(e: Extract<SimEvent, { type: 'boom' | 'seal' }>): void {
    const x = e.x / FP;
    const y = e.y / FP;
    if (e.type === 'boom') {
      explosion(this.pool, this.ground, this.rand, x, y, e.radius / FP, this.ring, BOOM_SLOW, e.small);
      return;
    }
    sealBurst(this.pool, this.ground, this.rand, x, y, e.radius / FP, this.ring, LIFT);
    // the corgi's missile just bursts; the monk's talisman leaves its seal stamped in the air
    if (CORGI) return;
    const sprite = this.sprites.take();
    sprite.texture = this.talismanTex;
    sprite.rotation = 0;
    sprite.position.set(x, y - LIFT);
    sprite.zIndex = y + 1;
    this.stamps.push({ sprite, t: 0 });
  }

  /** The sim's talismans and knives, the hero (whose knives circle him) standing at (hx, hy). */
  draw(talismans: readonly Talisman[], knives: readonly Knife[], alpha: number, dt: number, hx: number, hy: number): void {
    this.flyBombs(dt);
    this.fadeStamps(dt);
    this.sync(this.talismans, talismans, this.talismanTex, alpha, (q) => (q.dir / 65536) * Math.PI * 2 + TALISMAN_TURN,
      (q) => TALISMAN_SCALE * (q.seal > 0 ? SEAL_SCALE : 1));
    // a circling knife points along the circle (brads grow toward +y), a flying one along its flight;
    // the corgi's stars spin, each a little out of step with the next
    this.spin = (this.spin + dt * KNIFE_SPIN) % (Math.PI * 2);
    const knifeAngle = CORGI
      ? (k: Knife) => this.spin + k.id
      : (k: Knife, x: number, y: number) => (k.flying ? Math.atan2(k.vy, k.vx) : Math.atan2(y - hy, x - hx) + Math.PI / 2) + KNIFE_TURN;
    this.sync(this.knives, knives, this.knifeTex, alpha, knifeAngle, () => KNIFE_SCALE);
    for (const k of knives)
      if (k.flying && k.returns) bladeTrail(this.pool, lerpX(k, alpha), lerpY(k, alpha) - LIFT, Math.atan2(k.vy, k.vx));
  }

  private fadeStamps(dt: number): void {
    let w = 0;
    for (const st of this.stamps) {
      st.t += dt;
      const u = Math.min(1, st.t / STAMP);
      st.sprite.scale.set(TALISMAN_SCALE * SEAL_SCALE + (STAMP_SCALE - TALISMAN_SCALE * SEAL_SCALE) * u);
      st.sprite.alpha = 1 - u * u;
      if (u < 1) this.stamps[w++] = st;
      else this.sprites.give(st.sprite);
    }
    this.stamps.length = w;
  }

  private flyBombs(dt: number): void {
    let w = 0;
    for (const b of this.bombs) {
      b.t = Math.min(b.dur, b.t + dt);
      const u = b.dur > 0 ? b.t / b.dur : 1;
      const x = b.x0 + (b.x1 - b.x0) * u;
      const y = b.y0 + (b.y1 - b.y0) * u;
      const h = (b.small ? SMALL_ARC : ARC) * 4 * u * (1 - u);
      b.sprite.position.set(x, y - h - LIFT * (1 - u));
      b.sprite.rotation += dt * (b.small ? 14 : 8);
      b.sprite.zIndex = y + 2;
      b.shadow.position.set(x, y);
      if (u < 1) {
        this.bombs[w++] = b;
        continue;
      }
      this.sprites.give(b.sprite);
      this.sprites.give(b.shadow);
    }
    this.bombs.length = w;
  }

  private sync<T extends Talisman | Knife>(
    views: Map<number, Seen>,
    list: readonly T[],
    tex: Texture,
    alpha: number,
    angle: (q: T, x: number, y: number) => number,
    scale: (q: T) => number,
  ): void {
    for (const v of views.values()) v.seen = false;
    for (const q of list) {
      let v = views.get(q.id);
      if (!v) {
        const sprite = this.sprites.take();
        sprite.texture = tex;
        sprite.alpha = 1;
        sprite.scale.set(scale(q));
        v = { sprite, seen: false };
        views.set(q.id, v);
      }
      v.seen = true;
      const x = lerpX(q, alpha);
      const y = lerpY(q, alpha);
      v.sprite.position.set(x, y - LIFT);
      v.sprite.rotation = angle(q, x, y);
      v.sprite.zIndex = y + 1;
    }
    for (const [id, v] of views) {
      if (v.seen) continue;
      this.sprites.give(v.sprite);
      views.delete(id);
    }
  }
}
