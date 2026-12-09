import { Container, Graphics } from 'pixi.js';
import type { FormId, RelicId } from '@hk/engine';
import { t } from '../../i18n';
import { formChoices, MASTERED, masteryProgress, type FormChoice } from '../../meta/mastery';
import type { SaveData } from '../../meta/save';
import { iconSprite, lockIcon, type IconSheet } from '../hud/buildBar';
import { formDesc, formGoal, formName, masteryLine } from './formText';
import { rimmed } from './masteryRim';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';

// The form panel, opened by tapping the chosen relic on the Play tab (docs/mastery.md Part 2):
// the relic's mastery rank and waves, then one row per form (the base relic, form A, form B)
// with its name and line and a button to play it, or a lock and the rank that opens it.
// Choices go to the lobby, which stores them and redraws (LobbyScreen.ts).

export interface FormActions {
  choose(form: 0 | FormId): void;
  close(): void;
}

/** The panel's width: the portrait frame's, wider on a landscape one so each line fits on one row. */
const W_MAX = 1800;
const ROW_H = 200;
const ROW_GAP = 12;
const HEAD_H = 240;
/** Text under the design minimum (48) is not used here: a line that runs long wraps instead. */
const TEXT = 48;

/** A dim or plain line at TEXT that wraps at `w` rather than shrinking (fit() shrinks first). */
function para(text: string, fill: number, w: number, align: 'left' | 'center' = 'left') {
  return fit(label(text, TEXT, fill, { align, wordWrap: true, breakWords: true, wordWrapWidth: w }), w);
}

/** A form's row with its top edge at y 0, and its height. */
function row(W: number, relic: RelicId, c: FormChoice, icons: IconSheet, a: FormActions): { view: Container; h: number } {
  const view = new Container();
  const textX = -W / 2 + 70;
  const textW = W - 60 - 70 - 300;
  const name = fit(label(formName(relic, c.form), 56, c.chosen ? COLORS.saffron : c.open ? COLORS.text : COLORS.dim, { align: 'left' }),
    textW);
  name.anchor.set(0, 0);
  name.position.set(textX, 22);
  const desc = para(formDesc(relic, c.form), c.open ? COLORS.text : COLORS.dim, textW);
  desc.anchor.set(0, 0);
  desc.position.set(textX, name.y + name.height + 4);
  let h = Math.max(ROW_H, desc.y + desc.height + 20);
  const goal = !c.open && c.form ? para(formGoal(relic, c.form), COLORS.dim, W - 60 - 140) : null;
  if (goal) h += goal.height + 2;
  const back = panel(W - 60, h, c.chosen ? 0x3a3326 : COLORS.panelLocked, 28, c.chosen ? 'card_evolve' : undefined);
  back.y = h / 2;
  view.addChild(back);
  if (c.chosen) view.addChild(new Graphics().roundRect(-(W - 60) / 2, 0, W - 60, h, 28).stroke({ color: COLORS.saffron, width: 8 }));
  view.addChild(name, desc);
  const bx = W / 2 - 30 - 170;
  const by = goal ? (h - goal.height - 2) / 2 : h / 2;
  if (c.chosen) {
    const l = fit(label(t('mastery.using'), 48, COLORS.saffron), 280);
    l.position.set(bx, by);
    view.addChild(l);
  } else if (c.open) {
    const b = button(t('mastery.use'), 280, 96, () => a.choose(c.form), { size: 48 });
    b.position.set(bx, by);
    view.addChild(b);
  } else {
    const lock = lockIcon(icons, 64);
    lock.position.set(bx, by);
    view.addChild(lock);
  }
  if (goal) {
    goal.anchor.set(0, 0.5);
    goal.position.set(textX, h - goal.height / 2 - 14);
    view.addChild(goal);
  }
  return { view, h };
}

export function formPanel(w: number, h: number, save: SaveData, relic: RelicId, icons: IconSheet, a: FormActions): Container {
  const view = new Container();
  view.addChild(backdrop(w, h));
  const W = Math.min(W_MAX, w - 140);
  const rows = formChoices(save, relic).map((c) => row(W, relic, c, icons, a));
  const how = para(t('mastery.how'), COLORS.dim, W - 120, 'center');
  const footH = how.height + 170;
  const boxH = HEAD_H + rows.reduce((sum, r) => sum + r.h + ROW_GAP, 0) + footH;
  const box = new Container();
  box.position.set(w / 2, h / 2);
  box.scale.set(Math.min(1, (h - 80) / boxH));
  box.addChild(panel(W, boxH));
  const top = -boxH / 2;
  const title = fit(label(t('mastery.title', { relic: t(`relic.${relic}.name`) }), 64), W - 120);
  title.y = top + 66;
  const { rank } = masteryProgress(save, relic);
  const icon = iconSprite(icons, relic, 120);
  if (icon) {
    const holder = rimmed(icon, 74, rank >= MASTERED);
    holder.position.set(-W / 2 + 130, top + 165);
    box.addChild(holder);
  }
  const textX = -W / 2 + 240;
  const rankLine = fit(label(t('mastery.rank', { n: rank }), 52, rank >= MASTERED ? COLORS.gold : COLORS.text, { align: 'left' }),
    W / 2 - 40 - textX);
  rankLine.anchor.set(0, 0.5);
  rankLine.position.set(textX, top + 142);
  const waves = fit(label(masteryLine(save, relic), TEXT, COLORS.dim, { align: 'left' }), W / 2 - 40 - textX);
  waves.anchor.set(0, 0.5);
  waves.position.set(textX, top + 198);
  box.addChild(title, rankLine, waves);
  let y = top + HEAD_H;
  for (const r of rows) {
    r.view.y = y;
    box.addChild(r.view);
    y += r.h + ROW_GAP;
  }
  how.y = boxH / 2 - 135 - how.height / 2;
  const back = button(t('common.back'), 400, 110, () => a.close(), { fill: COLORS.panelLocked });
  back.y = boxH / 2 - 75;
  box.addChild(how, back);
  view.addChild(box);
  return view;
}
