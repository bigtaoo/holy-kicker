import { Container } from 'pixi.js';
import { t } from '../../i18n';
import { backLadder, backWaiting, type Back, type BackGift } from '../../meta/back';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { CELL_H, giftCell, type GiftPanelActions, type GiftState } from './giftPanel';

// The return gift's days (meta/back.ts, the monk's "Welcome back"): the welcome week's cells
// (giftPanel.ts) in one row, the claimed ones ticked, today's lit. Its gear is rolled only when it
// is claimed, so a day that pays gear shows the jade chest (which rolls the same way) and how many.
// Builder only: the claiming lives in lobbyEconomy.ts.

const BOX_W = 960;
const BOX_H = 1060;
const GAP = 14;

export function backPanel(back: Back, today: number, w: number, h: number, icons: IconSheet, a: GiftPanelActions): Container {
  const root = new Container();
  root.addChild(backdrop(w, h));
  const box = new Container();
  box.position.set(w / 2, h / 2);
  const top = -BOX_H / 2;
  box.addChild(panel(BOX_W, BOX_H));
  const title = fit(label(t('back.title'), 64, COLORS.saffron), BOX_W - 80);
  title.y = top + 80;
  box.addChild(title);
  const gifts = backLadder(back);
  const ready = backWaiting(back, today) !== null;
  const cw = (BOX_W - 80 - (gifts.length - 1) * GAP) / gifts.length;
  gifts.forEach((gift, i) => {
    const state: GiftState = i < back.given ? 'claimed' : i === back.given && ready ? 'ready' : 'later';
    const haul = { copper: gift.copper ?? 0, jade: gift.jade ?? 0, drops: [] };
    const c = giftCell(i + 1, haul, undefined, state, cw, icons, picture(gift, icons));
    c.position.set((i - (gifts.length - 1) / 2) * (cw + GAP), top + 170 + CELL_H / 2);
    box.addChild(c);
  });
  const note = label(t('back.note', { n: gifts.length }), 48, COLORS.dim, { wordWrap: true, wordWrapWidth: BOX_W - 100, breakWords: true });
  note.y = top + 170 + CELL_H + 40 + note.height / 2;
  box.addChild(note);
  const claim = button(ready ? t('gift.claimNow') : t('gift.later'), 520, 130, () => ready && a.claim(), {
    fill: ready ? COLORS.saffron : COLORS.panelLocked,
    textFill: ready ? COLORS.text : COLORS.dim,
    size: 52,
  });
  claim.y = top + BOX_H - 280;
  const close = button(t('common.back'), 400, 110, a.close, { fill: COLORS.panelLocked });
  close.y = top + BOX_H - 110;
  box.addChild(claim, close);
  root.addChild(box);
  return root;
}

/** A day's picture over its coins: the jade chest and how many for gear, else the bigger coin. */
function picture(gift: BackGift, icons: IconSheet): Container | null {
  const c = new Container();
  const icon = iconSprite(icons, gift.drops ? 'chest_jade' : gift.jade ? 'jade' : 'copper', gift.drops ? 110 : 90);
  if (!icon) return null;
  // up a little, clear of the two coin lines under it
  icon.y = -16;
  c.addChild(icon);
  if (gift.drops) {
    const n = label(`×${gift.drops}`, 48, COLORS.text, { stroke: { color: COLORS.outline, width: 8 } });
    n.position.set(icon.width / 2 - 6, 14);
    c.addChild(n);
  }
  return c;
}
