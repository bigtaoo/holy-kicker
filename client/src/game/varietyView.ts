import { Container, Graphics } from 'pixi.js';
import { AFFIX, FP, hasAffix, VARIETY, type Foe, type SimState, type SiteKind } from '@hk/engine';
import { edgePoint } from './edgePoint';
import { lerpX, lerpY } from './fixedStep';
import type { Viewport } from './viewport';

// Run variety in the world (docs/run-variety.md, engine 67; docs/art-direction.md): a wayside site
// is a warm sticker (the temple's: ochre, bronze, vermilion; never an enemy's colour) standing in a
// warm ring whose gold arc fills while the hero stands in it, with a warm arrow on the screen's edge
// while it is off screen. The elites' affixes are cold: a frost elite wears a pale cyan ring on the
// ground as wide as its chill, and a blink elite's mark is a pale violet circle filling in toward
// the blink.

const OUTLINE = 0x2a1a10;
const RING = 0xf2b33d;
const RING_LIT = 0xfff0b0;
const STICKER: Record<SiteKind, { face: number; mark: number }> = {
  merchant: { face: 0xe8a33a, mark: 0x8a4b1c },
  blood: { face: 0xf0d2a0, mark: 0xb0281c },
  bell: { face: 0xc8862a, mark: 0xfff0b0 },
  stele: { face: 0xb0281c, mark: 0xf6e3b8 },
};
const FROST = 0x8fe3f0;
const BLINK = 0xb9a2f2;
/** The sticker's radius, the arrow's size and its inset from the screen's edge, in world units. */
const SIZE = 64;
const ARROW = 46;
const INSET = 110;
/** A blink mark's radius, about an elite's body. */
const BLINK_R = 90;
/** The last seconds of a site's wait, when it blinks. */
const FADING = 5 * 30;

/** The sticker of a site of `kind`, centred on (0, 0). */
function sticker(g: Graphics, kind: SiteKind): void {
  const { face, mark } = STICKER[kind];
  const r = SIZE;
  // the one hard cel shadow, then the face
  g.circle(6, 8, r).fill({ color: OUTLINE, alpha: 0.35 });
  g.circle(0, 0, r).fill(face).stroke({ color: OUTLINE, width: 10 });
  if (kind === 'merchant') {
    // a copper coin with its square hole
    g.circle(0, 0, r * 0.55).fill(0xd88a4a).stroke({ color: OUTLINE, width: 7 });
    g.rect(-r * 0.16, -r * 0.16, r * 0.32, r * 0.32).fill(mark).stroke({ color: OUTLINE, width: 5 });
  } else if (kind === 'blood') {
    // a drop
    g.moveTo(0, -r * 0.62).bezierCurveTo(r * 0.5, -r * 0.05, r * 0.45, r * 0.55, 0, r * 0.55)
      .bezierCurveTo(-r * 0.45, r * 0.55, -r * 0.5, -r * 0.05, 0, -r * 0.62).fill(mark).stroke({ color: OUTLINE, width: 7 });
  } else if (kind === 'bell') {
    // a temple bell
    g.moveTo(-r * 0.45, r * 0.35).bezierCurveTo(-r * 0.45, -r * 0.55, r * 0.45, -r * 0.55, r * 0.45, r * 0.35).closePath()
      .fill(mark).stroke({ color: OUTLINE, width: 7 });
    g.circle(0, r * 0.45, r * 0.12).fill(mark).stroke({ color: OUTLINE, width: 5 });
  } else {
    // a talisman slip with a seal
    g.rect(-r * 0.28, -r * 0.6, r * 0.56, r * 1.2).fill(mark).stroke({ color: OUTLINE, width: 7 });
    g.circle(0, r * 0.18, r * 0.16).fill(0xb0281c);
  }
}

export class VarietyView {
  private readonly floor = new Graphics();
  private readonly site = new Graphics();
  private readonly arrow = new Graphics();
  private drawn: SiteKind | null = null;
  private time = 0;

  /** `floorZ` under the figures, `topZ` over everything in the world. */
  constructor(world: Container, floorZ: number, topZ: number) {
    this.floor.zIndex = floorZ;
    this.arrow.zIndex = topZ;
    world.addChild(this.floor, this.site, this.arrow);
  }

  draw(s: SimState, alpha: number, dt: number, hx: number, hy: number, vp: Viewport): void {
    this.time += dt;
    const f = this.floor.clear();
    this.arrow.clear();
    for (const e of s.elites) this.affixes(f, e, alpha);
    if (s.boss) this.affixes(f, s.boss, alpha);
    const site = s.variety?.site ?? null;
    this.site.visible = !!site;
    if (!site) return;
    if (this.drawn !== site.kind) {
      this.drawn = site.kind;
      sticker(this.site.clear(), site.kind);
    }
    const x = site.x / FP;
    const y = site.y / FP;
    const r = VARIETY.site.radius / FP;
    // it blinks in its last seconds, so a player sees it is leaving
    const fading = site.life < FADING && Math.floor(this.time * 4) % 2 === 0;
    this.site.position.set(x, y - SIZE * 0.6 + Math.sin(this.time * 3) * 6);
    this.site.zIndex = y;
    this.site.alpha = fading ? 0.45 : 1;
    f.circle(x, y, r).fill({ color: RING, alpha: 0.12 }).stroke({ color: RING, width: 10, alpha: fading ? 0.4 : 0.85 });
    if (site.t > 0) {
      f.moveTo(x, y - (r - 16)).arc(x, y, r - 16, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * site.t) / VARIETY.site.need)
        .stroke({ color: RING_LIT, width: 16, alpha: 0.95 });
    }
    const halfW = vp.playW / vp.scale / 2;
    const halfH = vp.playH / vp.scale / 2;
    const at = edgePoint(x, y, hx, hy, halfW, halfH, INSET);
    if (at) {
      const c = Math.cos(at.angle);
      const sn = Math.sin(at.angle);
      const pt = (fw: number, side: number) => [at.x + c * fw - sn * side, at.y + sn * fw + c * side];
      this.arrow.poly([...pt(ARROW, 0), ...pt(-ARROW * 0.6, ARROW * 0.75), ...pt(-ARROW * 0.25, 0), ...pt(-ARROW * 0.6, -ARROW * 0.75)])
        .fill(STICKER[site.kind].face).stroke({ color: OUTLINE, width: 8 });
    }
  }

  /** A frost foe's chill ring and a blink elite's mark. */
  private affixes(f: Graphics, e: Foe, alpha: number): void {
    if (e.affixes === 0) return;
    if (hasAffix(e.affixes, 'frost')) {
      const r = AFFIX.frostRadius / FP;
      const x = lerpX(e, alpha);
      const y = lerpY(e, alpha);
      f.circle(x, y, r).fill({ color: FROST, alpha: 0.08 }).stroke({ color: FROST, width: 6, alpha: 0.45 });
    }
    const w = 'blinkW' in e ? e.blinkW ?? 0 : 0;
    if (w > 0 && 'blinkX' in e) {
      const x = e.blinkX! / FP;
      const y = e.blinkY! / FP;
      const k = 1 - w / AFFIX.blinkWarn;
      const r = BLINK_R;
      f.circle(x, y, r).fill({ color: BLINK, alpha: 0.12 }).stroke({ color: BLINK, width: 7, alpha: 0.8 });
      if (k > 0) f.circle(x, y, r * k).fill({ color: BLINK, alpha: 0.25 });
    }
  }
}
