import { Container } from 'pixi.js';
import { t } from '../../i18n';
import { chapterName } from '../../i18n/chapterName';
import { boardBonusReady, boardState, type Board, type Task } from '../../meta/taskPool';
import { rowSlip, rowSpot, rowsEnd, type TasksBox } from './achievePanel';
import { COLORS } from '../widgets/colors';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { meter } from '../widgets/meter';
import { SLIP_INK } from '../widgets/paperSlip';

// The rows of a task board (the day's tasks, the week's goals): each task on a paper slip with its
// progress and Claim, the bonus for claiming them all and when the board resets.

/** What a task asks for, in words. */
function taskText(task: Task): string {
  return t(`tasks.${task.kind}`, { n: task.n, name: taskName(task) });
}

/** The relic, monk or chapter a task names, '' for none. */
function taskName(task: Task): string {
  if (task.kind === 'relic' || task.kind === 'mastery') return t(`relic.${task.id as 'staff'}.name`);
  if (task.kind === 'monk') return t(`monk.${task.id as 'novice'}.name`);
  if (task.kind === 'inscription') return chapterName(Number(task.id));
  return '';
}

/** What a board shows besides its tasks: the pay line, the bonus button's text and the reset line. */
export interface BoardText {
  reward: string;
  bonus: string;
  resets: string;
}

export interface BoardActions {
  claim(i: number): void;
  bonus(): void;
}

/** A board's rows in the tasks panel's box, from the box top `top`. */
export function boardRows(b: Board, text: BoardText, box: TasksBox, top: number, a: BoardActions): Container {
  const c = new Container();
  c.label = 'list'; // its rows are dealt in as the panel opens (lobbyMotion.ts)
  const reward = fit(label(text.reward, 48, COLORS.dim), 880, 130);
  reward.y = top + box.head + 215;
  c.addChild(reward);
  b.tasks.forEach((task, i) => {
    const row = new Container();
    const spot = rowSpot(box, i, top);
    row.position.set(spot.x, spot.y);
    const state = boardState(b, i);
    row.addChild(rowSlip(state));
    const n = task.n;
    // a name too long to sit beside the button takes the row's width, the button dropping to the gauge's line
    const name = label(taskText(task), 48, state === 'claimed' ? SLIP_INK.dim : SLIP_INK.text, { align: 'left' });
    const long = state !== 'open' && name.width > 620;
    fit(name, state === 'open' || long ? 860 : 620, 70);
    name.anchor.set(0, 0.5);
    name.position.set(-430, -30);
    const done = Math.min(n, b.progress[i]);
    const gauge = meter(380, done / n, state === 'open' ? COLORS.copper : COLORS.jade);
    gauge.view.position.set(-240, 40);
    const count = label(`${done}/${n}`, 48, SLIP_INK.dim);
    count.anchor.set(0, 0.5);
    count.position.set(-20, 40);
    row.addChild(name, gauge.view, count);
    if (state !== 'open') {
      const ready = state === 'ready';
      const claim = button(ready ? t('tasks.claim') : t('tasks.done'), 230, long ? 90 : 110, () => ready && a.claim(i), {
        fill: ready ? COLORS.saffron : COLORS.panelLocked,
        textFill: ready ? COLORS.text : COLORS.dim,
        size: 48,
      });
      claim.position.set(320, long ? 50 : 0);
      row.addChild(claim);
    }
    c.addChild(row);
  });
  const ready = boardBonusReady(b);
  const bonus = button(text.bonus, 760, 130, () => ready && a.bonus(), {
    fill: ready ? COLORS.jade : COLORS.panelLocked,
    textFill: ready ? COLORS.outline : COLORS.dim,
    size: 48,
  });
  bonus.y = rowsEnd(box, b.tasks.length, top) + 10;
  const resets = fit(label(text.resets, 48, COLORS.dim), 880, 130);
  resets.y = bonus.y + 110;
  c.addChild(bonus, resets);
  return c;
}
