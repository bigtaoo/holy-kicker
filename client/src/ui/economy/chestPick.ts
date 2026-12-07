import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { bestTier, type ItemId } from '../../meta/gear';
import type { SaveData } from '../../meta/save';
import { targetItems } from '../../meta/shop';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { isWideFrame } from '../hud/hudLayout';
import { itemName, TIER_COLORS, tierName } from '../gear/gearText';
import { button } from '../widgets/button';
import { COLORS, shade } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { fit, label } from '../widgets/text';

// The targeted jade chest's picker (docs/design.md "Economy"): from the chapter 20 clear the
// jade chest's gear all comes as one item the player picks, out of those still below the top
// tier, each shown with the tier it is at now. Tapping one buys the chest; builder only, the
// buying lives in lobbyEconomy.ts.

export interface ChestPickActions {
  pick(item: ItemId): void;
  close(): void;
}

const TILE_W = 260;
const TILE_H = 300;
const GAP = 24;

/** Columns of tiles: three in portrait, five on a landscape frame. */
export function pickColumns(wide: boolean, n: number): number {
  return Math.max(1, Math.min(n, wide ? 5 : 3));
}

export function chestPick(save: SaveData, w: number, h: number, icons: IconSheet, a: ChestPickActions): Container {
  const root = new Container();
  root.addChild(backdrop(w, h));
  const items = targetItems(save);
  const wide = isWideFrame({ w, h });
  const per = pickColumns(wide, items.length);
  const rows = Math.ceil(items.length / per);
  const boxW = Math.max(960, per * TILE_W + (per - 1) * GAP + 120);
  const boxH = 420 + rows * (TILE_H + GAP) + 200;
  const box = new Container();
  box.position.set(w / 2, h / 2);
  box.addChild(panel(boxW, boxH));
  const top = -boxH / 2;
  const title = fit(label(t('shop.pickTitle'), 64, COLORS.saffron), boxW - 80);
  title.y = top + 80;
  const note = label(`${t('shop.pickNote')} · ${t('shop.price', { jade: BALANCE.shop.jadeChest.jade })}`, 48, COLORS.dim, {
    align: 'center', wordWrap: true, wordWrapWidth: boxW - 100, breakWords: true,
  });
  note.anchor.set(0.5, 0);
  note.y = top + 140;
  box.addChild(title, note);
  const rowW = per * TILE_W + (per - 1) * GAP;
  const gridTop = top + 160 + Math.max(note.height, 110) + 40;
  items.forEach((item, i) => {
    const row = Math.floor(i / per);
    // the last row's tiles sit centred under the others
    const inRow = Math.min(per, items.length - row * per);
    const x = -(inRow * TILE_W + (inRow - 1) * GAP) / 2 + (i % per) * (TILE_W + GAP) + TILE_W / 2;
    const tile = pickTile(save, item, icons, () => a.pick(item));
    tile.position.set(Math.max(-rowW / 2 + TILE_W / 2, x), gridTop + row * (TILE_H + GAP) + TILE_H / 2);
    box.addChild(tile);
  });
  const back = button(t('common.back'), 400, 110, a.close, { fill: COLORS.panelLocked });
  back.y = top + boxH - 110;
  box.addChild(back);
  root.addChild(box);
  return root;
}

/** One item: its icon framed in its tier's colour, its name and the tier it is at now. */
function pickTile(save: SaveData, item: ItemId, icons: IconSheet, onTap: () => void): Container {
  const c = new Container();
  const tier = bestTier(save.gear, item);
  const color = tier === -1 ? COLORS.dim : TIER_COLORS[tier]!;
  c.addChild(new Graphics().roundRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H, 26).fill(shade(color, -0.6)).stroke({ color, width: 7 }));
  const icon = iconSprite(icons, item, 140);
  if (icon) {
    icon.y = -50;
    c.addChild(icon);
  }
  const name = fit(label(itemName(item), 40, COLORS.text), TILE_W - 24);
  name.y = 60;
  c.addChild(name);
  // an item not owned yet shows no tier
  if (tier !== -1) {
    const at = fit(label(tierName(tier), 36, color), TILE_W - 24);
    at.y = 110;
    c.addChild(at);
  }
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.on('pointertap', onTap);
  return c;
}
