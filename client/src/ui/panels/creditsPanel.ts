import { Container } from 'pixi.js';
import { t } from '../../i18n';
import { creditLines, creditPages, type CreditLine } from '../../meta/credits';
import { THEME } from '../../theme';
import { COLORS } from '../widgets/colors';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { redrawing, settingsPage } from './optionRows';

// The credits page (docs/design.md "Credits"), from the settings' entry grid: who made the game,
// its sounds, music, fonts and libraries, each with its licence, in pages turned with ‹ and ›
// (no scrolling, so a pad or a key reaches every line). Names and titles stay as their makers
// wrote them; the headings are translated.

const ROW_W = 760;
const GAP = 100;
/** Lines a column holds: one column a page in portrait, two side by side in the shorter landscape frame. */
const PER_COLUMN = 8;
const PER_COLUMN_WIDE = 5;
const HEAD_STEP = 80;
const CREDIT_STEP = 130;
const LINE_GAP = 4;

function lineView(line: CreditLine, width: number): { view: Container; step: number } {
  if (line.credit === null) {
    return { view: fit(label(t(`credits.${line.kind}`), 48, COLORS.gold), width), step: HEAD_STEP };
  }
  const c = line.credit;
  const view = new Container();
  const who = fit(label(c.who, 48), width);
  const what = fit(label(c.licence ? `${c.what} · ${c.licence}` : c.what, 48, COLORS.dim), width);
  // the name over its line, which fit() may have wrapped onto two: the band grows to hold both
  const tall = who.height + LINE_GAP + what.height;
  who.y = -tall / 2 + who.height / 2;
  what.y = tall / 2 - what.height / 2;
  view.addChild(who, what);
  return { view, step: Math.max(CREDIT_STEP, tall + 26) };
}

/** A page's height, its credits' bands as they come out. */
function linesHeight(lines: readonly CreditLine[], width: number): number {
  return lines.reduce((sum, l) => {
    const { view, step } = lineView(l, width);
    view.destroy({ children: true });
    return sum + step;
  }, 0);
}

/** The page's lines as one column, its rows stacked from the top. */
function column(lines: readonly CreditLine[], width: number): { view: Container; height: number } {
  const view = new Container();
  let y = 0;
  for (const line of lines) {
    const { view: v, step } = lineView(line, width);
    v.y = y + step / 2;
    view.addChild(v);
    y += step;
  }
  return { view, height: y };
}

export function creditsPanel(w: number, h: number, back: () => void): Container {
  const wide = w > h;
  const width = wide ? 2 * ROW_W + GAP + 100 : ROW_W + 100;
  // a landscape page is two columns, each its own run of lines
  const columns = creditPages(creditLines(THEME), wide ? PER_COLUMN_WIDE : PER_COLUMN);
  const perPage = wide ? 2 : 1;
  const total = Math.ceil(columns.length / perPage);
  let page = 0;
  return redrawing((again) =>
    settingsPage(w, h, width, t('credits.title'), (rows) => {
      const shown = columns.slice(page * perPage, page * perPage + perPage);
      const body = new Container();
      let height = 0;
      shown.forEach((lines, i) => {
        const col = column(lines, ROW_W);
        col.view.x = wide ? (i - 0.5) * (ROW_W + GAP) : 0;
        body.addChild(col.view);
        height = Math.max(height, col.height);
      });
      // every page as tall as the tallest, so the arrows stay put as the pages turn
      const full = Math.max(...columns.map((lines) => linesHeight(lines, ROW_W)));
      rows.add(body, 0);
      rows.gap(Math.max(height, full) + 20);
      const nav = new Container();
      const turn = (d: number) => () => {
        page = (page + d + total) % total;
        again();
      };
      const prev = button('‹', 140, 110, turn(-1), { fill: COLORS.panelLocked });
      const next = button('›', 140, 110, turn(1), { fill: COLORS.panelLocked });
      prev.label = 'prev';
      next.label = 'next';
      prev.x = -220;
      next.x = 220;
      nav.addChild(prev, label(t('credits.page', { n: page + 1, total }), 48, COLORS.dim), next);
      rows.add(nav, 120);
    }, back)
  );
}
