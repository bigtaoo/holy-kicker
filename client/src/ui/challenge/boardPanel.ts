import { Container, type Text } from 'pixi.js';
import { topPercent, type BoardRow, type ChallengeBoardReply, type TopRun } from '@hk/protocol';
import { t } from '../../i18n';
import type { IconSheet } from '../hud/buildBar';
import { clockTenths } from '../hud/clearTime';
import { isWideFrame } from '../hud/hudLayout';
import { rowName } from './boardNames';
import type { BoardNote, BoardView, NotedBoard } from './boardUi';
import { chosenTimeline, markMedal, topRows, watchButton, type WeeklyBoardState } from './weeklyBoard';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';

// A leaderboard's panel (boardUi.ts holds its state): the rows, the player's own under them, and on
// a weekly board the top runs' Watch buttons and the chosen one's pick timeline.

/** What the panel shows and calls. */
export interface BoardPanelOptions {
  view: BoardView;
  reply: NotedBoard | 'loading' | 'failed';
  /** Its top runs can be watched (a weekly board's). */
  watching: boolean;
  weekly: WeeklyBoardState;
  icons: IconSheet;
  /** Chooses top run `i`'s timeline. */
  choose(i: number): void;
  watchTop(row: BoardRow, top: TopRun, from?: number): Promise<boolean>;
  close(): void;
}

const NOTES = { pending: 'board.pending', refused: 'board.refused', queued: 'board.queued', off: 'board.off' } as const;

const BOX_W = 960;
const BOX_H = 1640;
const ROWS = 20;
/** A weekly board lists fewer, taller rows, for the Watch buttons on its top rows and the chosen
 *  top run's pick timeline under them. */
const WEEKLY_ROWS = 10;
const ROW_H = 58;
const WEEKLY_ROW_H = 74;
/**
 * A landscape frame is too short for the column: two columns of ten rows (a weekly board's ten in
 * the left one, the chosen run's timeline in the right), in a box this tall.
 */
const WIDE_H = 1120;
const WIDE_WEEKLY_H = 1280;

/**
 * What a row reached: a won run's bare time to a tenth (the jade colour says it was a clear, and
 * clears rank by time, so the tenth splits runs within a second), else the wave it fell on.
 */
export function resultOf(r: Pick<BoardRow, 'won' | 'wave' | 'tenths'>): string {
  return r.won ? clockTenths(r.tenths) : t('board.wave', { wave: r.wave });
}

/** The panel over a `w` x `h` frame. */
export function boardPanel(o: BoardPanelOptions, w: number, h: number): Container {
  const root = new Container();
  root.addChild(backdrop(w, h));
  const box = new Container();
  box.position.set(w / 2, h / 2);
  const wide = isWideFrame({ w, h });
  const r = o.reply;
  const boxH = !wide ? BOX_H : typeof r === 'object' && 'top' in r && r.top && o.watching ? WIDE_WEEKLY_H : WIDE_H;
  // still on screen in a frame shorter than the box
  box.scale.set(Math.min(1, (h - 30) / boxH));
  const top = -boxH / 2;
  box.addChild(panel(wide ? 2 * BOX_W : BOX_W, boxH));
  const title = fit(label(o.view.title, 60, o.view.color), BOX_W - 80);
  title.y = top + 80;
  const mode = fit(label(o.view.sub, 48, COLORS.dim), BOX_W - 80);
  mode.y = top + 150;
  box.addChild(title, mode, body(o, top + 230, wide));
  const back = button(t('common.back'), 400, 110, () => o.close(), { fill: COLORS.panelLocked });
  back.y = top + boxH - 90;
  box.addChild(back);
  root.addChild(box);
  return root;
}

/** The rows from `y0` down; on a `wide` box in two columns, the player's row and the footer under them in the middle. */
function body(o: BoardPanelOptions, y0: number, wide: boolean): Container {
  const c = new Container();
  const r = o.reply;
  if (r === 'loading' || r === 'failed' || r.rows.length === 0) {
    const text = label(r === 'loading' ? t('board.loading') : r === 'failed' ? t('board.failed') : t('board.empty'), 48, COLORS.dim);
    text.y = y0 + 400;
    c.addChild(text);
    if (typeof r === 'object' && r.note) {
      const note = noteLabel(r.note);
      note.y = y0 + 520;
      c.addChild(note);
    }
    return c;
  }
  const mineTag = r.mine?.tag ?? null;
  const weekly = 'top' in r && r.top && o.watching ? (r as ChallengeBoardReply) : null;
  const n = weekly ? WEEKLY_ROWS : ROWS;
  const rh = weekly ? WEEKLY_ROW_H : ROW_H;
  const tops = weekly ? topRows(weekly, n) : [];
  // on a weekly board every row leaves the Watch buttons' room, so the results stay in one column
  const look = { narrow: !!weekly, h: rh };
  // a column's rows; a weekly board's all go in the left one, its timeline in the right
  const perCol = wide && !weekly ? n / 2 : n;
  const colX = (col: number) => (wide ? (col === 0 ? -BOX_W / 2 : BOX_W / 2) : 0);
  r.rows.slice(0, n).forEach((row, i) => {
    const top = tops.findIndex((x) => x.row === row);
    const v = rowView(row, row.tag === mineTag, y0 + (i % perCol) * rh, look);
    v.x = colX(Math.floor(i / perCol));
    if (top >= 0) topRow(o, v, top, tops[top].row, tops[top].top, rh);
    c.addChild(v);
  });
  // the player's own row under the list when it is not on it
  const shown = r.rows.slice(0, n).some((row) => row.tag === mineTag);
  const footY = y0 + perCol * rh + 40;
  if (weekly) {
    const tl = chosenTimeline(weekly, o.weekly, n, o.icons, BOX_W - 100, 360, rowName, (row, top, from) => o.watchTop(row, top, from));
    if (tl) {
      tl.position.set(colX(1), wide ? y0 : footY + 140);
      c.addChild(tl);
    }
  }
  // the player's row on a band of its own, wide: no Watch button there, and "(you)" needs the room
  if (r.mine && !shown) {
    const own = rowView(r.mine, true, footY, { narrow: false, h: rh });
    own.x = weekly ? colX(0) : 0;
    c.addChild(own);
  }
  // under it, the board's size; on a challenge board the player's share ("top N %"), or that
  // their run still waits for its re-simulation (ChallengeBoardReply.pending)
  const challenge = 'pending' in r;
  const pending = challenge && r.pending === true;
  const footAt = footY + (r.mine && !shown ? rh + 10 : 0);
  if (r.note) {
    // why the latest run is not here takes the place of the board's size
    const note = noteLabel(r.note, rh);
    note.y = footAt;
    c.addChild(note);
    return c;
  }
  if (r.mine && !shown && !challenge) return c;
  const text = pending
    ? t('challenge.checking')
    : challenge && r.mine
    ? t('challenge.top', { n: topPercent(r.mine.rank, r.total) })
    : t('board.total', { n: r.total });
  const foot = label(text, 48, challenge && r.mine ? COLORS.saffron : COLORS.dim);
  foot.y = footAt;
  c.addChild(foot);
  return c;
}

/** A weekly top row: a tap chooses its timeline (the chosen one sits on a band), and its Watch button. */
function topRow(o: BoardPanelOptions, v: Container, i: number, row: BoardRow, top: TopRun, rh: number): void {
  if (i === o.weekly.chosen) v.addChildAt(panel(BOX_W - 60, rh - 6, COLORS.panelLocked, 14), 0);
  v.eventMode = 'static';
  v.cursor = 'pointer';
  v.on('pointertap', () => o.choose(i));
  const b = watchButton(top, o.weekly, 0, () => void o.watchTop(row, top));
  if (b) v.addChild(b);
}

/** A board row `h` high; `narrow` leaves room on the right for a Watch button. The medal has a
 *  slot of its own, so the names start in one column with or without one. */
function rowView(r: BoardRow, mine: boolean, y: number, o: { narrow: boolean; h: number } = { narrow: false, h: ROW_H }): Container {
  const c = new Container();
  c.y = y;
  if (mine) c.addChild(panel(BOX_W - 60, o.h - 6, COLORS.panelLocked, 14));
  const fill = mine ? COLORS.saffron : r.rank <= 3 ? COLORS.text : COLORS.dim;
  const rank = label(String(r.rank), 48, fill);
  rank.anchor.set(1, 0.5);
  rank.x = -330;
  const medal = markMedal(r.mark, 20);
  if (medal) {
    medal.x = -290;
    c.addChild(medal);
  }
  const resultX = o.narrow ? 240 : 430;
  const result = label(resultOf(r), 48, r.won ? COLORS.jade : fill);
  result.anchor.set(1, 0.5);
  result.x = resultX;
  const who = nameLabel(rowName(r), (n) => (mine ? t('board.you', { name: n }) : n), fill, resultX - result.width - 30 - NAME_X);
  who.anchor.set(0, 0.5);
  who.x = NAME_X;
  c.addChild(rank, who, result);
  return c;
}

/** The note on a board across it, on two lines at most (`maxH` keeps it to one in the footer, above Back). */
function noteLabel(note: BoardNote, maxH = Infinity): Text {
  return fit(label(t(NOTES[note]), 48, COLORS.saffron), BOX_W - 80, maxH);
}

/** Where a row's name starts, past the rank and the medal's slot. */
const NAME_X = -256;

/** A row's name in `maxW` (`dress` adds "(you)" around it): shrunk to three quarters of its size
 *  at most, the name cut short with an ellipsis past that. */
function nameLabel(name: string, dress: (name: string) => string, fill: number, maxW: number): Text {
  const l = label(dress(name), 48, fill, { align: 'left' });
  let chars = [...name];
  while (chars.length > 3 && l.width > maxW / 0.75) {
    chars = chars.slice(0, -1);
    l.text = dress(`${chars.join('').trimEnd()}…`);
  }
  return fit(l, maxW);
}
