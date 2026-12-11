import { Container } from 'pixi.js';
import { formatAmount, t, type Key } from '../../i18n';
import { achievementOrder, achievementProgress, achievementState, achievementsClaimed, achievementsReady, readyJade,
  type AchievementGoal } from '../../meta/achievements';
import { BALANCE } from '../../meta/balance';
import { claimable } from '../../meta/daily';
import { goalsClaimable } from '../../meta/goals';
import { lampWaiting, lampsOpen } from '../../meta/lamps';
import { meritClaimable } from '../../meta/merit';
import type { Tier } from '../../meta/gear';
import type { SaveData } from '../../meta/save';
import { trialClaimable } from '../../meta/trial';
import { tierName } from '../gear/gearText';
import { COLORS } from '../widgets/colors';
import { button } from '../widgets/button';
import { dot } from '../widgets/badges';
import { fit, label } from '../widgets/text';
import { meter } from '../widgets/meter';
import { SLIP_INK, paperSlip } from '../widgets/paperSlip';

// The achievements page of the tasks panel (meta/achievements.ts), and the Daily / Weekly / Merit / Trial /
// Achievements (and, from the chapter 10 clear, Lamps) switch the pages share at the top. Builders only, like
// economyPanels.ts.

export type TasksView = 'daily' | 'week' | 'merit' | 'trial' | 'achieve' | 'lamps';

export interface AchievePanelActions {
  claim: (i: number) => void;
  claimAll: () => void;
  page(n: number): void;
}

/** Every page is this tall, so switching does not move the box. */
const TASKS_BOX_H = 1720;
/** Where the first row sits below the box top (plus the box's `head`), and the row pitch. */
const ROWS_TOP = 350;
const ROW_H = 160;
const PER_PAGE = 6;
/** A row's width: the box's on a portrait frame, one of two columns on a landscape one. */
const COLUMN_W = 960;

/** The tasks box: a column of six rows, or on a landscape frame (too short for it) two columns of three. */
export interface TasksBox {
  w: number;
  h: number;
  /** Rows down a column. */
  rows: number;
  /** How much further down everything under the switch sits: a portrait switch takes two lines (of three). */
  head: number;
}

export function tasksBox(wide: boolean): TasksBox {
  return wide ? { w: 2 * COLUMN_W, h: 1180, rows: PER_PAGE / 2, head: 0 } : { w: COLUMN_W, h: TASKS_BOX_H, rows: PER_PAGE, head: 80 };
}

/** Row `k`'s middle, the box top at `top`: down the first column, then the second. */
export function rowSpot(b: TasksBox, k: number, top: number): { x: number; y: number } {
  const cols = b.w / COLUMN_W;
  const col = Math.floor(k / b.rows);
  return { x: cols > 1 ? (col - (cols - 1) / 2) * COLUMN_W : 0, y: top + b.head + ROWS_TOP + (k % b.rows) * ROW_H };
}

/**
 * A row's paper slip, a little inside its column and under its pitch; it sits a little low, as the
 * gauge reaches lower than the name does.
 */
const SLIP = { w: 920, h: 148, y: 5 } as const;

/**
 * The slip under a row in `state` (a task's or an achievement's): plain while open, lit while its
 * reward waits, aged once claimed (docs/art-direction.md "Materials"). The corgi's rows sit on the panel.
 */
export function rowSlip(state: 'open' | 'ready' | 'claimed'): Container {
  const s = paperSlip(SLIP.w, SLIP.h, state === 'ready' ? 'lit' : state === 'claimed' ? 'unlit' : 'plain');
  s.y = SLIP.y;
  return s;
}

/** Just under the rows when `count` of them are shown. */
export function rowsEnd(b: TasksBox, count: number, top: number): number {
  return top + b.head + ROWS_TOP + Math.min(b.rows, count) * ROW_H;
}

/**
 * The Daily / Weekly / Merit / Trial / Achievements (/ Lamps) switch across the box, centred on x = 0, each
 * with a dot when something waits (a title lamp the copper can light: meta/lamps.ts lampWaiting): one line on a wide box, two lines of
 * three on a portrait one.
 */
export function tasksSwitch(save: SaveData, now: number, view: TasksView, box: TasksBox, pick: (v: TasksView) => void): Container {
  const c = new Container();
  const tabs: [TasksView, Key, boolean][] = [
    ['daily', 'tasks.tabDay', claimable(save, now) > 0],
    ['week', 'tasks.tabWeek', goalsClaimable(save, now) > 0],
    ['merit', 'merit.title', meritClaimable(save, now) > 0],
    ['trial', 'trial.tab', trialClaimable(save, now) > 0],
    ['achieve', 'achieve.title', achievementsReady(save).length > 0],
  ];
  if (lampsOpen(save)) tabs.push(['lamps', 'lamps.tab', lampWaiting(save)]);
  const perLine = box.head > 0 ? 3 : tabs.length;
  const tabH = box.head > 0 ? 100 : 120;
  for (let first = 0; first < tabs.length; first += perLine) {
    const line = tabs.slice(first, first + perLine);
    const widths = tabWidths(line.map(([, key]) => t(key)), box.w - 40);
    let x = -widths.reduce((s, w) => s + w, 0) / 2;
    line.forEach(([v, key, waiting], i) => {
      const on = v === view;
      const tabW = widths[i] - 20;
      const b = button(t(key), tabW, tabH, () => !on && pick(v), {
        fill: on ? COLORS.saffron : COLORS.panelLocked,
        textFill: on ? COLORS.text : COLORS.dim,
        size: 48,
      });
      b.position.set(x + widths[i] / 2, box.head > 0 ? (first / perLine) * 110 - 10 : 0);
      x += widths[i];
      if (waiting && !on) b.addChild(dot(tabW / 2 - 20, 15 - tabH / 2));
      c.addChild(b);
    });
  }
  return c;
}

/**
 * The widths of one line of tabs within `room`: equal (at most 440 each) while every label fits
 * its share, else shared out by what each label needs, so the long Achievements keeps its size
 * when the Lamps page makes the line one tab longer.
 */
function tabWidths(names: string[], room: number): number[] {
  const equal = Math.min(440, room / names.length);
  // a button's label keeps about 70 units of its width clear (widgets/button.ts)
  const need = names.map((n) => label(n, 48).width + 90);
  if (need.every((w) => w <= equal)) return names.map(() => equal);
  const total = need.reduce((s, w) => s + w, 0);
  return need.map((w) => (w * Math.min(room, total)) / total);
}

function achievePages(): number {
  return Math.ceil(BALANCE.achievements.length / PER_PAGE);
}

/** What the goal asks for, in the player's words. */
function goalText(g: AchievementGoal): string {
  const n = g.kind === 'kills' ? formatAmount(g.n) : String(g.n);
  return t(`achieve.${g.kind}`, { n, tier: tierName(Math.min(4, g.n) as Tier) });
}

/** The rows of page `page` (ready ones first), the claim-all offer and the pager, from the box top `top`. */
export function achieveRows(save: SaveData, page: number, box: TasksBox, top: number, a: AchievePanelActions): Container {
  const c = new Container();
  c.label = 'list'; // its rows are dealt in as the panel opens (lobbyMotion.ts)
  const goals = BALANCE.achievements;
  const pages = achievePages();
  const p = Math.min(Math.max(page, 0), pages - 1);

  const ready = achievementsReady(save).length;
  if (ready > 0) {
    const all = button(t('achieve.claimAll', { jade: readyJade(save) }), 760, 100, a.claimAll, { fill: COLORS.jade,
      textFill: COLORS.outline, size: 48 });
    all.y = top + box.head + 215;
    c.addChild(all);
  } else {
    const done = label(t('achieve.claimed', { n: achievementsClaimed(save), total: goals.length }), 48, COLORS.dim);
    done.y = top + box.head + 215;
    c.addChild(done);
  }

  achievementOrder(save).slice(p * PER_PAGE, (p + 1) * PER_PAGE).forEach((i, k) => {
    const g = goals[i];
    const state = achievementState(save, i);
    const row = new Container();
    const spot = rowSpot(box, k, top);
    row.position.set(spot.x, spot.y);
    row.addChild(rowSlip(state));
    const name = fit(label(goalText(g), 48, state === 'claimed' ? SLIP_INK.dim : SLIP_INK.text, { align: 'left' }), 590);
    name.anchor.set(0, 0.5);
    name.position.set(-430, -30);
    const have = Math.min(g.n, achievementProgress(save, g.kind));
    const bar = meter(320, have / g.n, state === 'open' ? COLORS.copper : COLORS.jade);
    bar.view.position.set(-270, 40);
    row.addChild(name, bar.view);
    // a tier is a rank, not a count
    if (g.kind !== 'tier') {
      const count = label(g.kind === 'kills' ? `${formatAmount(have)}/${formatAmount(g.n)}` : `${have}/${g.n}`, 48, SLIP_INK.dim);
      count.anchor.set(0, 0.5);
      // "10K/10K" stays clear of the claim button
      count.position.set(-90, 40);
      row.addChild(count);
    }
    if (state === 'open') {
      const pays = label(t('achieve.reward', { jade: g.jade }), 48, SLIP_INK.jade);
      pays.x = 320;
      row.addChild(pays);
    } else {
      const on = state === 'ready';
      const b = button(on ? t('achieve.claim', { jade: g.jade }) : t('tasks.done'), 270, 110, () => on && a.claim(i), {
        fill: on ? COLORS.saffron : COLORS.panelLocked,
        textFill: on ? COLORS.text : COLORS.dim,
        size: 48,
      });
      b.x = 305;
      row.addChild(b);
    }
    c.addChild(row);
  });

  const y = rowsEnd(box, PER_PAGE, top) - 30;
  const at = label(t('achieve.page', { page: p + 1, pages }), 48, COLORS.dim);
  at.y = y;
  c.addChild(at);
  for (const dir of [-1, 1]) {
    const target = p + dir;
    const ok = target >= 0 && target < pages;
    const b = button(dir < 0 ? '‹' : '›', 140, 110, () => ok && a.page(target), {
      fill: ok ? COLORS.panel : COLORS.panelLocked,
      textFill: ok ? COLORS.text : COLORS.dim,
      size: 72,
    });
    b.position.set(dir * 260, y);
    // a dead end reads as one: the arrow fades rather than only darkening a shade
    if (!ok) b.alpha = 0.4;
    c.addChild(b);
  }
  return c;
}
