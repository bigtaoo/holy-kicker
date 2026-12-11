import { Circle, Container, Graphics } from 'pixi.js';
import type { MonkId } from '@hk/engine';
import { MONK_IDS } from '@hk/engine/content';
import { dyeColours } from '../../game/robeDye';
import type { TaoAsset } from '../../game/tao/TaoActor';
import { formatAmount, t, type Key } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { dyeBlock, dyePrice, ownsDye, seasonDye, shopDyes } from '../../meta/dyes';
import { seasonOf } from '../../meta/season';
import type { SaveData } from '../../meta/save';
import { thisTrial } from '../../meta/trial';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { isWideFrame } from '../hud/hudLayout';
import { LobbyFigure } from '../lobby/lobbyStage';
import { COLORS } from '../widgets/colors';
import { moonGateBack, moonGateLip } from '../widgets/moonGate';
import { TEMPLE } from '../widgets/palette';
import { backdrop, panel } from '../widgets/panel';
import { button, playTap } from '../widgets/button';
import { fit, label } from '../widgets/text';

// The dye shop (docs/economy.md "Robe dyes"), opened from a monk's row in the monk panel: the
// monk in the courtyard light wearing the dye tried on, a swatch for each dye he can have (his own
// colours first, then the shop's and those he won, and this season's trial prize to try on), and
// under him the dye's name and what it takes: Wear, Wearing, its price, or the trial that gives
// it. A look only; the note says so. Portrait stacks the figure over the swatches, landscape
// sets them side by side.

export interface DyeActions {
  /** Tries dye `worn` on (0 his own colours, else a list index + 1). */
  pick(worn: number): void;
  buy(d: number): void;
  wear(worn: number): void;
  back(): void;
}

/** A column's width (the monk panel's). */
const COL = 940;
const STAGE_H = 520;
const FIGURE_H = 420;
const CELL = 160;
const PER_ROW = 5;
const R = 56;
/** The lacquer ring round a swatch, inside R. */
const GATE_RING = 12;

/** A dye's name, by its id in BALANCE.dyes.list (every id has one in the dye.name table). */
export function dyeName(id: string): string {
  return t(`dye.name.${id}` as Key);
}

/** The swatches shown for `monk`: his own colours, the shop's and won dyes, this season's trial prize (to try on). */
function dyeChoices(save: SaveData, now: number, monk: MonkId): number[] {
  const list = shopDyes(save, now, monk).map((d) => d + 1);
  const prize = trialPrize(save, now);
  if (prize >= 0 && !list.includes(prize + 1)) list.push(prize + 1);
  return [0, ...list];
}

/** The dye this season's trial gives (its season never behind the save's, meta/trial.ts), -1 for none. */
function trialPrize(save: SaveData, now: number): number {
  return seasonDye(thisTrial(save, now).season);
}

/** Dye `id` as a disc of cloth of radius `r`: its lit colour with the cel shadow showing at the lower right; null for an unknown id. */
export function dyeDisc(id: string, r: number): Graphics | null {
  const colours = dyeColours(id);
  if (!colours) return null;
  const hex = (rgb: number[]) => (Math.round(rgb[0] * 255) << 16) | (Math.round(rgb[1] * 255) << 8) | Math.round(rgb[2] * 255);
  return new Graphics().circle(0, 0, r).fill(hex(colours[1])).circle(-r / 7, -r / 7, r - r / 5.6).fill(hex(colours[0]))
    .circle(0, 0, r).stroke({ color: COLORS.outline, width: 6 });
}

function swatch(worn: number, monk: MonkId, icons: IconSheet,
  o: { picked: boolean; wearing: boolean; owned: boolean; price: 'jade' | 'copper' | null }, onTap: () => void): Container {
  const c = new Container();
  // each swatch in a small moon gate (art-direction §6): gold-leaf lip once his, bronze while on sale
  const look = { ring: GATE_RING, glow: 0, lip: o.owned ? TEMPLE.goldLeaf : TEMPLE.bronze };
  c.addChild(moonGateBack(R - GATE_RING, look));
  const disc = worn ? dyeDisc(BALANCE.dyes.list[worn - 1].id, R - GATE_RING - 4) : null;
  if (disc) c.addChild(disc);
  else {
    const face = iconSprite(icons, `monk_${monk}`, 2 * (R - GATE_RING) - 4);
    if (face) c.addChild(face);
  }
  c.addChild(moonGateLip(R - GATE_RING, look));
  if (o.price) {
    const coin = iconSprite(icons, o.price, 46);
    if (coin) {
      coin.position.set(R - 12, R - 12);
      c.addChild(coin);
    }
  }
  if (o.wearing) c.addChild(new Graphics().circle(0, R + 18, 9).fill(COLORS.saffron));
  if (o.picked) c.addChild(new Graphics().circle(0, 0, R + 12).stroke({ color: COLORS.saffron, width: 8 }));
  c.label = `dye:${worn ? BALANCE.dyes.list[worn - 1].id : 'own'}`;
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.hitArea = new Circle(0, 0, R + 14);
  c.on('pointertap', () => {
    playTap();
    onTap();
  });
  return c;
}

/** The swatches, PER_ROW to a row, centred on x 0 from y 0; and their height. */
function swatches(save: SaveData, now: number, monk: MonkId, pick: number, icons: IconSheet, a: DyeActions): { c: Container; h: number } {
  const c = new Container();
  const choices = dyeChoices(save, now, monk);
  const wearing = wornOf(save, monk);
  choices.forEach((worn, i) => {
    const d = worn - 1;
    const owned = worn === 0 || ownsDye(save, monk, d);
    const price = owned ? null : dyePrice(d).jade !== undefined ? 'jade' : 'copper';
    const s = swatch(worn, monk, icons, { picked: worn === pick, wearing: worn === wearing, owned, price }, () => a.pick(worn));
    const row = Math.floor(i / PER_ROW);
    const inRow = Math.min(PER_ROW, choices.length - row * PER_ROW);
    s.position.set((i % PER_ROW - (inRow - 1) / 2) * CELL, CELL / 2 + row * CELL);
    c.addChild(s);
  });
  return { c, h: Math.ceil(choices.length / PER_ROW) * CELL };
}

const wornOf = (save: SaveData, monk: MonkId) => save.dyes.worn[MONK_IDS.indexOf(monk)] ?? 0;

/** What the picked dye takes, under its name: Wear, Wearing, its price, or the trial that gives it. */
function action(save: SaveData, now: number, monk: MonkId, pick: number, a: DyeActions): Container {
  if (wornOf(save, monk) === pick) return label(t('dye.worn'), 56, COLORS.saffron);
  const d = pick - 1;
  if (pick === 0 || ownsDye(save, monk, d)) return button(t('dye.wear'), 380, 100, () => a.wear(pick), { size: 52 });
  const block = dyeBlock(save, now, monk, d);
  // not on sale: the stage's note under the name says where the trial's prize comes from; nothing to press
  if (block === 'closed') return new Container();
  const price = dyePrice(d);
  const afford = block === null;
  const text = price.jade !== undefined
    ? t('shop.price', { jade: price.jade })
    : t('shop.copperPrice', { copper: formatAmount(price.copper ?? 0) });
  return button(text, 440, 100, () => a.buy(d), {
    fill: afford ? (price.jade !== undefined ? COLORS.jade : COLORS.copper) : COLORS.panelLocked,
    textFill: afford ? COLORS.outline : COLORS.dim,
    size: 48,
  });
}

/**
 * The stage's line on where dye `d` comes from: this season trial's prize (the trial's season,
 * which never goes back), or a gold dye new this season (the shop's season, the clock's, so the
 * note and what is on sale agree when the clock is behind the save).
 */
export function dyeNote(save: SaveData, now: number, d: number): string | null {
  const e = BALANCE.dyes.list[d];
  if (e.tier === 'season' && e.season === thisTrial(save, now).season) return t('dye.prize');
  return e.tier === 'gold' && e.season === seasonOf(now) ? t('dye.newSeason') : null;
}

/** The monk wearing the pick on a lit stage, its name and a line on where it comes from, and its action; from y 0. */
function stage(save: SaveData, now: number, monk: MonkId, pick: number, rig: TaoAsset | null,
  a: DyeActions): { c: Container; h: number; figure: LobbyFigure | null } {
  const c = new Container();
  c.addChild(panel(COL - 120, STAGE_H, 0x231d16, 28)).y = STAGE_H / 2;
  let figure: LobbyFigure | null = null;
  if (rig) {
    figure = new LobbyFigure(rig, monk === 'novice' ? FIGURE_H * 0.87 : FIGURE_H);
    figure.view.y = STAGE_H - 50;
    c.addChild(figure.view);
  }
  const entry = pick ? BALANCE.dyes.list[pick - 1] : null;
  const name = fit(label(entry ? dyeName(entry.id) : t('dye.own'), 60, COLORS.text), COL - 120);
  name.y = STAGE_H + 50;
  c.addChild(name);
  const note = pick ? dyeNote(save, now, pick - 1) : null;
  let y = STAGE_H + 100;
  if (note) {
    const l = fit(label(note, 48, COLORS.saffron), COL - 120);
    l.y = y + 24;
    c.addChild(l);
    y += 60;
  }
  const act = action(save, now, monk, pick, a);
  act.y = y + 60;
  c.addChild(act);
  return { c, h: y + 120, figure };
}

/** The dye shop for `monk`, trying on `pick`; `rig` is the pick's preview (null while it is made). Its figure moves with the lobby. */
export function dyePanel(w: number, h: number, save: SaveData, now: number, monk: MonkId, pick: number, rig: TaoAsset | null,
  icons: IconSheet, a: DyeActions): { view: Container; figure: LobbyFigure | null } {
  const view = new Container();
  view.addChild(backdrop(w, h));
  const wide = isWideFrame({ w, h });
  const top = stage(save, now, monk, pick, rig, a);
  const grid = swatches(save, now, monk, pick, icons, a);
  const bodyH = wide ? Math.max(top.h, grid.h) : top.h + 30 + grid.h;
  const boxW = wide ? 2 * COL : COL;
  const boxH = 200 + bodyH + 100 + 170;
  const box = new Container();
  box.position.set(w / 2, h / 2);
  box.scale.set(Math.min(1, (h - 80) / boxH));
  box.addChild(panel(boxW, boxH));
  const title = fit(label(t('dye.title'), 64), boxW - 100);
  title.y = -boxH / 2 + 70;
  const who = fit(label(t(`monk.${monk}.name`), 48, COLORS.saffron), boxW - 100);
  who.y = -boxH / 2 + 135;
  box.addChild(title, who);
  const y0 = -boxH / 2 + 200;
  top.c.position.set(wide ? -COL / 2 : 0, y0);
  grid.c.position.set(wide ? COL / 2 : 0, wide ? y0 + (bodyH - grid.h) / 2 : y0 + top.h + 30);
  box.addChild(top.c, grid.c);
  const note = fit(label(t('dye.note'), 48, COLORS.dim), boxW - 100);
  note.y = y0 + bodyH + 50;
  box.addChild(note);
  const back = button(t('common.back'), 400, 110, () => a.back(), { fill: COLORS.panelLocked });
  back.y = boxH / 2 - 85;
  box.addChild(back);
  view.addChild(box);
  return { view, figure: top.figure };
}
