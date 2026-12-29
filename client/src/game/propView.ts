import { Graphics, Sprite, type Container, type Texture } from 'pixi.js';
import { FP, MAP_RULES, TRIG_ONE, type Ground, type Hazard, type Prop } from '@hk/engine';
import type { LateArt } from './artTypes';
import { SHADOW_Z } from './shadow';
import { propScale, soldierRanks, ventGlow } from './groundLook';
import { bandMiddle } from './hazardView';

// What stands on the late ground (docs/content.md "Map mechanics"): the incense altar, marsh gas
// bubbles, ice pillars and vents (art/monk/ground/late), and the ghost soldiers marching in their
// column. Standing props sort with the bodies at their feet; a vent lies flat under the floor's
// decals. Each prop worn by a hero's touch shrinks a little before it breaks (groundLook.ts). A
// theme without this art (the corgi's) gets flat placeholder shapes and no soldiers.

/** Drawn sizes, world units (the sheet's frames are 256 at most). */
const SIZE = { bubble: 135, pillar: 190, vent: 170, altar: 150, soldier: 125, glow: 210 };
/** Where each frame stands: its feet, as a share of its height. */
const FEET = { bubble: 0.86, pillar: 0.92, vent: 0.5, altar: 0.94, soldier: 0.96 };
/** Ghost soldiers march about this far apart, in two ranks. */
const PITCH = 110;
/** The soldier frame looks left; a column marching right is flipped. */
const SOLDIER_FACES_LEFT = true;
/** A vent's inner light and a waiting column's see-through ghosts. */
const VENT_LIGHT = 0x58e4f4;
const GHOSTLY = 0.4;
const OUTLINE = 0x140c18;
const SHADE = 0x000000;

export class PropView {
  private readonly sprites: Sprite[] = [];
  private readonly glows: Sprite[] = [];
  private readonly men: Sprite[] = [];
  private readonly shapes: Graphics[] = [];
  private readonly altar: Sprite | null;
  private readonly ranks = soldierRanks(MAP_RULES.soldiers.len / FP, MAP_RULES.soldiers.width / FP, PITCH);

  constructor(private readonly world: Container, private readonly art: LateArt | null) {
    this.altar = this.sprite('altar');
    if (this.altar) this.altar.visible = false;
  }

  /** Places every prop, the altar and the soldiers; their shadows go on `floor`. */
  draw(g: Ground | undefined, alpha: number, floor: Graphics): void {
    let used = 0, glows = 0;
    for (const q of g?.props ?? []) {
      if (!this.art) {
        this.shape(used++, q);
        continue;
      }
      const s = this.sprites[used] ?? this.add(this.sprites, q.kind);
      used++;
      this.place(s, q, floor);
      if (q.kind === 'vent') glows = this.ventLight(glows, q);
    }
    for (let i = used; i < this.sprites.length; i++) this.sprites[i].visible = false;
    for (let i = used; i < this.shapes.length; i++) this.shapes[i].visible = false;
    for (let i = glows; i < this.glows.length; i++) this.glows[i].visible = false;
    this.drawAltar(g?.altar, floor);
    let men = 0;
    for (const h of g?.hazards ?? []) if (h.kind === 'soldiers' && h.len > 0) men = this.column(h, alpha, men);
    for (let i = men; i < this.men.length; i++) this.men[i].visible = false;
  }

  private place(s: Sprite, q: Prop, floor: Graphics): void {
    const kind = q.kind;
    const x = q.x / FP;
    const y = q.y / FP;
    s.texture = this.art!.props.get(kind)!;
    const k = kind === 'vent' ? 1 : propScale(q.hp, MAP_RULES.kick);
    fit(s, SIZE[kind] * k, FEET[kind]);
    s.position.set(x, y);
    s.zIndex = kind === 'vent' ? SHADOW_Z + 0.5 : y;
    s.visible = true;
    if (kind !== 'vent') floor.ellipse(x, y, SIZE[kind] * 0.4 * k, SIZE[kind] * 0.13 * k).fill({ color: SHADE, alpha: 0.3 });
  }

  /** A vent's light welling up as its eruption nears: the soft patch, tinted teal and added. */
  private ventLight(i: number, q: Prop): number {
    const k = ventGlow(q.t, MAP_RULES.vent.beat, MAP_RULES.vent.warn);
    if (k <= 0) return i;
    let s = this.glows[i];
    if (!s) {
      s = this.add(this.glows, 'patch');
      s.blendMode = 'add';
      s.tint = VENT_LIGHT;
    }
    fit(s, SIZE.glow * (0.6 + 0.4 * k), 0.5);
    s.position.set(q.x / FP, q.y / FP);
    s.zIndex = SHADOW_Z + 0.55;
    s.alpha = 0.85 * k;
    s.visible = true;
    return i + 1;
  }

  private drawAltar(a: Ground['altar'] | undefined, floor: Graphics): void {
    if (!this.altar) return;
    this.altar.visible = !!a;
    if (!a) return;
    const x = a.x / FP;
    const y = a.y / FP;
    fit(this.altar, SIZE.altar, FEET.altar);
    this.altar.position.set(x, y);
    this.altar.zIndex = y;
    floor.ellipse(x, y, SIZE.altar * 0.42, SIZE.altar * 0.13).fill({ color: SHADE, alpha: 0.3 });
  }

  /** The ghost soldiers of band `h`: see-through while they wait, solid on the march, a step's bob each. */
  private column(h: Hazard, alpha: number, used: number): number {
    if (!this.art) return used;
    const ux = h.dx / TRIG_ONE;
    const uy = h.dy / TRIG_ONE;
    const { x, y } = bandMiddle(h, alpha);
    const age = h.age + alpha;
    const marching = age >= h.warn;
    const flip = (h.dx > 0) === SOLDIER_FACES_LEFT ? -1 : 1;
    for (let i = 0; i < this.ranks.length; i++) {
      const r = this.ranks[i];
      const s = this.men[used] ?? this.add(this.men, 'soldier');
      used++;
      const sx = x + ux * r.along - uy * r.side;
      const sy = y + uy * r.along + ux * r.side;
      const bob = marching ? Math.abs(Math.sin(age * 0.45 + i * 1.7)) * 8 : 0;
      fit(s, SIZE.soldier, FEET.soldier);
      if (h.dx !== 0) s.scale.x *= flip;
      s.position.set(sx, sy - bob);
      s.zIndex = sy;
      s.alpha = marching ? 1 : GHOSTLY * Math.min(1, age / 8);
      s.visible = true;
    }
    return used;
  }

  private sprite(frame: string): Sprite | null {
    const tex = this.art?.props.get(frame);
    if (!tex) return null;
    const s = new Sprite(tex);
    this.world.addChild(s);
    return s;
  }

  private add(pool: Sprite[], frame: string): Sprite {
    const s = this.sprite(frame) ?? this.world.addChild(new Sprite());
    pool.push(s);
    return s;
  }

  /** A theme without the art: a flat shape per prop, as the placeholder drew them. */
  private shape(i: number, q: Prop): void {
    let g = this.shapes[i];
    if (!g) {
      g = this.world.addChild(new Graphics());
      this.shapes.push(g);
    }
    g.visible = true;
    g.clear().position.set(q.x / FP, q.y / FP);
    g.zIndex = q.kind === 'vent' ? SHADOW_Z + 0.5 : q.y / FP;
    const r = q.radius / FP;
    const k = q.kind === 'vent' ? 1 : propScale(q.hp, MAP_RULES.kick);
    if (q.kind === 'bubble') {
      g.circle(0, -r * k, r * k).fill({ color: 0x8fb8a0, alpha: 0.85 }).stroke({ color: OUTLINE, width: 5 });
      g.circle(-r * 0.35 * k, -r * 1.35 * k, r * 0.22 * k).fill({ color: 0xffffff, alpha: 0.7 });
    } else if (q.kind === 'pillar') {
      g.ellipse(0, 0, r, r * 0.45).fill({ color: SHADE, alpha: 0.3 });
      g.rect(-r * 0.7 * k, -r * 3 * k, r * 1.4 * k, r * 3 * k).fill(0xb8e0f0).stroke({ color: OUTLINE, width: 5 });
    } else {
      g.ellipse(0, 0, r, r * 0.5).fill(0x283848).stroke({ color: OUTLINE, width: 5 });
      g.ellipse(0, 0, r * 0.5, r * 0.25).fill({ color: VENT_LIGHT, alpha: 0.6 });
    }
  }
}

/** Sizes `s` to `size` world units on its longer side, anchored at its middle and `feet` down. */
function fit(s: Sprite, size: number, feet: number): void {
  const tex: Texture = s.texture;
  const k = size / Math.max(1, tex.width, tex.height);
  s.anchor.set(0.5, feet);
  s.scale.set(k);
}
