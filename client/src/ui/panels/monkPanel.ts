import { Container, Graphics } from 'pixi.js';
import { MONK_IDS, MONK_LEAN, MONK_STATS, type MonkId } from '@hk/engine';
import { MONK_CARD } from '@hk/engine/monkCards';
import { t } from '../../i18n';
import { dyeShopOpen } from '../../meta/dyes';
import { monkPrice, ownsMonk } from '../../meta/monks';
import type { SaveData } from '../../meta/save';
import { monkChapter, monkOpen } from '../../meta/unlocks';
import { passiveDesc } from '../cards/cardText';
import { iconSprite, lockIcon, type IconSheet } from '../hud/buildBar';
import { isWideFrame } from '../hud/hudLayout';
import { breakAtPause } from '../challenge/weeklyPage';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';

// The monk panel, opened from the lobby's avatar (docs/content.md "Monks"): a tile per monk with
// his portrait (art/icons/monks) and name, the one in play ringed in saffron; a tap on a tile shows
// that monk below: his kick (the move and how his charge fills), his stats, his own card (the one
// only he draws, engine monkCards.ts), the cards his kick rides on (engine MONK_LEAN; the bot and
// the hint hand favour them), and a button to play as him or to buy him with jade, or the chapter
// that puts him on sale. One monk at a time keeps every line at full size in the short 3:4 frame.
// Changes go to the lobby, which stores them and redraws.

export interface MonkActions {
  choose(id: MonkId): void;
  buy(id: MonkId): void;
  /** Opens monk `id`'s dye shop; absent where there is none (the corgi build). */
  dye?(id: MonkId): void;
  close(): void;
}

/** The panel's width, portrait and landscape. */
const W_TALL = 1020;
const W_WIDE = 2400;
/** A portrait tile's size and the portrait in it; the novice is drawn smaller, as in the run (Game.ts MONK_HEIGHT). */
const TILE_H = 330;
const TILE_GAP = 16;
/** The tile row's inset from the panel's edge (tighter than the text's, so a 48 name fits a portrait tile). */
const TILE_PAD = 30;
const PORTRAIT: Record<MonkId, number> = { kicker: 230, fat: 230, novice: 200 };
/** The own card's icon and the favoured cards' icons, and their gap. */
const OWN = 72;
const LEAN = 60;
const LEAN_GAP = 8;
/** The text's inset from the panel's edge. */
const PAD = 60;

/** The numbers a monk's stats line shows, all as positive amounts (the text carries the sign). */
export function statArgs(id: MonkId): Record<string, number> {
  const s = MONK_STATS[id];
  // regen is per mille of max health per second, shown as a percent (gear/statText.ts)
  return { hp: Math.abs(s.maxHp ?? 0), speed: Math.abs(s.speed ?? 0), xp: s.xp ?? 0, crit: s.crit ?? 0, regen: (s.regen ?? 0) / 10 };
}

/** The monk last shown, kept while the monk in play stays the same (a trip to the dye shop and back). */
let shown: { id: MonkId; playing: MonkId } | null = null;

/** A monk's tile, `w` wide, top edge at y 0: tapping it shows him. */
function tile(save: SaveData, id: MonkId, icons: IconSheet, w: number, lit: boolean, show: () => void): Container {
  const c = new Container();
  const playing = save.monk === id;
  const owned = ownsMonk(save, id);
  const back = panel(w, TILE_H, lit ? 0x3a3326 : COLORS.panelLocked, 24, lit ? 'card_evolve' : undefined);
  back.y = TILE_H / 2;
  c.addChild(back);
  if (playing) c.addChild(new Graphics().roundRect(-w / 2, 0, w, TILE_H, 24).stroke({ color: COLORS.saffron, width: 8 }));
  const portrait = iconSprite(icons, `monk_${id}`, PORTRAIT[id]);
  if (portrait) {
    portrait.position.set(0, 24 + PORTRAIT.kicker / 2 + (PORTRAIT.kicker - PORTRAIT[id]) / 2);
    if (!owned) portrait.alpha = 0.6;
    c.addChild(portrait);
  }
  if (!owned && !monkOpen(save, id)) {
    const lock = lockIcon(icons, 56);
    lock.position.set(w / 2 - 44, 44);
    c.addChild(lock);
  }
  const name = fit(label(t(`monk.${id}.name`), 48, playing ? COLORS.saffron : COLORS.text), w - 16);
  name.position.set(0, TILE_H - 44);
  c.addChild(name);
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.on('pointertap', show);
  return c;
}

/** The shown monk's lines, `w` wide, top edge at y 0, and their height. */
function detail(save: SaveData, id: MonkId, icons: IconSheet, a: MonkActions, w: number): { c: Container; h: number } {
  const c = new Container();
  const playing = save.monk === id;
  const owned = ownsMonk(save, id);
  const left = -w / 2;
  const line = (text: string, size: number, fill: number, x: number, y: number, width: number) => {
    const l = label(text, size, fill, { align: 'left' });
    // a line breaks after a comma or colon where it can, never inside "speed +20%"; else it wraps freely
    if (l.width > width && !breakAtPause(l, text, width)) {
      Object.assign(l.style, { wordWrap: true, breakWords: true, wordWrapWidth: width });
    }
    fit(l, width);
    l.anchor.set(0, 0);
    l.position.set(x, y);
    c.addChild(l);
    return l;
  };
  const below = (l: { y: number; height: number }, gap: number) => l.y + l.height + gap;
  const name = line(t(`monk.${id}.name`), 60, playing ? COLORS.saffron : COLORS.text, left, 0, w);
  const role = line(t(`monk.${id}.role`, statArgs(id)), 48, COLORS.text, left, below(name, 10), w);
  const stats = line(t(`monk.${id}.stats`, statArgs(id)), 48, COLORS.dim, left, below(role, 12), w);
  // his own card: its icon, then its name and what it does
  const own = MONK_CARD[id];
  const ownY = below(stats, 22);
  const ownIcon = iconSprite(icons, own, OWN);
  if (ownIcon) {
    ownIcon.position.set(left + OWN / 2, ownY + OWN / 2);
    c.addChild(ownIcon);
  }
  const ownText = line(t('monk.own', { name: t(`passive.${own}.name`), desc: passiveDesc(own) }), 48, COLORS.saffron, left + OWN + 20,
    ownY + 6, w - OWN - 20);
  // the cards his kick rides on, his own first ('relic' is the relic he takes into the next run)
  const leanY = Math.max(ownY + OWN, below(ownText, 0)) + 22;
  MONK_LEAN[id].forEach((card, k) => {
    const icon = iconSprite(icons, card === 'relic' ? save.relic : card, LEAN);
    if (!icon) return;
    icon.position.set(left + LEAN / 2 + k * (LEAN + LEAN_GAP), leanY + LEAN / 2);
    if (!owned) icon.alpha = 0.6;
    c.addChild(icon);
  });
  // the button row: play, playing, his price or the chapter that opens him, and his robe dyes
  const by = leanY + LEAN + 40 + 48;
  const bx = left + 170;
  if (owned && a.dye) {
    const open = dyeShopOpen(save);
    const d = button(t('dye.button'), 200, 96, () => a.dye?.(id), { size: 48, fill: open ? COLORS.saffron : COLORS.panelLocked,
      textFill: open ? undefined : COLORS.dim });
    d.position.set(bx + 290, by);
    c.addChild(d);
  }
  if (playing) {
    const l = label(t('monk.playing'), 48, COLORS.saffron);
    l.position.set(bx, by);
    c.addChild(l);
  } else if (owned) {
    const b = button(t('monk.play'), 340, 96, () => a.choose(id), { size: 48 });
    b.position.set(bx, by);
    c.addChild(b);
  } else if (!monkOpen(save, id)) {
    // not for sale before his chapter (docs/unlocks.md): a lock and the chapter that opens him
    const lock = lockIcon(icons, 44);
    lock.position.set(left + 22, by);
    const l = fit(label(t('tab.unlockChapter', { n: monkChapter(id) }), 48, COLORS.dim, { align: 'left' }), w - 46);
    l.anchor.set(0, 0.5);
    l.position.set(left + 46, by);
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
  return { c, h: by + 48 };
}

export function monkPanel(w: number, h: number, save: SaveData, icons: IconSheet, a: MonkActions): Container {
  const view = new Container();
  view.addChild(backdrop(w, h));
  const W = isWideFrame({ w, h }) ? W_WIDE : W_TALL;
  const tileW = Math.min(420, (W - 2 * TILE_PAD - (MONK_IDS.length - 1) * TILE_GAP) / MONK_IDS.length);
  const box = new Container();
  box.position.set(w / 2, h / 2);
  view.addChild(box);
  const draw = (id: MonkId) => {
    shown = { id, playing: save.monk };
    box.removeChildren().forEach((child) => child.destroy({ children: true }));
    const d = detail(save, id, icons, a, W - 2 * PAD);
    const boxH = 125 + TILE_H + 30 + d.h + 30 + 130;
    // a long language's lines still leave the panel on screen
    box.scale.set(Math.min(1, (h - 80) / boxH));
    box.addChild(panel(W, boxH));
    const title = label(t('monk.title'), 64);
    title.y = -boxH / 2 + 68;
    box.addChild(title);
    const row = (MONK_IDS.length - 1) / 2;
    MONK_IDS.forEach((m, k) => {
      const c = tile(save, m, icons, tileW, m === id, () => {
        if (m !== id) draw(m);
      });
      c.position.set((k - row) * (tileW + TILE_GAP), -boxH / 2 + 125);
      box.addChild(c);
    });
    d.c.y = -boxH / 2 + 125 + TILE_H + 30;
    box.addChild(d.c);
    const back = button(t('common.back'), 400, 110, () => a.close(), { fill: COLORS.panelLocked });
    back.y = boxH / 2 - 75;
    box.addChild(back);
  };
  draw(shown && shown.playing === save.monk ? shown.id : save.monk);
  return view;
}
