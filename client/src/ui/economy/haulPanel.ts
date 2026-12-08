import { Container, Graphics, Rectangle, Sprite, Texture, type Text } from 'pixi.js';
import { formatAmount, t } from '../../i18n';
import type { Haul } from '../../meta/haul';
import { BALANCE } from '../../meta/balance';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { dyeDisc, dyeName } from '../panels/dyePanel';
import { GEAR_TILE, GEAR_TILE_STEP, gearTiles } from '../gear/gearTiles';
import { dropLines, TIER_COLORS } from '../gear/gearText';
import { chestPose, HAUL, haulBurstAt, haulCuesBetween, haulPlan, lidPose, rowPose, type HaulPlan } from './haulCeremony';
import { motionInstant } from '../motion/policy';
import { flipAt, glowAt } from '../results/resultsCeremony';
import { REVEALED } from '../results/resultsReveal';
import { Burst, glow, tileBack, tileHalo } from '../motion/rewardFx';
import { uiSound } from '../widgets/uiSound';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';

// What a chest, the gift or a patrol just paid, over everything until OK: the coins in lines and
// each piece of gear as a row, its tile and its name in its rarity's colour ("Rare Gauntlets"),
// so a newcomer sees what he got and how good it is. A chest or the gift opens first (shakes,
// pops its lid in a burst) and the rows burst out of it, the gear turning over as it lands
// (haulCeremony.ts); a patrol's box just pops and its rows rise in. The clock lives with the
// caller, so a relayout does not start it again; a tap anywhere but OK jumps to the end.

/** Seconds the box takes to pop open. */
export const POP = 0.22;

/** The box's scale `age` seconds after it opened: a quick overshoot that settles on 1. */
export function popScale(age: number): number {
  if (age >= POP) return 1;
  const k = Math.max(0, age) / POP;
  // easeOutBack
  const c = 1.7;
  const u = k - 1;
  return 0.6 + 0.4 * (1 + (c + 1) * u * u * u + c * u * u);
}

export interface HaulView {
  view: Container;
  /** Poses the chest, the box and its rows for `age` seconds since the haul came up. */
  pop(age: number): void;
}

const BOX_W = 860;
/** A gear row's name runs this wide, right of its tile. */
const NAME_W = BOX_W - GEAR_TILE - 140;
/** The chest's size, and where its lid comes off (a share of its height from the top). */
const CHEST = 320;
const LID = 0.37;

/** Per haul shown: the age its sounds have played to, and whether a tap jumped to the end. */
const played = new WeakMap<Haul, { last: number; skipped: boolean }>();

interface Row {
  view: Container;
  /** The row's middle in the box, where it lands. */
  y: number;
  flip?: { tile: Container; back: Graphics; halo: Container | null; at: number };
}

/** The chest icons' halves, cut once per icon (a sprite destroyed with the panel leaves them be). */
const halves = new WeakMap<Texture, { body: Texture; lid: Texture }>();

/** The chest icon cut in two at the lid's seam, its pieces hinged at the seam's middle. */
function chestParts(icons: IconSheet, id: string | null): { body: Sprite; lid: Sprite } | null {
  const tex = id ? icons.get(id) : undefined;
  if (!tex) return null;
  const f = tex.frame;
  let cut = halves.get(tex);
  if (!cut) {
    const seam = Math.round(f.height * LID);
    const slice = (y: number, h: number) => new Texture({ source: tex.source, frame: new Rectangle(f.x, f.y + y, f.width, h) });
    halves.set(tex, (cut = { body: slice(seam, f.height - seam), lid: slice(0, seam) }));
  }
  const part = (piece: Texture, ay: number) => {
    const s = new Sprite(piece);
    s.anchor.set(0.5, ay);
    s.scale.set(CHEST / Math.max(f.width, f.height));
    return s;
  };
  return { body: part(cut.body, 0), lid: part(cut.lid, 1) };
}

export function haulPanel(haul: Haul, icons: IconSheet, w: number, h: number, close: () => void, chest: string | null = null): HaulView {
  // text, size, colour and the coin drawn before it
  const lines: [string, number, number, string][] = [];
  if (haul.copper > 0) lines.push([t('haul.copper', { n: formatAmount(haul.copper) }), 56, COLORS.copper, 'copper']);
  if (haul.jade > 0) lines.push([t('haul.jade', { n: formatAmount(haul.jade) }), 56, COLORS.jade, 'jade']);
  if (haul.monk) lines.push([t('haul.monk', { name: t(`monk.${haul.monk}.name`) }), 56, COLORS.gold, `monk_${haul.monk}`]);
  if (haul.dye !== undefined) lines.push([t('dye.got', { name: dyeName(BALANCE.dyes.list[haul.dye].id) }), 56, COLORS.gold, 'dye']);
  // the tiles and their names come grouped and ordered alike (best first)
  const tiles = gearTiles(haul.drops, icons);
  const names = dropLines(haul.drops);
  const tiers = names.map(([, color]) => Math.max(0, TIER_COLORS.indexOf(color)));
  const parts = chestParts(icons, chest);
  const plan: HaulPlan = haulPlan({ chest: parts !== null, lines: lines.length, tiers });
  const gearH = tiles.length * GEAR_TILE_STEP;
  const root = new Container();
  // a chest opens on a stage of its own: the lobby behind it dimmed far enough that the chest does
  // not read as part of the list it was opened from
  const shade = root.addChild(backdrop(w, h, parts ? 0.86 : 0.7));
  // the rays and the opening chest behind the box (the box pops out in front of the chest, its lid
  // flung out from behind it, never over its rows), the flash and the sparks in front
  const rays = new Burst({ rays: { n: 16, r: 640, color: COLORS.gold, peak: 0.5 } });
  rays.view.position.set(w / 2, h / 2);
  root.addChild(rays.view);
  const boxH = 160 + lines.reduce((n, [, size]) => n + size + 36, 0) + (gearH > 0 ? gearH + 20 : 0) + 200;
  const box = new Container();
  box.position.set(w / 2, h / 2);
  box.addChild(panel(BOX_W, boxH));
  let y = -boxH / 2 + 80;
  const title = label(t('haul.title'), 72, COLORS.saffron);
  title.y = y;
  box.addChild(title);
  y += 90;
  const rows: Row[] = [];
  for (const [text, size, fill, coin] of lines) {
    const row = new Container();
    const l: Text = fit(label(text, size, fill), 780);
    l.y = y + size / 2;
    row.addChild(l);
    // a dye is drawn as its colour's disc, the way the dye panel shows it
    const dye = coin === 'dye' && haul.dye !== undefined ? BALANCE.dyes.list[haul.dye]?.id : undefined;
    const icon = dye ? dyeDisc(dye, size * 0.75) : iconSprite(icons, coin, size * 1.5);
    if (icon) {
      // the coin and the line centred together, a small gap between
      const gap = 16;
      const left = -(icon.width + gap + l.width) / 2;
      icon.position.set(left + icon.width / 2, l.y);
      l.x = left + icon.width + gap + l.width / 2;
      row.addChild(icon);
    }
    rows.push({ view: box.addChild(row), y: l.y });
    y += size + 36;
  }
  // each piece of gear a row: the tile on the left, its rarity and name beside it
  tiles.forEach((tile, i) => {
    const row = new Container();
    const cy = y + 10 + GEAR_TILE / 2 + i * GEAR_TILE_STEP;
    const [text, color] = names[i] ?? ['', COLORS.text];
    const name = fit(label(text, 48, color, { stroke: { color: COLORS.outline, width: 6 } }), NAME_W);
    const left = -(GEAR_TILE + 30 + name.width) / 2;
    tile.position.set(left + GEAR_TILE / 2, cy);
    name.anchor.set(0, 0.5);
    name.position.set(left + GEAR_TILE + 30, cy);
    const halo = tileHalo(GEAR_TILE, tiers[i] ?? 0, color);
    if (halo) {
      halo.position.copyFrom(tile.position);
      row.addChild(halo);
    }
    const back = tile.addChild(tileBack(GEAR_TILE));
    row.addChild(tile, name);
    rows.push({ view: box.addChild(row), y: cy, flip: { tile, back, halo, at: plan.flips[i] ?? 0 } });
  });
  const ok = button(t('haul.ok'), 400, 120, close);
  ok.y = boxH / 2 - 100;
  box.addChild(ok);
  // the chest stands on the middle of the screen, its lid hinged on top: the body hangs from the
  // seam (its top) and the lid stands on it (its foot), so both turn about the seam
  // the seam where the chest's middle (lid and body together) is the screen's
  const seam = h / 2 - (parts ? (parts.body.height - parts.lid.height) / 2 : 0);
  const body = new Container();
  body.position.set(w / 2, seam);
  const flash = glow(CHEST * 0.7, CHEST * 0.25, COLORS.gold, { steps: 4, spread: 30, alpha: 0.9, round: true });
  flash.eventMode = 'none';
  const lid = new Container();
  if (parts) {
    body.addChild(parts.body);
    lid.addChild(parts.lid);
    root.addChild(body, lid);
  }
  root.addChild(box);
  // the seam's flash over the box as it pops, gone before its rows have landed
  if (parts) root.addChild(flash);
  const sparks = new Burst({ sparks: { n: 16, reach: 460, colors: [COLORS.gold, COLORS.saffron, COLORS.jade, COLORS.copper], size: 28 } });
  sparks.view.position.set(w / 2, h / 2);
  root.addChild(sparks.view);
  if (!played.has(haul)) played.set(haul, { last: -1, skipped: false });
  const state = played.get(haul)!;

  const pose = (age: number) => {
    if (parts) {
      const c = chestPose(age, plan);
      body.visible = c.alpha > 0;
      body.alpha = c.alpha;
      body.scale.set(c.sx, c.sy);
      body.rotation = c.rot;
      body.y = seam - c.lift;
      const l = lidPose(age, plan);
      lid.visible = l !== null && c.alpha > 0.01;
      if (l) {
        // on the seam's middle, the body's own origin
        lid.position.set(body.x + l.dx, body.y + l.dy);
        lid.rotation = c.rot + l.rot;
        lid.scale.set(c.sx, c.sy);
        lid.alpha = l.alpha * Math.min(1, c.alpha * 3);
      }
      const q = haulBurstAt(age, plan);
      // the flash at the seam is quicker than the rays, so the rows come out of it clear
      const fq = q === null ? 1 : (q * HAUL.burst) / HAUL.flash;
      flash.visible = fq < 1;
      flash.position.set(body.x, body.y);
      if (fq < 1) {
        flash.alpha = (1 - fq) * (1 - fq);
        flash.scale.set(0.6 + 1.2 * fq);
      }
      rays.set(q);
      sparks.set(q);
    }
    box.visible = age >= plan.box;
    box.scale.set(popScale(age - plan.box));
    rows.forEach((r, i) => {
      const at = plan.rows[i] ?? 0;
      const p = rowPose(age, at);
      // out of the chest at the box's middle, or rising from just below its place
      const from = plan.chest ? 0 : r.y + 50;
      r.view.pivot.y = r.y;
      r.view.y = from + (r.y - from) * p.k;
      r.view.scale.set(p.scale);
      r.view.alpha = p.alpha;
      if (r.flip) {
        const f = flipAt(age, r.flip.at);
        r.flip.tile.scale.x = f.sx;
        r.flip.back.visible = !f.face;
        if (r.flip.halo) {
          const g = glowAt(age, r.flip.at);
          r.flip.halo.visible = g > 0;
          r.flip.halo.alpha = g;
          r.flip.halo.scale.set(0.85 + 0.25 * g);
        }
      }
    });
  };
  shade.on('pointertap', () => {
    state.skipped = true;
    pose(REVEALED);
  });
  return {
    view: root,
    pop(age) {
      if (box.destroyed) return;
      const instant = motionInstant() || state.skipped;
      if (!instant && age > state.last) for (const cue of haulCuesBetween(plan, state.last, age)) uiSound(cue);
      state.last = Math.max(state.last, age);
      pose(instant ? REVEALED : age);
    },
  };
}
