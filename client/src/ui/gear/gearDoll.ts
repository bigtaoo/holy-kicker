import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import type { GearSlot, ItemId, Tier } from '../../meta/gear';
import type { SaveData } from '../../meta/save';
import { lockedLook, type IconSheet } from '../hud/buildBar';
import { gearIcon } from './gearIcons';
import { gearPlaque } from './gearPlaque';
import { SOCKET_SLOTS, type SocketSlot } from '../../meta/inscriptions';
import { showsSockets, socketSeal } from './inscriptionSeal';
import { itemName, mergeReady, TIER_COLORS, tierName } from './gearText';
import { dangerShapes, vision } from '../layout/vision';
import { BADGE } from '../lobby/playCard';
import { COLORS, shade } from '../widgets/colors';
import { label } from '../widgets/text';
import { playTap } from '../widgets/button';

// The Gear tab's paper doll (docs/design.md "Lobby layout"): the chosen monk in the middle and
// his six slots around him, three a side, each a round light badge (the Play tab's rail family)
// with the item's picture, sitting on a lacquer plaque (gearPlaque.ts) that carries its name (one
// size, a second line rather than smaller) and its tier under that. Weapon, wrists and waist on the left; neck, body and feet on the right.

const SLOT_R = 66;
/** A socket's seal on a slot's shoulder. */
const SEAL_R = 32;
/** From one slot's badge centre to the next one's down a side. */
const SLOT_STEP = 318;
/**
 * A side's centre from the middle and its labels' width, clear of the hero and the screen's edge:
 * wide enough for an English name, and "Not found yet", on one line at full size (48).
 */
const SIDE_X = 342;
const TEXT_W = 360;
/** How far a slot's plaque reaches past its text's column on each side. */
const PLAQUE_PAD = 12;
/** A landscape tab's: the doll stands beside the stats card, with room to spread out. */
const WIDE_SIDE_X = 382;
const WIDE_TEXT_W = 370;
/** How far a landscape doll's labels reach from its middle (the stats card stands beyond them, gearTab.ts). */
export const WIDE_REACH = WIDE_SIDE_X + WIDE_TEXT_W / 2 + PLAQUE_PAD;
/** The open floor between a landscape doll's two columns of plaques. */
export const WIDE_GAP = 2 * (WIDE_SIDE_X - WIDE_TEXT_W / 2 - PLAQUE_PAD);
const NAME_SIZE = 48;
const NAME_LINE = 52;
const TIER_SIZE = 48;
const LIP = 9;
/** The plaque's top edge under the badge, and how far it runs past the last line. */
const PLAQUE_TOP = 22;
const PLAQUE_FOOT = 14;
const READY = 0x4fd1a0;
const STROKE = { stroke: { color: COLORS.outline, width: 7 } };

const CJK = /[\u3040-\u30ff\u3400-\u9fff]/;

const LEFT: readonly GearSlot[] = ['relic', 'bracers', 'sash'];
const RIGHT: readonly GearSlot[] = ['pendant', 'robe', 'sandals'];

/** The doll's height: three slots a side, the lowest with a two-line name. */
export const DOLL_H = SLOT_R + 2 * SLOT_STEP + SLOT_R + LIP + 12 + 2 * NAME_LINE + 2 + TIER_SIZE + 8;
/** Where the hero's feet stand, between the lowest slots' badges (the lobby draws him, gearTab.ts). */
export const HERO_FEET = SLOT_R + 2 * SLOT_STEP + 20;

export interface DollSlot {
  slot: GearSlot;
  item: ItemId;
  tier: Tier | -1;
}

/**
 * The six slots around x = 0 from y = 0 down, room for the hero between them; `wide` widens their
 * labels. Once sockets show, each slot but the relic carries its socket's seal, which `pick` opens.
 */
export function gearDoll(save: SaveData, icons: IconSheet, slots: DollSlot[], open: (slot: GearSlot) => void, wide = false,
  pick?: (i: number) => void): Container {
  const textW = wide ? WIDE_TEXT_W : TEXT_W;
  const sideX = wide ? WIDE_SIDE_X : SIDE_X;
  const c = new Container();
  const seals: Container[] = [];
  const place = (side: readonly GearSlot[], x: number) => side.forEach((slot, i) => {
    const s = slots.find((w) => w.slot === slot)!;
    const ready = mergeReady(save, s.item);
    const b = slotBadge(icons, s.item, s.tier, ready, textW, () => open(slot));
    b.position.set(x, SLOT_R + i * SLOT_STEP);
    c.addChild(b);
    const k = SOCKET_SLOTS.indexOf(slot as SocketSlot);
    if (pick && k >= 0 && showsSockets(save)) {
      // on the badge's other shoulder from the merge dot, over the badge so it takes the tap
      const seal = socketSeal(save, k, icons, SEAL_R, () => pick(k));
      seal.position.set(b.x - SLOT_R * 0.78, b.y - SLOT_R * 0.78);
      seals.push(seal);
    }
  });
  place(LEFT, -sideX);
  place(RIGHT, sideX);
  for (const seal of seals) c.addChild(seal);
  return c;
}

/** A colour-blind palette's second cue: one pip per tier along the badge's foot, common one to supreme eight. */
function tierPips(g: Graphics, tier: number): void {
  const n = tier + 1;
  const step = 0.26;
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + (i - (n - 1) / 2) * step;
    g.circle(Math.cos(a) * (SLOT_R - 9), Math.sin(a) * (SLOT_R - 9), 8).fill(COLORS.text).stroke({ color: COLORS.outline, width: 3 });
  }
}

function slotBadge(icons: IconSheet, item: ItemId, tier: Tier | -1, ready: boolean, textW: number, onTap: () => void): Container {
  const view = new Container();
  const found = tier >= 0;
  const fill = found ? BADGE.fill : BADGE.off;
  const base = new Graphics()
    .circle(0, LIP + 6, SLOT_R).fill({ color: 0x000000, alpha: 0.3 })
    .circle(0, LIP, SLOT_R).fill(shade(fill, -0.35)).stroke({ color: COLORS.outline, width: 7 });
  const top = new Container();
  // the tier's colour is the rim: a ring between two outlines, so pale tiers still read on the light face
  const face = new Graphics().circle(0, 0, SLOT_R).fill(fill).stroke({ color: COLORS.outline, width: 7 });
  if (found)
    face.circle(0, 0, SLOT_R - 9).stroke({ color: TIER_COLORS[tier], width: 10 }).circle(0, 0, SLOT_R - 15).stroke({ color: COLORS.outline,
      width: 3 });
  if (found && dangerShapes(vision())) tierPips(face, tier);
  else face.circle(0, 0, SLOT_R - 14).stroke({ color: shade(fill, -0.12), width: 3 });
  top.addChild(face);
  const icon = gearIcon(icons, item, SLOT_R * 1.4);
  if (icon) {
    if (!found) lockedLook(icon, true);
    top.addChild(icon);
  }
  if (ready) {
    // five alike wait to merge: a jade dot on the badge's shoulder
    top.addChild(new Graphics().circle(SLOT_R * 0.72, -SLOT_R * 0.72, 20).fill(READY).stroke({ color: COLORS.outline, width: 6 }));
  }
  const name = label(itemName(item), NAME_SIZE, found ? COLORS.text : COLORS.dim, {
    // Chinese and Japanese names have no spaces: they may break between any two characters
    // (the wrap measures the letters without their outline, so it wraps a little short of the column)
    ...STROKE,
    wordWrap: true,
    wordWrapWidth: textW - 8,
    lineHeight: NAME_LINE,
    breakWords: CJK.test(itemName(item)),
  });
  name.anchor.set(0.5, 0);
  // it wraps between words; only a single word wider than the column, or a third line (which would
  // run into the slot below), makes it smaller
  const k = Math.min(1, textW / name.width, (2 * NAME_LINE + 8) / name.height);
  name.scale.set(k);
  name.y = SLOT_R + LIP + 12;
  const subText = found ? tierName(tier as Tier) : t('gear.none');
  const sub = label(subText, TIER_SIZE, found ? TIER_COLORS[tier] : COLORS.dim, {
    ...STROKE,
    wordWrap: true,
    wordWrapWidth: textW - 8,
    lineHeight: NAME_LINE,
    breakWords: CJK.test(subText),
  });
  sub.anchor.set(0.5, 0);
  sub.y = name.y + name.height + 2;
  // a long line (de "Noch nicht gefunden") takes a second line when the name left room for it; under
  // a two-line name it stays on one line, shrunk to the column, whichever reads the larger
  const room = SLOT_STEP - SLOT_R - sub.y - 6;
  const scaleOf = () => Math.min(1, textW / sub.width, room / sub.height);
  const wrapped = scaleOf();
  if (wrapped < 1) {
    sub.style.wordWrap = false;
    if (scaleOf() <= wrapped) sub.style.wordWrap = true;
  }
  sub.scale.set(scaleOf());
  const plaque = gearPlaque(textW + 2 * PLAQUE_PAD, PLAQUE_TOP, sub.y + sub.height + PLAQUE_FOOT, found);
  view.addChild(plaque, base, top, name, sub);
  view.eventMode = 'static';
  view.cursor = 'pointer';
  view.hitArea = {
    contains: (x: number, y: number) =>
      x * x + y * y <= (SLOT_R + 16) ** 2 || (Math.abs(x) <= textW / 2 && y > 0 && y <= sub.y + sub.height),
  };
  let down = false;
  const press = (on: boolean) => (top.y = on ? LIP * 0.7 : 0);
  view.on('pointerdown', () => {
    down = true;
    press(true);
  });
  const reset = () => {
    down = false;
    press(false);
  };
  view.on('pointerupoutside', reset);
  view.on('pointerleave', reset);
  view.on('pointerup', () => {
    const fire = down;
    reset();
    if (fire) {
      playTap();
      onTap();
    }
  });
  return view;
}
