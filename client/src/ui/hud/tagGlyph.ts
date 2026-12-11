import { Container, Graphics } from 'pixi.js';
import type { Tag } from '@hk/engine';
import { COLORS, shade } from '../widgets/colors';
import { fit, label } from '../widgets/text';
import { progressText, type TagChip } from './synergyRows';

// The tags' glyphs, drawn in code like the HUD's other small marks: a coloured disc with a white
// sign, so a tag reads by its shape and never by its colour alone (a flame, a bolt, a sun, a blade,
// a fist, a shield); and the chip that sets one beside its count (synergyRows.ts), on the level-up
// cards and the build page.

/** The discs' colours: warm for fire, light and the guardians' bronze, cool for thunder and arms' steel, jade for kung fu. */
export const TAG_COLOR: Record<Tag, number> = {
  fire: 0xe0552f,
  thunder: 0x6c7fe8,
  light: 0xe8b830,
  arms: 0x8f9aa8,
  kungfu: 0x3fa368,
  guard: 0xb9773e,
};

const INK = 0xfff6e4;

/** The sign of `tag` in a circle of radius r, about 0, 0. */
function sign(g: Graphics, tag: Tag, r: number): void {
  const k = r / 10;
  const p = (pts: number[]) => pts.map((v) => v * k);
  const line = { color: COLORS.outline, width: Math.max(2, r * 0.12) };
  if (tag === 'fire') {
    g.poly(p([0, -7, 4.5, -1, 5, 3, 3, 6, 0, 7, -3, 6, -5, 3, -4.5, -1, -2, 1, -1, -3])).fill(INK).stroke(line);
  } else if (tag === 'thunder') {
    g.poly(p([1.5, -7.5, -4.5, 1, -0.5, 1, -2, 7.5, 4.5, -1.5, 0.5, -1.5])).fill(INK).stroke(line);
  } else if (tag === 'light') {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      g.poly([c * 4.6 * k - s * 1.3 * k, s * 4.6 * k + c * 1.3 * k, c * 7.4 * k, s * 7.4 * k, c * 4.6 * k + s * 1.3 * k,
        s * 4.6 * k - c * 1.3 * k]);
    }
    g.fill(INK).stroke(line);
    g.circle(0, 0, 3.6 * k).fill(INK).stroke(line);
  } else if (tag === 'arms') {
    // a sword point up, its guard and grip
    g.poly(p([0, -7.5, 1.6, -5.5, 1.6, 2, -1.6, 2, -1.6, -5.5])).fill(INK).stroke(line);
    g.roundRect(-4.5 * k, 2 * k, 9 * k, 1.8 * k, 0.8 * k).fill(INK).stroke(line);
    g.roundRect(-1 * k, 3.8 * k, 2 * k, 3.6 * k, 0.8 * k).fill(INK).stroke(line);
  } else if (tag === 'kungfu') {
    // a fist from the front: four knuckles over a palm, the thumb across
    g.roundRect(-5 * k, -2 * k, 10 * k, 8 * k, 2.4 * k).fill(INK).stroke(line);
    for (let i = 0; i < 4; i++) g.roundRect((-5 + i * 2.5) * k, -6 * k, 2.5 * k, 5 * k, 1.2 * k).fill(INK).stroke(line);
    g.roundRect(-5 * k, 0.5 * k, 7 * k, 2.4 * k, 1.2 * k).fill(INK).stroke(line);
  } else {
    g.poly(p([0, -7, 6, -4.5, 5.5, 1.5, 0, 7.5, -5.5, 1.5, -6, -4.5])).fill(INK).stroke(line);
    g.moveTo(0, -4.5 * k).lineTo(0, 4.5 * k).stroke(line);
  }
}

/** The glyph of `tag`, a disc of radius r about 0, 0; `rim` rings it (gold for a lit tier). */
export function tagGlyph(tag: Tag, r: number, rim = COLORS.outline): Graphics {
  const g = new Graphics().circle(0, 0, r).fill(TAG_COLOR[tag]).stroke({ color: rim, width: Math.max(3, r * 0.14) });
  g.circle(0, r * 0.1, r * 0.82).fill({ color: shade(TAG_COLOR[tag], -0.25), alpha: 0.35 });
  sign(g, tag, r * 0.82);
  return g;
}

/** The chip's height. */
export const CHIP_H = 64;

/**
 * A tag's glyph beside its count ("3/4", synergyRows.ts progressText) on a dark pill `CHIP_H` high,
 * its left edge at x 0, centred on y 0; gold rim and figures when the card lights the tier, and
 * `maxW` caps its width.
 */
export function tagChip(c: TagChip, maxW = 240, name?: string): { view: Container; width: number } {
  const view = new Container();
  const r = CHIP_H / 2 - 4;
  const gold = c.lights;
  const lit = gold || c.tier > 0;
  const text = fit(label(name ? `${name} ${progressText(c)}` : progressText(c), 48, gold ? COLORS.gold : lit ? COLORS.text : COLORS.dim),
    maxW - CHIP_H - 24, CHIP_H);
  const width = CHIP_H + 12 + text.width + 20;
  const pill = new Graphics().roundRect(0, -CHIP_H / 2, width, CHIP_H, CHIP_H / 2).fill({ color: 0x241a14, alpha: 0.85 }).stroke({
    color: gold ? COLORS.gold : COLORS.outline,
    width: gold ? 5 : 4,
  });
  const glyph = tagGlyph(c.tag, r, gold ? COLORS.gold : COLORS.outline);
  glyph.x = CHIP_H / 2;
  text.anchor.set(0, 0.5);
  text.x = CHIP_H + 12;
  view.addChild(pill, glyph, text);
  return { view, width };
}

/** Chips in a row from x 0, `gap` apart; the row's width. */
export function chipRow(chips: readonly TagChip[], maxW: number, gap = 14): { view: Container; width: number } {
  const view = new Container();
  let x = 0;
  const each = chips.length > 0 ? (maxW - gap * (chips.length - 1)) / chips.length : maxW;
  for (const c of chips) {
    const chip = tagChip(c, each);
    chip.view.x = x;
    view.addChild(chip.view);
    x += chip.width + gap;
  }
  return { view, width: Math.max(0, x - gap) };
}
