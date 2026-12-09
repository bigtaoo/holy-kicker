import { Container, Particle, ParticleContainer, Rectangle, Text, Texture, type Renderer } from 'pixi.js';
import { digitFont } from '../ui/widgets/fonts';
import { bakeTexture, keepForSession } from './bake';
import { DamagePool, damageAlpha, damageScale, heroClear, hudClear, type CritLook, type HudBand } from './damage';
import { alarmFade, type Alarm } from './threat';

// Draws the DamagePool through one ParticleContainer, one particle per digit. The ten digit
// glyphs are rendered once at start-up with the canvas font into a small atlas (white fill,
// dark outline), so numbers never rebuild text textures and the layer stays one draw call.

const FONT_SIZE = 72;
const STROKE = 12;
const MAX_NUMBERS = 1500;
/** Numbers (of about three digits) allocated at start-up. */
const PREWARM = 300;
/** Height of a normal number in world units. */
const HEIGHT = 52;
const NORMAL = 0xffffff;
const CRIT: Record<CritLook, number> = { gold: 0xffc83a, red: 0xff3b3b, orange: 0xff7a1a };

/** The HUD's band and the world's transform onto the play area (its position, its scale), so numbers fade under the HUD. */
export interface HudView {
  band: HudBand | null;
  x: number;
  y: number;
  k: number;
}

interface Glyphs {
  textures: Texture[];
  /** Each digit's own width (the display font's 1 is narrow) and the glyph height, atlas px. */
  advances: number[];
  height: number;
}

function drawGlyphs(renderer: Renderer): Glyphs {
  const style = {
    fontFamily: digitFont(),
    fontWeight: 'bold' as const,
    fontSize: FONT_SIZE,
    fill: 0xffffff,
    stroke: { color: 0x1a1424, width: STROKE, join: 'round' as const },
  };
  const glyphs = Array.from('0123456789', (c) => new Text({ text: c, style, resolution: 1 }));
  const w = Math.ceil(Math.max(...glyphs.map((g) => g.width)));
  const h = Math.ceil(Math.max(...glyphs.map((g) => g.height)));
  // neighbouring outlines overlap a little, as in a hand-lettered number
  const advances = glyphs.map((g) => g.width - STROKE * 0.9);
  const box = new Container();
  glyphs.forEach((g, i) => {
    g.x = i * w + (w - g.width) / 2;
    box.addChild(g);
  });
  const atlas = bakeTexture(renderer, { target: box, frame: new Rectangle(0, 0, w * 10, h), resolution: 1 });
  const textures = glyphs.map((_, i) => new Texture({ source: atlas.source, frame: new Rectangle(i * w, 0, w, h) }));
  return { textures, advances, height: h };
}

export class DamageLayer {
  readonly pool = new DamagePool(MAX_NUMBERS);
  readonly spawn = (x: number, y: number, value: number, crit: boolean, key = -1) => this.pool.spawn(x, y, value, crit, key);
  readonly view = new ParticleContainer({
    dynamicProperties: { position: true, vertex: true, color: true, uvs: true },
  });
  private readonly glyphs: Glyphs;
  private readonly particles: Particle[] = [];
  private readonly crit: number;

  /** How full the run is, 0..1: plain mob numbers shrink, fade and stop as it rises. */
  get heat(): number {
    return this.pool.heat;
  }

  set heat(v: number) {
    this.pool.heat = v;
  }

  /** `clearHero` fades numbers that float over the hero's figure. */
  constructor(renderer: Renderer, crit: CritLook = 'gold', private readonly clearHero = false) {
    this.crit = CRIT[crit];
    this.glyphs = keepForSession(renderer, `digits:${digitFont()}`, () => drawGlyphs(renderer));
    this.view.texture = this.glyphs.textures[0];
    // above the effects
    this.view.zIndex = 1e7 + 1;
    this.pool.prewarm(PREWARM);
    while (this.particles.length < PREWARM * 3) {
      this.particles.push(new Particle({ texture: this.glyphs.textures[0], anchorX: 0.5, anchorY: 1 }));
    }
  }

  /** `alarm` fades the numbers round the hero just after a blow (threat.ts); `hud`, those rising into the HUD. */
  update(dt: number, hx: number, hy: number, alarm?: Alarm, hud?: HudView): void {
    this.pool.step(dt);
    const live = this.pool.live;
    let count = 0;
    for (const d of live) count += d.digits.length;
    const { textures, advances, height } = this.glyphs;
    while (this.particles.length < count) {
      this.particles.push(new Particle({ texture: textures[0], anchorX: 0.5, anchorY: 1 }));
    }
    if (this.view.particleChildren.length !== count) {
      this.view.particleChildren.length = 0;
      for (let i = 0; i < count; i++) this.view.particleChildren.push(this.particles[i]);
      this.view.update();
    }
    let k = 0;
    for (const d of live) {
      const s = (damageScale(d) * HEIGHT) / height;
      const n = d.digits.length;
      let width = 0;
      for (let j = 0; j < n; j++) width += advances[d.digits[j]];
      let x = d.x - (width * s) / 2;
      const tint = d.crit ? this.crit : NORMAL;
      const band = hud?.band;
      const under = band ? hudClear(hud.x + (d.x - (width * s) / 2) * hud.k, hud.y + (d.y - height * s) * hud.k, band) : 1;
      const alpha = under * damageAlpha(d) * (this.clearHero ? heroClear(d.x, d.y, hx, hy) : 1) *
        (alarm ? alarmFade(alarm.level, d.x - alarm.x, d.y - alarm.y) : 1);
      for (let j = 0; j < n; j++) {
        const p = this.particles[k++];
        const a = advances[d.digits[j]] * s;
        p.texture = textures[d.digits[j]];
        p.x = x + a / 2;
        x += a;
        p.y = d.y;
        p.scaleX = p.scaleY = s;
        p.tint = tint;
        p.alpha = alpha;
      }
    }
  }
}
