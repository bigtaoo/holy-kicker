import { Container, Graphics, Particle, ParticleContainer, Rectangle, Sprite, type Renderer, type Texture } from 'pixi.js';
import { bakeTexture } from './bake';
import type { Bullet, Zone } from '@hk/engine';
import { THREATS } from '@hk/engine/config';
import { FP, TICK_RATE } from '@hk/engine/math/fixed';
import type { FxPool } from './fx';
import { lerpX, lerpY } from './fixedStep';
import { SHADOW_Z } from './shadow';
import { dangerColor, vision } from '../ui/layout/vision';

// Draws the sim's enemy attacks in one of the looks compared for readability: bullets are
// baked into one texture and drawn by a ParticleContainer; zones are a few sprites each (a
// warning disc with a hard edge, and an inner disc that grows to the edge as the blast nears).
// A zone that bursts into shards (the rock yaksha's boulder) also shows its boulder dropping onto it.

/** Looks compared for readability, chosen in the scene options. */
export type BulletLook = 'red' | 'violet' | 'ink';
export const BULLET_LOOKS: readonly BulletLook[] = ['red', 'violet', 'ink'];
export type ZoneLook = 'fill' | 'edge';
export type ZoneLayer = 'under' | 'over' | 'top';

/** Body, rim and core per bullet look; zones take the rim colour. */
const BULLET: Record<BulletLook, { body: number; rim: number; core: number }> = {
  red: { body: 0xff2b3d, rim: 0xff2b3d, core: 0xffffff },
  violet: { body: 0xa048f0, rim: 0xb04cff, core: 0xe4ccff },
  ink: { body: 0x1c1024, rim: 0xff2b3d, core: 0xff6070 },
};
const OUTLINE = 0x140c18;
const RED = 0xff2b3d;
/** The yaksha's boulder: cold grey stone, dropping from this high (world units) onto its zone. */
const BOULDER = 0x8c96a0;
const BOULDER_FALL = 520;
/** A look's colours under the palette: a red–green one turns their red to its danger colour (vision.ts). */
function seen(c: { body: number; rim: number; core: number }): { body: number; rim: number; core: number } {
  const danger = dangerColor(vision());
  if (danger === dangerColor('normal')) return c;
  const swap = (x: number) => (x === RED ? danger : x);
  return { body: swap(c.body), rim: swap(c.rim), core: c.core };
}
/** Bullet diameter in world units (a mob is 80 tall): smaller than the hit circle (THREATS.hitRadius),
 * so a bullet that seems to graze the hero does hit; at 40 the volleys outshouted the horde. */
const BULLET_SIZE = 32;
const BAKE_RES = 2;
/** Over the spells, under the hero (1e7 + 0.5) and the numbers. */
const BULLET_Z = 1e7 + 0.25;
/** Over the horde and flying gems, under the elite (HERO_TOP_Z - 1). */
const ZONE_OVER_Z = 5e6 - 2.5;
/** Over the spells too, under the bullets. */
export const ZONE_TOP_Z = 1e7 + 0.2;
const ZONE_TEX = 128;

function bake(renderer: Renderer, g: Graphics, size: number, resolution: number): Texture {
  const tex = bakeTexture(renderer, { target: g, frame: new Rectangle(0, 0, size, size), resolution, antialias: true });
  return tex;
}

/** A round bullet: soft halo, dark outline, flat body, bright core. */
function bulletTexture(renderer: Renderer, look: BulletLook): Texture {
  const c = seen(BULLET[look]);
  const s = BULLET_SIZE * 1.6;
  const h = s / 2;
  const r = BULLET_SIZE / 2;
  const g = new Graphics()
    .circle(h, h, h - 1).fill({ color: c.rim, alpha: 0.2 })
    .circle(h, h, r).fill(c.body).stroke({ color: look === 'ink' ? c.rim : OUTLINE, width: 4 })
    .circle(h, h, r * 0.45).fill(c.core);
  return bake(renderer, g, s, BAKE_RES);
}

/** Warning disc of radius ZONE_TEX / 2 - 4; `fill` adds a translucent floor to the edge. */
export function zoneTextures(renderer: Renderer, color: number, look: ZoneLook): [Texture, Texture] {
  const h = ZONE_TEX / 2;
  const r = h - 4;
  const outer = new Graphics();
  if (look === 'fill') outer.circle(h, h, r).fill({ color, alpha: 0.16 });
  outer.circle(h, h, r).stroke({ color: OUTLINE, width: 7, alpha: 0.6 }).circle(h, h, r).stroke({ color, width: 4 });
  const inner = new Graphics().circle(h, h, r).fill({ color, alpha: look === 'fill' ? 0.3 : 0.18 });
  if (look === 'edge') inner.circle(h, h, r).stroke({ color, width: 3, alpha: 0.9 });
  return [bake(renderer, outer, ZONE_TEX, 2), bake(renderer, inner, ZONE_TEX, 2)];
}

export class ThreatLayer {
  private readonly bullets = new ParticleContainer({ dynamicProperties: { position: true } });
  private readonly bulletParts: Particle[] = [];
  private readonly bulletTex: Texture;
  private readonly zones = new Container();
  private readonly zoneSprites: [Sprite, Sprite][] = [];
  private readonly zoneTex: [Texture, Texture];
  /** The boulders over the zones that burst into shards. */
  private readonly boulders = new Graphics();
  private readonly color: number;

  constructor(renderer: Renderer, world: Container, look: BulletLook, zoneLook: ZoneLook, layer: ZoneLayer, private readonly fx: FxPool) {
    this.color = seen(BULLET[look]).rim;
    this.bulletTex = bulletTexture(renderer, look);
    this.bullets.texture = this.bulletTex;
    this.bullets.zIndex = BULLET_Z;
    this.zoneTex = zoneTextures(renderer, this.color, zoneLook);
    // under: on the ground with the shadows, so the horde stands on it
    this.zones.zIndex = layer === 'under' ? SHADOW_Z + 0.5 : layer === 'over' ? ZONE_OVER_Z : ZONE_TOP_Z;
    this.boulders.zIndex = BULLET_Z;
    world.addChild(this.zones, this.bullets, this.boulders);
  }

  draw(bullets: readonly Bullet[], zones: readonly Zone[], alpha: number): void {
    this.drawBullets(bullets, alpha);
    this.drawZones(zones, alpha);
  }

  private drawBullets(bs: readonly Bullet[], alpha: number): void {
    while (this.bulletParts.length < bs.length) {
      this.bulletParts.push(new Particle({ texture: this.bulletTex, anchorX: 0.5, anchorY: 0.5 }));
    }
    const kids = this.bullets.particleChildren;
    if (kids.length !== bs.length) {
      kids.length = 0;
      for (let i = 0; i < bs.length; i++) kids.push(this.bulletParts[i]);
      this.bullets.update();
    }
    for (let i = 0; i < bs.length; i++) {
      // bullets fly at chest height over their ground position
      this.bulletParts[i].x = lerpX(bs[i], alpha);
      this.bulletParts[i].y = lerpY(bs[i], alpha) - 50;
    }
  }

  private drawZones(zs: readonly Zone[], alpha: number): void {
    const warn = THREATS.warn;
    while (this.zoneSprites.length < zs.length) {
      const pair = this.zoneTex.map((t) => {
        const s = new Sprite(t);
        s.anchor.set(0.5);
        this.zones.addChild(s);
        return s;
      }) as [Sprite, Sprite];
      this.zoneSprites.push(pair);
    }
    this.zoneSprites.forEach(([outer, inner], i) => {
      const z = zs[i];
      outer.visible = inner.visible = !!z;
      if (!z) return;
      const k = (z.radius * 2) / FP / (ZONE_TEX - 8);
      // a zone written to go off later (the judge's strokes) starts below 0 and waits half-drawn
      const age = Math.max(0, z.age + alpha);
      const t = Math.min(1, age / warn);
      outer.position.set(z.x / FP, z.y / FP);
      inner.position.set(z.x / FP, z.y / FP);
      // pops in, then the inner disc fills out to the edge
      outer.scale.set(k * Math.min(1, 0.6 + (age / TICK_RATE) * 4));
      inner.scale.set(k * t);
    });
    this.drawBoulders(zs, alpha);
  }

  /** Each shard zone's boulder, high over it at first and landing as the zone goes off. */
  private drawBoulders(zs: readonly Zone[], alpha: number): void {
    const g = this.boulders.clear();
    for (const z of zs) {
      if (!z.shards) continue;
      const t = Math.min(1, Math.max(0, z.age + alpha) / THREATS.warn);
      const r = (z.radius / FP) * 0.42;
      const x = z.x / FP;
      const y = z.y / FP - BOULDER_FALL * (1 - t * t) - r * 0.6;
      g.circle(x, y, r + 7).fill(OUTLINE);
      g.circle(x, y, r).fill(BOULDER);
      // one hard cel shadow, low on its right
      g.circle(x + r * 0.28, y + r * 0.3, r * 0.62).fill({ color: OUTLINE, alpha: 0.28 });
    }
  }

  /** A zone went off at (x, y), world units. */
  blast(x: number, y: number, r: number): void {
    this.fx.emit({ shape: 'ring', x, y, vx: 0, vy: 0, life: 0.25, size0: r, size1: r * 2.4, rotation: 0, spin: 0, drag: 1,
      color: this.color, alpha: 0.9 });
    this.fx.emit({ shape: 'glow', x, y, vx: 0, vy: 0, life: 0.2, size0: r * 2, size1: r * 2.2, rotation: 0, spin: 0, drag: 1,
      color: this.color, alpha: 0.5 });
  }
}
