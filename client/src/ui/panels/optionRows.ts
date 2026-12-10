import { Container } from 'pixi.js';
import { t } from '../../i18n';
import { THEME } from '../../theme';
import { COLORS } from '../widgets/colors';
import { TEMPLE } from '../widgets/palette';
import { backdrop, panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';

// What the settings pages share (settingsPanel.ts and the controls, accessibility and credits
// pages): a row of choice buttons, a dim heading, and the page frame, a panel as tall as its rows
// over a backdrop, centred and shrunk on a frame too short for it, with Back at the bottom.

/** A row of choice buttons `width` wide in all (equal, or shared out by `weights`), the current one saffron. */
export function choices<T>(items: readonly T[], name: (item: T) => string, current: T, pick: (item: T) => void, width: number, h = 110,
  weights?: readonly number[]): Container {
  const row = new Container();
  const gap = 24;
  const room = width - gap * (items.length - 1);
  const total = weights ? weights.reduce((a, b) => a + b, 0) : items.length;
  let x = -width / 2;
  items.forEach((item, i) => {
    const on = item === current;
    const w = (room * (weights ? weights[i] : 1)) / total;
    const b = button(name(item), w, h, () => pick(item), {
      fill: on ? COLORS.saffron : COLORS.panelLocked,
      textFill: on ? COLORS.outline : COLORS.text,
      size: 48,
    });
    b.x = x + w / 2;
    x += w + gap;
    row.addChild(b);
  });
  return row;
}

/** A heading's ink on a control panel's lacquer: gold leaf (docs/art-direction.md "Materials"), the corgi's dim cream. */
export const HEAD_INK = THEME === 'corgi' ? COLORS.dim : TEMPLE.goldLeaf;

/** A heading in gold leaf, shrunk to `width`. */
export function heading(text: string, width: number): Container {
  return fit(label(text, 48, HEAD_INK), width);
}

export interface PageRows {
  /** Puts `c` below the rows so far, in a band `step` tall (its middle on the band's). */
  add(c: Container, step: number): void;
  /** Leaves `step` of room. */
  gap(step: number): void;
}

/**
 * A settings page `width` wide over a `w` by `h` frame: its title, the rows `build` adds, then Back
 * (named 'back' for the focus ring's Escape, focusNav.ts).
 */
export function settingsPage(w: number, h: number, width: number, title: string, build: (rows: PageRows) => void,
  back: () => void): Container {
  const view = new Container();
  view.addChild(backdrop(w, h));
  const box = new Container();
  box.position.set(w / 2, h / 2);
  let y = 30;
  const rows: PageRows = {
    add: (c, step) => {
      c.y = y + step / 2;
      box.addChild(c);
      y += step;
    },
    gap: (step) => (y += step),
  };
  rows.add(label(title, 64), 110);
  build(rows);
  y += 30;
  const b = button(t('common.back'), 400, 110, back, { fill: COLORS.panelLocked });
  b.label = 'back';
  rows.add(b, 110);
  const boxH = y + 50;
  box.children.forEach((c) => (c.y -= boxH / 2));
  box.addChildAt(panel(width, boxH), 0);
  box.scale.set(Math.min(1, (h - 40) / boxH));
  view.addChild(box);
  return view;
}

/** A view that draws itself again in place: a page whose taps change only itself (a tab, a waiting bind, a page of credits). */
export function redrawing(draw: (again: () => void) => Container): Container {
  const holder = new Container();
  const again = () => {
    const old = holder.removeChildren();
    holder.addChild(draw(again));
    for (const c of old) c.destroy({ children: true });
  };
  again();
  return holder;
}
