import { Container, Graphics, Rectangle } from 'pixi.js';
import type { SpellId } from '@hk/engine';
import { t } from '../../i18n';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { PAPER_CARDS, cardShadow, iconDisc, paperFace } from '../cards/cardDress';
import { BADGE } from './playCard';
import { RIBBON } from '../widgets/palette';
import { playSeal, sealStamp } from '../widgets/sealStamp';
import { COLORS } from '../widgets/colors';
import { fit, label } from '../widgets/text';

// A technique as a card, on the first run's results (resultsTechnique.ts) and in the lobby's picker
// (techniqueRow.ts): a slip with the spell's icon, its name under it on the panel (in ink on the
// slip it would crowd the border's corner keys, and a two-word name would wrap across them). On the
// monk's the slip is talisman paper (docs/art-direction.md "5. Materials"): the spell's cinnabar ribbon
// hangs from the top edge behind the icon disc and ends just under it. The one chosen wears a
// vermilion seal on its upper right, a saffron halo and a gold name. "None" and the corgi's slip is a
// lacquer tile with the icon on a square.

/** A technique card's height, its slip and its name under it (room for two lines); its width is the caller's. */
export const TECHNIQUE_CARD_H = 340;
/** The slip's height, the top of a card. */
export const TECHNIQUE_SLIP_H = 200;
const SLIP_H = TECHNIQUE_SLIP_H;
const RADIUS = 26;
/** The icon disc: its radius, and its middle from the slip's top edge. */
const DISC_R = 56;
const DISC_Y = 90;
/** The ribbon's notched tail, this far below the disc. */
const TAIL_GAP = 26;
/** The name's top, under the slip. */
const NAME_GAP = 18;
/** The chosen card's seal: its size, its middle in from the slip's upper right corner, and its slant. */
const SEAL_S = 76;
const SEAL_IN = 58;
const SEAL_TURN = -0.12;
/** The halo round the chosen slip: its gap from the edge and its width. */
const HALO_GAP = 10;
const HALO_W = 8;

/** A square with the spell's icon (an empty square for none), `size` across: a lacquer tile's art. */
function techniqueSquare(icons: IconSheet, id: SpellId | null, size: number, on: boolean): Container {
  const c = new Container();
  c.addChild(new Graphics().roundRect(-size / 2, -size / 2, size, size, 26).fill(on ? BADGE.fill : BADGE.off)
    .stroke({ color: on ? COLORS.saffron : COLORS.outline, width: on ? 10 : 6 }));
  const icon = id && iconSprite(icons, id, size * 0.8);
  if (icon) c.addChild(icon);
  return c;
}

export interface TechniqueCardOptions {
  /** The technique the run will start with. */
  chosen: boolean;
  /** Taken just now: its seal stamps down (with its thump) instead of lying there already. */
  stamp?: boolean;
  onTap(): void;
}

/** How a slip shows that it is the chosen one: not at all (the lobby's badge), a seal lying there, or one stamping down now. */
export type SlipSeal = 'none' | 'pose' | 'stamp';

/** Technique `id`'s slip alone, `w` x TECHNIQUE_SLIP_H, centred on its origin: the card's top and the lobby's badge. */
export function techniqueSlip(icons: IconSheet, id: SpellId | null, w: number, seal: SlipSeal, chosen = seal !== 'none'): Container {
  const slip = new Container();
  const discY = -SLIP_H / 2 + DISC_Y;
  if (PAPER_CARDS && id !== null) {
    slip.addChild(cardShadow(w, SLIP_H, RADIUS), paperFace('spell', w, SLIP_H, RADIUS, 0, false, discY + DISC_R + TAIL_GAP));
    const disc = iconDisc('spell', DISC_R, RIBBON.spell);
    disc.y = discY;
    slip.addChild(disc);
    const icon = iconSprite(icons, id, DISC_R * 1.5);
    if (icon) {
      icon.y = discY;
      slip.addChild(icon);
    }
    const [x, y] = [w / 2 - SEAL_IN, -SLIP_H / 2 + SEAL_IN];
    if (seal === 'stamp') playSeal(slip, x, y, SEAL_S, { rotation: SEAL_TURN });
    else if (seal === 'pose') {
      const s = sealStamp(slip, x, y, SEAL_S, SEAL_TURN);
      s.pose(s.duration);
    }
  } else {
    slip.addChild(new Graphics().roundRect(-w / 2, -SLIP_H / 2, w, SLIP_H, RADIUS)
      .fill({ color: chosen ? COLORS.saffron : COLORS.outline, alpha: chosen ? 0.3 : 0.35 })
      .stroke({ color: chosen ? COLORS.gold : COLORS.dim, width: chosen ? 8 : 4 }));
    slip.addChild(techniqueSquare(icons, id, 120, id !== null));
  }
  return slip;
}

/** Technique `id` (null for none) as a card `w` wide and TECHNIQUE_CARD_H high, centred on its origin. */
export function techniqueCard(icons: IconSheet, id: SpellId | null, w: number, o: TechniqueCardOptions): Container {
  const h = TECHNIQUE_CARD_H;
  const c = new Container();
  const top = -h / 2 + SLIP_H / 2;
  if (o.chosen) {
    c.addChild(
      new Graphics().roundRect(-w / 2 - HALO_GAP, top - SLIP_H / 2 - HALO_GAP, w + 2 * HALO_GAP, SLIP_H + 2 * HALO_GAP, RADIUS + HALO_GAP)
        .stroke({ color: COLORS.saffron, width: HALO_W }),
    );
  }
  const slip = techniqueSlip(icons, id, w, o.chosen ? (o.stamp ? 'stamp' : 'pose') : 'none', o.chosen);
  slip.y = top;
  c.addChild(slip);
  // a name too long for the card wraps at full size rather than shrinking under the UI's minimum
  const name = label(id ? t(`spell.${id}.name`) : t('technique.none'), 48, o.chosen ? COLORS.gold : COLORS.text, {
    stroke: { color: COLORS.outline, width: 8 },
    wordWrap: true,
    wordWrapWidth: w + 20,
  });
  name.anchor.set(0.5, 0);
  fit(name, w + 20);
  name.y = top + SLIP_H / 2 + NAME_GAP;
  c.addChild(name);
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.hitArea = new Rectangle(-w / 2, -h / 2, w, h);
  c.on('pointertap', () => o.onTap());
  return c;
}
