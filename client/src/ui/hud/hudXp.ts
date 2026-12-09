import { Container, Graphics, type Text } from 'pixi.js';
import { t } from '../../i18n';
import { gemColor } from '../../game/dropView';
import { bump } from './hudFx';
import { SPARK_LIFE, sparkPose } from './hudMotion';
import { tween } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';
import { uiSound } from '../widgets/uiSound';
import { COLORS } from '../widgets/colors';
import { label } from '../widgets/text';
import { meter } from '../widgets/meter';
import { TEMPLE } from '../widgets/palette';
import { THEME } from '../../theme';
import { beadRow, type Bead } from './beads';

// The experience bar along the HUD's top and the level at its right end (docs/design.md "UI
// motion"). A level gained runs the bar through full (the meter's wrap), flashes it gold and pops
// the level; a gem picked up throws a few small sparks of its colour off the fill's end. All of it
// stays on the bar: nothing is drawn over the fight. The monk's bar is a string of prayer beads
// (beads.ts, docs/art-direction.md section 13): the meter seen through the beads, which light one
// by one on a red cord; the corgi keeps the flat bar.

const XP_H = 30;
/** A bead's width on the monk's string. */
const BEAD_D = 38;
export const XP_Y = 52;
/** The level flash waits for the bar to run full, then fades over FLASH seconds. */
const FLASH_DELAY = 0.15;
const FLASH = 0.4;
/** Sparks drawn at once at most, and the least seconds between two (pickups come up to one a tick). */
const SPARKS = 10;
const SPARK_GAP = 0.05;

interface Spark {
  g: Graphics;
  age: number;
  n: number;
}

export class HudXp {
  /** Rebuilt by build with every layout. */
  view: Container | null = null;
  private gauge: ReturnType<typeof meter> | null = null;
  private levelText: Text | null = null;
  private flash: Graphics | null = null;
  private sparks: Spark[] = [];
  private level = 1;
  private share = 0;
  /** The level the label shows (0 for none yet), and whether any level was seen (the first is no level up). */
  private shown = 0;
  private known = false;
  private w = 0;
  private sparkN = 0;
  private sinceSpark = SPARK_GAP;

  /** The bar for a frame `fw` wide, leaving room for the level at the right. */
  build(fw: number): Container {
    const bar = (this.view = new Container());
    const w = (this.w = fw - 260);
    const beads = THEME === 'corgi' ? null : beadRow(w, BEAD_D).map((b) => ({ ...b, x: b.x + 40, y: XP_Y }));
    const gauge = (this.gauge = meter(w, this.share, COLORS.trim, beads ? BEAD_D : XP_H));
    gauge.view.position.set(40 + w / 2, XP_Y);
    const flash = (this.flash = beads
      ? strung(beads, 5, COLORS.gold)
      : new Graphics().roundRect(34, XP_Y - XP_H / 2 - 6, w + 12, XP_H + 12, (XP_H + 12) / 2).fill(COLORS.gold));
    flash.alpha = 0;
    flash.blendMode = 'add';
    if (beads) {
      // the cord under the beads, the meter seen only through them, then each bead's rim and shine
      const cord = new Graphics().moveTo(30, XP_Y).lineTo(50 + w, XP_Y).stroke({ color: COLORS.outline, width: 12, cap: 'round' })
        .moveTo(30, XP_Y).lineTo(50 + w, XP_Y).stroke({ color: TEMPLE.vermilion, width: 5, cap: 'round' });
      const mask = strung(beads, 0, 0xffffff);
      gauge.view.mask = mask;
      bar.addChild(cord, mask);
    }
    const level = (this.levelText = label('', 52, COLORS.text, { stroke: { color: COLORS.outline, width: 8 } }));
    level.anchor.set(1, 0.5);
    level.position.set(fw - 40, XP_Y);
    this.shown = 0;
    bar.addChild(gauge.view);
    if (beads) bar.addChild(rims(beads));
    bar.addChild(flash, level);
    this.sparks = [];
    for (let i = 0; i < SPARKS; i++) {
      const g = new Graphics().poly([0, -15, 10, 0, 0, 15, -10, 0]).fill(0xffffff).stroke({ color: COLORS.outline, width: 3 });
      g.visible = false;
      bar.addChild(g);
      this.sparks.push({ g, age: SPARK_LIFE, n: 0 });
    }
    bar.eventMode = 'none';
    this.set(this.level, this.share, false);
    return bar;
  }

  /**
   * The level and how far the experience is toward the next one, 0..1. `known` is false for a redraw
   * of what the bar already holds: only a real reading after a real reading counts levels gained.
   */
  set(level: number, share: number, known = true): void {
    // each level gained runs the bar to full once more, then on from empty
    const gained = this.known ? Math.max(0, level - this.level) : 0;
    const up = gained > 0;
    this.known ||= known;
    this.level = level;
    this.share = Math.max(0, Math.min(1, share));
    this.gauge?.set(this.share, { wrap: gained });
    if (!this.levelText || level === this.shown) return;
    this.levelText.text = t('run.level', { level: this.shown = level });
    if (!up) return;
    uiSound('levelUp');
    bump(this.levelText, 0.45, 0.34);
    const flash = this.flash;
    if (flash) tween(flash, (p) => (flash.alpha = p >= 1 ? 0 : 0.85 * (1 - p)), { dur: FLASH, delay: FLASH_DELAY });
  }

  /** A gem of `tier` was picked up: a spark off the fill's end. */
  spark(tier: number): void {
    if (!this.view || motionInstant() || this.sinceSpark < SPARK_GAP) return;
    this.sinceSpark = 0;
    const s = this.sparks.find((k) => k.age >= SPARK_LIFE) ?? this.sparks[0];
    s.age = 0;
    s.n = this.sparkN++;
    s.g.tint = gemColor(undefined, tier);
    s.g.position.set(40 + this.w * this.share, XP_Y);
    s.g.visible = true;
  }

  update(dt: number): void {
    this.sinceSpark += dt;
    for (const s of this.sparks) {
      if (s.age >= SPARK_LIFE) continue;
      const base = s.g.position;
      const before = sparkPose(s.age, s.n);
      s.age += dt;
      const pose = sparkPose(s.age, s.n);
      if (!pose || !before) {
        s.g.visible = false;
        s.age = SPARK_LIFE;
        continue;
      }
      // the spark moves by its pose's change, so it keeps the point it left from
      base.set(base.x + pose.x - before.x, base.y + pose.y - before.y);
      s.g.alpha = pose.alpha;
      s.g.scale.set(pose.scale);
    }
  }
}

/** The beads as filled circles `grow` wider than they are: the meter's mask, the level's flash. */
function strung(beads: readonly Bead[], grow: number, color: number): Graphics {
  const g = new Graphics();
  for (const b of beads) g.circle(b.x, b.y, b.r + grow);
  return g.fill(color);
}

/** Each bead's dark rim and a small shine at its upper left, over the meter. */
function rims(beads: readonly Bead[]): Graphics {
  const g = new Graphics();
  for (const b of beads) g.circle(b.x, b.y, b.r - 1.5);
  g.stroke({ color: COLORS.outline, width: 4 });
  for (const b of beads) g.circle(b.x - b.r * 0.36, b.y - b.r * 0.36, b.r * 0.26);
  return g.fill({ color: 0xffffff, alpha: 0.4 });
}
