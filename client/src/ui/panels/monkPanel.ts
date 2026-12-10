import { Container, Graphics } from 'pixi.js';
import { MONK_IDS, MONK_LEAN, MONK_STATS, type MonkId } from '@hk/engine';
import { t } from '../../i18n';
import { dyeShopOpen } from '../../meta/dyes';
import { monkPrice, ownsMonk } from '../../meta/monks';
import type { SaveData } from '../../meta/save';
import { monkChapter, monkOpen } from '../../meta/unlocks';
import { iconSprite, lockIcon, type IconSheet } from '../hud/buildBar';
import { isWideFrame } from '../hud/hudLayout';
import { breakAtPause } from '../challenge/weeklyPage';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';

// The monk panel, opened from the lobby's avatar (docs/content.md "Monks"): one row per monk
// with his portrait (art/icons/monks), his kick (the move and how his charge fills), his stats,
// the cards his kick rides on (engine MONK_LEAN; the bot and the hint hand favour them), and a
// button to play as him or to buy him with jade, or the chapter that puts him on sale. Changes go to the
// lobby, which stores them and redraws.

export interface MonkActions {
  choose(id: MonkId): void;
  buy(id: MonkId): void;
  /** Opens monk `id`'s dye shop; absent where there is none (the corgi build). */
  dye?(id: MonkId): void;
  close(): void;
}

/** A row's width: wider in a landscape frame's two columns, so a kick line wraps less. */
const W_TALL = 1000;
const W_WIDE = 1180;
/** A row's least height; a row grows when its kick line wraps past the button (long translations). */
const ROW_H = 380;
const ROW_GAP = 20;
/** The novice is drawn smaller, as in the run (Game.ts MONK_HEIGHT). */
const PORTRAIT: Record<MonkId, number> = { kicker: 310, fat: 310, novice: 270 };

/** The numbers a monk's stats line shows, all as positive amounts (the text carries the sign). */
export function statArgs(id: MonkId): Record<string, number> {
  const s = MONK_STATS[id];
  // regen is per mille of max health per second, shown as a percent (gear/statText.ts)
  return { hp: Math.abs(s.maxHp ?? 0), speed: Math.abs(s.speed ?? 0), xp: s.xp ?? 0, crit: s.crit ?? 0, regen: (s.regen ?? 0) / 10 };
}

/** The favoured cards' icons, this big and this far apart, in a row under the portrait. */
const LEAN = 50;
const LEAN_GAP = 4;
/** The portrait column's centre, from the row's left edge. */
const PORTRAIT_X = 185;

/** A monk's row with its top edge at y 0, and its height. */
function row(save: SaveData, id: MonkId, icons: IconSheet, a: MonkActions, W: number): { c: Container; h: number } {
  const c = new Container();
  const chosen = save.monk === id;
  const owned = ownsMonk(save, id);
  const textX = -W / 2 + 340;
  const textW = W / 2 - 50 - textX;
  const line = (text: string, size: number, fill: number, y: number, wrap = false) => {
    const l = label(text, size, fill, { align: 'left' });
    // the stats break after a comma, never inside "speed +20%"; the kick line wraps freely
    if (wrap && l.width > textW && !breakAtPause(l, text, textW)) {
      Object.assign(l.style, { wordWrap: true, breakWords: true, wordWrapWidth: textW });
    }
    fit(l, textW);
    l.anchor.set(0, 0);
    l.position.set(textX, y);
    c.addChild(l);
    return l;
  };
  const name = line(t(`monk.${id}.name`), 60, chosen ? COLORS.saffron : COLORS.text, 20);
  const role = line(t(`monk.${id}.role`, statArgs(id)), 48, COLORS.text, name.y + name.height + 8, true);
  const stats = line(t(`monk.${id}.stats`, statArgs(id)), 48, COLORS.dim, role.y + role.height + 10, true);
  // the button (96 high) sits under the text, at the row's foot unless the text runs lower
  const bx = textX + 170;
  const by = Math.max(ROW_H - 62, stats.y + stats.height + 16 + 48);
  const h = Math.max(ROW_H, by + 48 + 14, PORTRAIT.kicker + LEAN + 60);
  const back = panel(W - 60, h, chosen ? 0x3a3326 : COLORS.panelLocked, 28, chosen ? 'card_evolve' : undefined);
  back.y = h / 2;
  c.addChildAt(back, 0);
  if (chosen) c.addChildAt(new Graphics().roundRect(-(W - 60) / 2, 0, W - 60, h, 28).stroke({ color: COLORS.saffron, width: 8 }), 1);
  // the portrait and, under it, his favoured cards ('relic' is the relic he takes into the next run)
  const top = (h - PORTRAIT.kicker - LEAN - 14) / 2;
  const portrait = iconSprite(icons, `monk_${id}`, PORTRAIT[id]);
  if (portrait) {
    portrait.position.set(-W / 2 + PORTRAIT_X, top + PORTRAIT.kicker / 2 + (PORTRAIT.kicker - PORTRAIT[id]) / 2);
    if (!owned) portrait.alpha = 0.6;
    c.addChild(portrait);
  }
  const lean = MONK_LEAN[id];
  const leanX = -W / 2 + PORTRAIT_X - ((lean.length - 1) * (LEAN + LEAN_GAP)) / 2;
  lean.forEach((card, k) => {
    const icon = iconSprite(icons, card === 'relic' ? save.relic : card, LEAN);
    if (!icon) return;
    icon.position.set(leanX + k * (LEAN + LEAN_GAP), top + PORTRAIT.kicker + 14 + LEAN / 2);
    if (!owned) icon.alpha = 0.6;
    c.addChild(icon);
  });
  // an owned monk's robe dyes, beside his button: dimmed until the shop opens (a tap says when)
  if (owned && a.dye) {
    const open = dyeShopOpen(save);
    const d = button(t('dye.button'), 200, 96, () => a.dye?.(id), { size: 48, fill: open ? COLORS.saffron : COLORS.panelLocked,
      textFill: open ? undefined : COLORS.dim });
    d.position.set(bx + 290, by);
    c.addChild(d);
  }
  if (chosen) {
    const l = label(t('monk.playing'), 48, COLORS.saffron);
    l.position.set(bx, by);
    c.addChild(l);
  } else if (owned) {
    const b = button(t('monk.play'), 340, 96, () => a.choose(id), { size: 48 });
    b.position.set(bx, by);
    c.addChild(b);
  } else if (!monkOpen(save, id)) {
    // not for sale before his chapter (docs/unlocks.md): a lock and the chapter that opens him
    const lock = lockIcon(icons, 56);
    lock.position.set(textX + 28, by);
    const l = fit(label(t('tab.unlockChapter', { n: monkChapter(id) }), 48, COLORS.dim, { align: 'left' }), textW - 120);
    l.anchor.set(0, 0.5);
    l.position.set(textX + 70, by);
    c.addChild(l, lock);
  } else {
    const afford = save.jade >= monkPrice(id);
    const b = button(t('shop.price', { jade: monkPrice(id) }), 340, 96, () => a.buy(id), {
      fill: afford ? COLORS.jade : COLORS.panelLocked,
      textFill: afford ? COLORS.outline : COLORS.dim,
      size: 48,
    });
    b.position.set(bx, by);
    c.addChild(b);
  }
  return { c, h };
}

export function monkPanel(w: number, h: number, save: SaveData, icons: IconSheet, a: MonkActions): Container {
  const view = new Container();
  view.addChild(backdrop(w, h));
  // a landscape frame is too short for the column: the rows in two, the first column filled first
  const cols = isWideFrame({ w, h }) ? 2 : 1;
  const W = cols === 2 ? W_WIDE : W_TALL;
  const rows = MONK_IDS.map((id) => row(save, id, icons, a, W));
  const perCol = Math.ceil(rows.length / cols);
  const columns = Array.from({ length: cols }, (_, k) => rows.slice(k * perCol, (k + 1) * perCol));
  const boxH = 140 + Math.max(...columns.map((col) => col.reduce((sum, r) => sum + r.h + ROW_GAP, 0))) + 150;
  const box = new Container();
  box.position.set(w / 2, h / 2);
  // tall rows in a long language still leave the panel on screen
  box.scale.set(Math.min(1, (h - 80) / boxH));
  box.addChild(panel(cols * W, boxH));
  const title = label(t('monk.title'), 64);
  title.y = -boxH / 2 + 75;
  box.addChild(title);
  columns.forEach((col, k) => {
    let y = -boxH / 2 + 140 + ROW_GAP / 2;
    for (const r of col) {
      r.c.position.set((k - (cols - 1) / 2) * W, y);
      box.addChild(r.c);
      y += r.h + ROW_GAP;
    }
  });
  const back = button(t('common.back'), 400, 110, () => a.close(), { fill: COLORS.panelLocked });
  back.y = boxH / 2 - 85;
  box.addChild(back);
  view.addChild(box);
  return view;
}
