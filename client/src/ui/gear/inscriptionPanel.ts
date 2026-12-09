import { Container, Graphics } from 'pixi.js';
import { INSCRIPTION_IDS, type InscriptionId } from '@hk/engine';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { worn, type GearSlot, type ItemId, type Tier } from '../../meta/gear';
import { inscriptionOpen, SOCKET_SLOTS, socketOpen, type SocketSlot } from '../../meta/inscriptions';
import type { SaveData } from '../../meta/save';
import { iconSprite, lockedLook, type IconSheet } from '../hud/buildBar';
import { gearIcon } from './gearIcons';
import { itemName, tierName } from './gearText';
import { inscriptionGoalText, inscriptionLine, inscriptionName } from './inscriptionText';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button, playTap } from '../widgets/button';
import { fit, label } from '../widgets/text';

// The inscription picker (docs/mastery.md Part 3): opened from a gear slot's seal, it lists
// "Leave empty" and the ten inscriptions, each with its seal, name and what it changes; one not
// open yet shows its goal instead, greyed; one set in another slot carries that slot's picture.
// Tapping an open one sets it in this slot (taking it out of the other). One column in portrait,
// two side by side in a landscape frame. A closed socket lists them all without taps.

/** What the picker needs from the lobby. */
export interface InscriptionActions {
  /** Sets socket `i` to `id` (null empties it); the lobby commits the save. */
  inscribe(i: number, id: InscriptionId | null): void;
  /** Leaves the picker. */
  done(): void;
}

const COL_W = 900;
const COL_GAP = 40;
const ROW_H = 124;
const EMPTY_H = 100;
const ROW_GAP = 10;
const SEAL = 96;
const TEXT_X = 140;
const HEAD_H = 210;
const FOOT_H = 180;

/** The picker for socket SOCKET_SLOTS[i] over a w x h frame. */
export function inscriptionPicker(save: SaveData, i: number, icons: IconSheet, w: number, h: number,
  actions: InscriptionActions): Container {
  const root = new Container();
  root.addChild(backdrop(w, h));
  const slot = SOCKET_SLOTS[i];
  const open = socketOpen(save, i);
  const cols = w > h ? 2 : 1;
  const boxW = cols * COL_W + (cols - 1) * COL_GAP + 80;
  const body = new Container();
  const title = fit(label(t('inscribe.title'), 64), boxW - 80);
  title.anchor.set(0.5, 0);
  title.y = 50;
  const { item } = worn(save).find((s) => s.slot === slot)!;
  const sub = fit(
    label(open ? itemName(item) : t('inscription.shut', { tier: tierName(BALANCE.inscriptions.socketTier as Tier) }), 48, COLORS.dim),
    boxW - 80,
  );
  sub.anchor.set(0.5, 0);
  sub.y = 130;
  body.addChild(title, sub);

  const pick = (id: InscriptionId | null) => {
    actions.inscribe(i, id);
    actions.done();
  };
  const held = save.inscriptions[i] ?? null;
  const empty = row(icons, null, held === null, open, COL_W * cols + COL_GAP * (cols - 1), EMPTY_H, open ? () => pick(null) : null);
  empty.position.set(0, HEAD_H + EMPTY_H / 2);
  body.addChild(empty);
  const top = HEAD_H + EMPTY_H + ROW_GAP;
  const perCol = Math.ceil(INSCRIPTION_IDS.length / cols);
  INSCRIPTION_IDS.forEach((id, k) => {
    const c = Math.floor(k / perCol);
    const r = k % perCol;
    const unlocked = inscriptionOpen(save, id);
    const where = save.inscriptions.findIndex((v, j) => v === id && j !== i);
    const other: GearSlot | null = where >= 0 ? SOCKET_SLOTS[where] : null;
    const v = row(icons, id, held === id, unlocked, COL_W, ROW_H, open && unlocked && held !== id ? () => pick(id) : null,
      other && worn(save).find((s) => s.slot === other)!.item);
    v.position.set((c - (cols - 1) / 2) * (COL_W + COL_GAP), top + r * (ROW_H + ROW_GAP) + ROW_H / 2);
    body.addChild(v);
  });
  const y = top + perCol * (ROW_H + ROW_GAP);
  const back = button(t('common.back'), 400, 110, () => actions.done(), { fill: COLORS.panelLocked });
  back.y = y + 20 + 55;
  body.addChild(back);
  const boxH = y + FOOT_H;
  const box = new Container();
  // a short screen scales the panel down rather than pushing Back under the edge
  box.scale.set(Math.min(1, (h - 40) / boxH, (w - 40) / boxW));
  box.position.set(w / 2, h / 2);
  body.y = -boxH / 2;
  box.addChild(panel(boxW, boxH), body);
  root.addChild(box);
  return root;
}

/** One choice, centred on x = 0: its seal, name and line (or goal); gold when it is this slot's. */
function row(
  icons: IconSheet,
  id: InscriptionId | null,
  here: boolean,
  unlocked: boolean,
  w: number,
  rh: number,
  onTap: (() => void) | null,
  otherItem?: ItemId | null,
): Container {
  const v = new Container();
  v.addChild(new Graphics().roundRect(-w / 2, -rh / 2, w, rh, 20).fill(unlocked ? COLORS.panel : COLORS.panelLocked)
    .stroke({ color: here ? COLORS.gold : COLORS.outline, width: here ? 7 : 4 }));
  const left = -w / 2;
  if (id === null) {
    const name = fit(label(t('inscription.none'), 52, here ? COLORS.gold : COLORS.text), w - 80);
    name.anchor.set(0.5);
    v.addChild(name);
  } else {
    const seal = iconSprite(icons, `ins_${id}`, SEAL);
    if (seal) {
      seal.position.set(left + 20 + SEAL / 2, 0);
      if (!unlocked) lockedLook(seal, true);
      v.addChild(seal);
    }
    const textW = w - TEXT_X - (otherItem ? 110 : 30);
    const name = fit(label(inscriptionName(id), 52, here ? COLORS.gold : unlocked ? COLORS.text : COLORS.dim), textW);
    name.anchor.set(0, 1);
    name.position.set(left + TEXT_X, 4);
    const line = fit(label(unlocked ? inscriptionLine(id) : inscriptionGoalText(id), 48, unlocked ? COLORS.dim : COLORS.saffron), textW);
    line.anchor.set(0, 0);
    line.position.set(left + TEXT_X, 8);
    v.addChild(name, line);
    if (otherItem) {
      // set in another slot: that slot's picture, so it reads which one gives it up
      const pic = gearIcon(icons, otherItem, 80);
      if (pic) {
        pic.position.set(w / 2 - 60, 0);
        v.addChild(pic);
      }
    }
  }
  if (onTap) {
    v.eventMode = 'static';
    v.cursor = 'pointer';
    v.on('pointertap', () => {
      playTap();
      onTap();
    });
  }
  return v;
}

/** Socket index of gear slot `slot`, or -1 for the relic. */
export function socketIndex(slot: GearSlot): number {
  return SOCKET_SLOTS.indexOf(slot as SocketSlot);
}
