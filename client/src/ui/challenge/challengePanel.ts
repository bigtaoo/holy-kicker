import { Container } from 'pixi.js';
import { challengeBoardId, STAGES, topPercent, type Challenge } from '@hk/protocol';
import { t } from '../../i18n';
import { chapterName } from '../../i18n/chapterName';
import { reachedWave } from '../shell/run/runSummary';
import { milestonePay, milestonesOf } from '../../meta/challenge';
import { THEME } from '../../theme';
import { rowName } from './boardNames';
import type { BoardUi } from './boardUi';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import type { DailyView, WeeklyView } from './challengeFlow';
import type { ChallengeLobby, ChallengeTab } from './challengeUi';
import { isWideFrame } from '../hud/hudLayout';
import { breakAtPause, mutatorLine, placeLine, ruleLines, stageRule, weeklyPage, weeklyRows, weeklyRules, weeklyRulesEnd,
  type Rules } from './weeklyPage';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { spot } from '../layout/spots';

// The challenge panel (challengeUi.ts holds its state), a tab for each challenge. The daily's page
// is drawn here, the weekly's in weeklyPage.ts.

/** What the panel shows and calls. */
export interface ChallengePanelOptions {
  lobby: ChallengeLobby;
  /** The tab asked for; a challenge that is not there leaves the other's. */
  tab: ChallengeTab;
  icons: IconSheet;
  boards: BoardUi;
  choose(tab: ChallengeTab): void;
  close(): void;
  /** Closes the panel and starts a run of `c`. */
  play(c: Challenge, chapter: number): void;
}

const BOX_W = 960;
/** The daily's box before its rules' grow: Back 40 under the page's own buttons (at 1240); the weekly's: weeklyRows. */
const DAILY_H = 1500;
/**
 * A landscape frame is too short for a page's column: from its second half's title (the daily's
 * milestones, the weekly's rewards) down, the page stands in a right-hand column level with the
 * first line, the rules and the rest on the left. How far down that title is, before the rules' grow.
 */
const DAILY_SPLIT = 470;
const WEEKLY_SPLIT = 665;
/** What the box keeps under a page's last line: a gap and the back button. */
const FOOT = 170;
/** The first line under the tabs, where the right-hand column starts. */
const FIRST_LINE = 165;

/** The panel over a `w` x `h` frame. */
export function challengePanel(o: ChallengePanelOptions, w: number, h: number): Container {
  const lobby = o.lobby;
  const tab: ChallengeTab = !lobby.daily ? 'weekly' : !lobby.weekly ? 'daily' : o.tab;
  const root = new Container();
  root.addChild(backdrop(w, h));
  const box = new Container();
  // each tab's wrapped rules push what follows down, and each page's box ends under its own
  // buttons; the box's top stays put when the tab changes, where the taller page's would be
  const daily = lobby.daily ? dailyRules(lobby.daily) : null;
  const weekly = lobby.weekly ? weeklyRules(lobby.weekly, BOX_W) : null;
  const wide = isWideFrame({ w, h });
  // on a landscape frame the right-hand column rises by `lift`, and so does the box's foot
  const split = (base: number, r: Rules) => ({ at: base + r.grow, lift: wide ? base + r.grow - FIRST_LINE : 0 });
  const dailySplit = daily && split(DAILY_SPLIT, daily);
  const weeklySplit = weekly && split(WEEKLY_SPLIT, weekly);
  const dailyH = daily ? DAILY_H + daily.grow - dailySplit!.lift : 0;
  // a stage has a rule more: its landscape box still ends under the rules, which reach below the right-hand column
  const foot = weekly && lobby.weekly!.challenge.stage !== undefined ? weeklyRulesEnd(lobby.weekly!, weekly) + FOOT : 0;
  const weeklyH = weekly ? Math.max(weeklyRows(lobby.weekly!.challenge).height + weekly.grow - weeklySplit!.lift, foot) : 0;
  const boxH = tab === 'weekly' ? weeklyH : dailyH;
  const tallest = Math.max(dailyH, weeklyH);
  const scale = Math.min(1, (h - 40) / tallest);
  box.scale.set(scale);
  box.position.set(w / 2, h / 2 + ((boxH - tallest) / 2) * scale);
  const top = -boxH / 2;
  box.addChild(panel(wide ? 2 * BOX_W : BOX_W, boxH));
  const add = (text: string, size: number, fill: number, y: number) => {
    const l = fit(label(text, size, fill), BOX_W - 100);
    l.y = top + y;
    box.addChild(l);
  };
  // a tab for each challenge when both are open, else the one's title
  if (lobby.daily && lobby.weekly) {
    (['daily', 'weekly'] as const).forEach((k, i) => {
      const on = k === tab;
      const b = button(t(k === 'daily' ? 'challenge.tile' : 'weekly.tab'), 400, 100, () => o.choose(k), {
        fill: on ? COLORS.saffron : COLORS.panelLocked,
        textFill: on ? COLORS.text : COLORS.dim,
        size: 50,
      });
      b.position.set(i === 0 ? -210 : 210, top + 80);
      box.addChild(b);
    });
  } else add(t(tab === 'daily' ? 'challenge.title' : 'weekly.title'), 68, COLORS.saffron, 80);
  const from = box.children.length;
  if (tab === 'weekly' && lobby.weekly && weekly) weeklyBody(o, box, top, lobby.weekly, weekly);
  else if (lobby.daily && daily) dailyBody(o, box, top, add, lobby.daily, daily);
  const cut = tab === 'weekly' ? weeklySplit : dailySplit;
  if (wide && cut) {
    for (const c of box.children.slice(from)) {
      const right = c.y >= top + cut.at - 1;
      c.x += right ? BOX_W / 2 : -BOX_W / 2;
      if (right) c.y -= cut.lift;
    }
  }
  for (const r of [daily, weekly]) if (r && !r.view.parent) r.view.destroy({ children: true });
  const back = button(t('common.back'), 400, 110, () => o.close(), { fill: COLORS.panelLocked });
  back.y = top + boxH - 95;
  box.addChild(back);
  root.addChild(box);
  return root;
}

function weeklyBody(o: ChallengePanelOptions, box: Container, top: number, wk: WeeklyView, rules: Rules): void {
  const fetchBoard = o.lobby.board;
  const watch = wk.state === 'open' ? o.lobby.watch : null;
  const chapter = wk.challenge.loadout!.chapter;
  weeklyPage(box, top, BOX_W, wk, o.icons, rules, {
    play: () => o.play(wk.challenge, chapter),
    ranks: fetchBoard && (() =>
      o.boards.show(
        { id: wk.board, title: t('weekly.title'), sub: placeLine(wk.challenge, chapter), color: COLORS.saffron },
        fetchBoard,
        watch && ((row, topRun, from) => watch(wk.board, topRun, rowName(row), from)),
      )),
  });
}

/** The daily's page; everything under `rules` (dailyRules) moves down by their grow. */
function dailyBody(o: ChallengePanelOptions, box: Container, top: number,
  add: (text: string, size: number, fill: number, y: number) => void, d: DailyView, rules: Rules): void {
  const grow = rules.grow;
  add(t('lobby.chapterTitle', { n: d.chapter, name: chapterName(d.chapter) }), 48, COLORS.text, 165);
  // the mutator heads the rules block (dailyRules), from where it once stood alone
  rules.view.y = top + (mutatorLine(d.challenge.mutator) ? 203 : 225);
  box.addChild(rules.view);
  add(t('challenge.milestones'), 48, COLORS.text, 470 + grow);
  const stage = d.challenge.stage !== undefined;
  milestonesOf(stage).forEach((m, i) =>
    box.addChild(
      milestoneRow(o.icons, milestoneName(m.wave, stage), milestonePay(m, d.chapter), top + grow + 560 + i * 90, d.state === 'done'),
    )
  );
  // the streak and what its next day pays, then where the day stands: time left, done (with the
  // board share once known, or the day's best offline), or update
  let y = 920 + grow;
  if (d.state !== 'update') {
    box.addChild(streakRow(o.icons, d, top + y));
    y += 70;
  }
  if (d.state === 'update') add(t('challenge.update'), 48, COLORS.danger, y);
  else if (d.state === 'done') add(t('challenge.done'), 48, COLORS.jade, y);
  else add(t('challenge.ends', { h: d.hours }), 48, COLORS.text, y);
  y += 65;
  if (d.state === 'done') {
    if (d.local) add(t('challenge.best', { wave: reachedWave(d.best, d.challenge.waves) }), 52, COLORS.saffron, y);
    else if (d.reply) add(t('challenge.top', { n: topPercent(d.reply.rank, d.reply.total) }), 52, COLORS.saffron, y);
    add(t('challenge.next', { h: d.hours }), 48, COLORS.dim, y + 60);
  } else if (d.local) add(t('challenge.offline'), 48, COLORS.dim, y);
  const buttons: Container[] = [];
  if (d.state !== 'update') {
    buttons.push(
      spot('challengePlay',
        button(t(d.state === 'done' ? 'challenge.practice' : 'lobby.play'), 420, 140, () => o.play(d.challenge, d.chapter), {
          fill: d.state === 'done' ? COLORS.panelLocked : COLORS.saffron,
          size: 60,
        })),
    );
  }
  const fetchBoard = o.lobby.board;
  if (fetchBoard) {
    buttons.push(button(t('board.button'), 360, 140, () => {
      const id = challengeBoardId(d.challenge.id, d.challenge.engine, d.chapter, THEME);
      o.boards.show({ id, title: t('challenge.title'), sub: placeLine(d.challenge, d.chapter), color: COLORS.saffron }, fetchBoard);
    }, { fill: COLORS.panelLocked, size: 52 }));
  }
  buttons.forEach((b, i) => {
    b.position.set(buttons.length === 1 ? 0 : i === 0 ? -200 : 220, top + grow + 1240);
    box.addChild(b);
  });
}

/** The streak in days (or none yet), and the jade its next day pays. */
function streakRow(icons: IconSheet, d: DailyView, y: number): Container {
  const row = new Container();
  row.y = y;
  const text = label(d.streak > 0 ? t('challenge.streak', { n: d.streak }) : t('challenge.streakNone'), 48, COLORS.gold);
  const s = iconSprite(icons, 'jade', 56);
  const pay = label(t(d.state === 'done' ? 'challenge.streakTomorrow' : 'challenge.streakToday', { n: d.nextStreakJade }), 48, COLORS.jade);
  text.anchor.set(0, 0.5);
  pay.anchor.set(0, 0.5);
  const w = text.width + 30 + (s ? 60 : 0) + pay.width;
  text.x = -w / 2;
  if (s) {
    s.x = text.x + text.width + 30 + 28;
    row.addChild(s);
  }
  pay.x = text.x + text.width + 30 + (s ? 60 : 0);
  row.addChild(text, pay);
  return row;
}

/** What a milestone asks: a wave cleared, or on a stage the yard it ends (its last is the hall). */
function milestoneName(wave: number, stage: boolean): string {
  if (!stage) return t('challenge.wave', { wave });
  return wave >= STAGES.waves ? t('challenge.hall') : t('challenge.yard', { n: wave / STAGES.yardWaves });
}

/** A milestone's `text` and what it pays, copper and jade, on one row. */
function milestoneRow(icons: IconSheet, text: string, m: { copper: number; jade: number }, y: number, dim: boolean): Container {
  const row = new Container();
  row.y = y;
  const name = fit(label(text, 48, dim ? COLORS.dim : COLORS.text, { align: 'left' }), 450);
  name.anchor.set(0, 0.5);
  name.x = -400;
  row.addChild(name);
  const chip = (icon: string, n: number, fill: number, x: number) => {
    const s = iconSprite(icons, icon, 56);
    if (s) {
      s.x = x;
      row.addChild(s);
    }
    const l = label(`+${n}`, 48, dim ? COLORS.dim : fill);
    l.anchor.set(0, 0.5);
    l.x = x + 40;
    row.addChild(l);
  };
  chip('copper', m.copper, COLORS.copper, 90);
  chip('jade', m.jade, COLORS.jade, 290);
  return row;
}

/**
 * The daily's rules, headed by its mutator line if any: a long one ("Elite waves: one more elite on
 * every elite wave") breaks at its colon at full size instead of shrinking, and what it adds over
 * the one line it once had moves the page down. The rules once had 56 a line; 24 more keeps them
 * off the milestones' title.
 */
function dailyRules(d: DailyView): Rules {
  const mutator = mutatorLine(d.challenge.mutator);
  const width = BOX_W - 100;
  const rules = ruleLines(
    [...stageRule(d.challenge, d.chapter), t('challenge.rule1'), t('challenge.rule2'), t('challenge.rule3')],
    width,
  );
  if (!mutator) return { view: rules, grow: Math.max(0, rules.height + 24 - 3 * 56) };
  const view = new Container();
  const head = label(mutator, 48, COLORS.saffron, { lineHeight: 58 });
  if (head.width > width && !breakAtPause(head, mutator, width)) fit(head, width);
  head.anchor.set(0.5, 0);
  // the rules once started 38 under the line's centre, the line's top 29 above it
  rules.y = Math.max(67, head.height + 9);
  view.addChild(head, rules);
  return { view, grow: Math.max(0, rules.y - 67 + rules.height + 24 - 3 * 56) };
}
