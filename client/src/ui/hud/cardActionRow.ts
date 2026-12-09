import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import type { UiFrame } from '../layout/uiLayout';
import { COLORS } from '../widgets/colors';
import { button } from '../widgets/button';
import { spinner } from '../widgets/spinner';
import { fit, label } from '../widgets/text';
import { actButtons, type ActButton, type AdState, type HandActs } from './cardActs';

// The row of a level-up hand's actions under its cards (cardActs.ts says which): raised buttons in
// the lobby's dark secondary fill, so the cards stay what the eye goes to, each with its count in
// a disc on its corner. Armed, the ban shows what to tap and the way back.

/** The room the cards leave free under them for the row (cardPanel `room`). */
export const ACT_ROOM = 120;
const BTN_H = 120;
const BTN_W = 400;
const GAP = 24;
/** Under the cards' lower edge to the row's middle. */
const BELOW = 30 + BTN_H / 2;

export interface ActTaps {
  reroll(ad: boolean): void;
  ban: () => void;
  cancel: () => void;
  skip: () => void;
}

/** The row under cards ending at `bottom`, or null when the hand allows nothing; the spinner turns while an ad plays. */
export function cardActionRow(f: UiFrame, bottom: number, acts: HandActs, ad: AdState, banning: boolean, taps: ActTaps): { view: Container;
  spinner: Graphics | null } | null {
  const buttons = actButtons(acts, ad, banning);
  if (buttons.length === 0) return null;
  const view = new Container();
  const room = Math.min(f.w - 80, 1400);
  // the hint takes the room the other buttons would
  const widths = banning
    ? buttons.map((b) => (b.key === 'hint' ? room - GAP - BTN_W : BTN_W))
    : rowWidths(buttons.map((b) => need(b, acts)), room - (buttons.length - 1) * GAP);
  const total = widths.reduce((a, b) => a + b, 0) + (buttons.length - 1) * GAP;
  view.position.set(f.w / 2, Math.min(bottom + BELOW, f.h - 20 - BTN_H / 2));
  let x = -total / 2;
  let wait: Graphics | null = null;
  for (const [i, b] of buttons.entries()) {
    const bw = widths[i];
    const playing = b.key === 'adReroll' && ad === 'playing';
    const turn = playing ? spinner(26, COLORS.text) : null;
    wait ??= turn;
    const item = b.key === 'hint' ? hint(bw) : actButton(b, bw, acts, turn, taps);
    item.x = x + bw / 2;
    view.addChild(item);
    x += bw + GAP;
  }
  return { view, spinner: wait };
}

/**
 * Each button as wide as the others where the row has room for that, else as wide as its label needs (a long
 * Skip on a phone) with the room left shared out.
 */
export function rowWidths(needs: readonly number[], room: number): number[] {
  const even = Math.min(BTN_W, Math.floor(room / needs.length));
  if (needs.every((n) => n <= even)) return needs.map(() => even);
  const sum = needs.reduce((a, b) => a + b, 0);
  const spare = (room - sum) / needs.length;
  return needs.map((n) => Math.floor(spare >= 0 ? Math.min(Math.max(BTN_W, n), n + spare) : (n * room) / sum));
}

/** The width button `b`'s label needs at full size: the button's padding, and the ad's badge. */
function need(b: ActButton, acts: HandActs): number {
  const probe = label(actText(b, acts), 48);
  const w = Math.ceil(probe.width) + 48 + 20 + (b.key === 'adReroll' ? Math.ceil(BTN_H * 0.42 * 1.4) + 20 : 0);
  probe.destroy();
  return w;
}

function actText(b: ActButton, acts: HandActs): string {
  return b.key === 'skip' ?
    t('card.act.skip', { n: acts.heal })
    : b.key === 'ban'
    ? t('card.act.ban')
    : b.key === 'cancel'
    ? t('card.act.cancel')
    : t('card.act.reroll');
}

function hint(w: number): Container {
  const text = label(t('card.act.banHint'), 48, COLORS.saffron, { wordWrap: true, wordWrapWidth: w, breakWords: true, lineHeight: 56 });
  fit(text, w, BTN_H + 20);
  return text;
}

/** Button `b`; `wait`, a spinner, while its ad plays. */
function actButton(b: ActButton, w: number, acts: HandActs, wait: Graphics | null, taps: ActTaps): Container {
  const playing = wait !== null;
  const text = actText(b, acts);
  const tap = b.key === 'reroll' ? () => taps.reroll(false) : b.key === 'adReroll' ?
    () => taps.reroll(true)
    : b.key === 'ban'
    ? taps.ban
    : b.key === 'cancel'
    ? taps.cancel
    : taps.skip;
  const c = button(text, w, BTN_H, tap, { fill: COLORS.panelLocked, size: 48, video: b.key === 'adReroll' && !playing, icon: wait });
  if (playing) c.eventMode = 'none';
  if (b.count > 0) c.addChild(countDisc(b.count, w));
  return c;
}

/** The count in a disc over the button's upper right corner. */
function countDisc(n: number, w: number): Container {
  const disc = new Container();
  disc.addChild(new Graphics().circle(0, 0, 36).fill(COLORS.saffron).stroke({ color: COLORS.outline, width: 6 }));
  disc.addChild(label(String(n), 48, COLORS.outline));
  disc.position.set(w / 2 - 14, -BTN_H / 2 + 6);
  return disc;
}
