import { Container, Graphics } from 'pixi.js';
import { burstSparks, dustPuffs, rayState } from './burstMath';
import { COLORS } from './widgets';

// The reward moments' drawn effects (results stars, chests, training), all plain Graphics: no
// filters and no textures, so they cost nothing to load and draw the same on WeChat. A glow is a
// few stepped shapes of falling alpha (the sticker style's flat bands rather than a blur); rays
// are wedges; sparks are outlined four-pointed stars. Positions come from burstMath.ts.

/** `n` wedge rays from the middle out to `r` (every other one shorter), in `color`. */
export function rays(n: number, r: number, color: number, alpha = 1): Graphics {
  const g = new Graphics();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const len = i % 2 ? r * 0.72 : r;
    const w = Math.PI / n / 2.2;
    g.poly([0, 0, Math.cos(a - w) * len, Math.sin(a - w) * len, Math.cos(a + w) * len, Math.sin(a + w) * len]);
  }
  return g.fill({ color, alpha });
}

/** A soft halo `w` x `h` around the middle (a circle when `round`): `steps` bands, each wider and fainter. */
export function glow(w: number, h: number, color: number, o: { steps?: number; spread?: number; alpha?: number; round?: boolean } = {}): Graphics {
  const steps = o.steps ?? 4;
  const spread = o.spread ?? 26;
  const a = o.alpha ?? 0.5;
  const g = new Graphics();
  for (let i = steps; i >= 1; i--) {
    const k = i * spread;
    const ww = w + 2 * k;
    const hh = h + 2 * k;
    if (o.round) g.circle(0, 0, ww / 2);
    else g.roundRect(-ww / 2, -hh / 2, ww, hh, Math.min(ww, hh) * 0.3);
    g.fill({ color, alpha: (a * (steps - i + 1)) / (steps * 1.6) });
  }
  return g;
}

/** A four-pointed star `k` across the middle, outlined. */
function spark(g: Graphics, x: number, y: number, k: number, rot: number, color: number, alpha: number): void {
  const pts: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4;
    const r = i % 2 ? k * 0.32 : k;
    pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.poly(pts).fill({ color, alpha }).stroke({ color: COLORS.outline, width: 3, alpha });
}

export interface BurstOptions {
  rays?: { n: number; r: number; color: number; peak?: number };
  dust?: { n: number; spread: number; color?: number };
  sparks?: { n: number; reach: number; colors: readonly number[]; size?: number };
}

/** A burst at the container's origin: rays opening behind, dust rolling out, sparks flung; `set(q)` shows progress q (null hides it). */
export class Burst {
  readonly view = new Container();
  private readonly ray: Graphics | null = null;
  private readonly bits = new Graphics();

  constructor(private readonly o: BurstOptions) {
    this.view.eventMode = 'none';
    if (o.rays) {
      this.ray = rays(o.rays.n, o.rays.r, o.rays.color);
      this.view.addChild(this.ray);
    }
    this.view.addChild(this.bits);
    this.set(null);
  }

  set(q: number | null): void {
    this.view.visible = q !== null;
    if (q === null) return;
    if (this.ray && this.o.rays) {
      const [alpha, scale, rot] = rayState(q, this.o.rays.peak);
      this.ray.alpha = alpha;
      this.ray.scale.set(scale);
      this.ray.rotation = rot;
    }
    const g = this.bits.clear();
    const d = this.o.dust;
    if (d) {
      for (const p of dustPuffs(d.n, q, d.spread)) {
        if (p.alpha > 0) g.circle(p.x, p.y, p.r).fill({ color: d.color ?? 0xf3ead8, alpha: p.alpha });
      }
    }
    const s = this.o.sparks;
    if (s) {
      burstSparks(s.n, q, s.reach, s.size).forEach((p, i) => {
        if (p.alpha > 0 && p.size > 1) spark(g, p.x, p.y, p.size, p.rot, s.colors[i % s.colors.length], p.alpha);
      });
    }
  }
}
