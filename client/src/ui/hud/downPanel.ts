import { Container, type Graphics } from 'pixi.js';
import { t } from '../../i18n';
import type { DownInfo, Goal } from './deathInfo';
import type { IconSheet } from './buildBar';
import { fallFigures, fallIcon } from './fallIcons';
import { breathe, enterPanel } from '../motion/nodeTween';
import { spinner } from '../widgets/spinner';
import type { UiFrame } from '../layout/uiLayout';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button, keyCap } from '../widgets/button';
import { fit, label } from '../widgets/text';

// The death panel, shown only when a revive is on offer: "You fell", what did it with a picture
// and one tip for next time, the nearest goal the run fell short of, then the revive (free from
// training or with an ad) and the way out. With no revive the results say the same (fallLines).

/** Death panel: no revive to offer, a free one (training), the host asked whether an ad can play,
 *  the ad offered, or the ad playing (or still starting). */
export type Down = 'none' | 'free' | 'checking' | 'offered' | 'playing';

/** The panel, and the spinner on its revive while it waits on the host (RunHud turns it). */
export interface DownPanel {
  view: Container;
  spinner: Graphics | null;
}

export interface DownActions {
  revive(): void;
  giveUp(): void;
}

const W = 1000;
const TEXT_W = W - 80;

export function goalText(goal: Goal): string {
  return goal.kind === 'clear' ? t('run.goal.clear', { n: goal.n }) : t(`run.goal.${goal.kind}`, { n: goal.n, wave: goal.wave });
}

/**
 * What felled the hero on `wave`, as views stacked top down with the height each takes: the
 * picture (at `iconScale`), the cause, one tip and the nearest goal, `width` wide at most.
 * Shared by the death panel and the results.
 */
export function fallLines(info: DownInfo, wave: number, width: number, icons: IconSheet, iconScale = 1): [Container, number][] {
  const icon = fallIcon(info.cause, fallFigures(icons, info.monk));
  icon.scale.set(iconScale);
  const items: [Container, number][] = [[icon, 200 * iconScale]];
  items.push([fit(label(t(`run.fall.${info.cause}.cause`, { wave }), 56, COLORS.saffron), width), 80]);
  const tip = label(t(`run.fall.${info.cause}.tip`), 48, COLORS.text, { wordWrap: true, wordWrapWidth: width, breakWords: true,
    lineHeight: 60 });
  items.push([tip, tip.height + 30]);
  if (info.goal) {
    const goal = label(goalText(info.goal), 48, info.goal.kind === 'record' ? COLORS.jade : COLORS.trim, { wordWrap: true,
      wordWrapWidth: width, breakWords: true });
    items.push([goal, goal.height + 40]);
  }
  return items;
}

/**
 * `keys`: a desktop, where the buttons wear their keys (Enter revives, Escape gives up; RunHud.key);
 * `enter`: the panel just opened, so it pops in over a fading backdrop. A revive on offer beats like a heart.
 */
export function downPanel(f: UiFrame, down: Down, info: DownInfo | null, wave: number, actions: DownActions, icons: IconSheet, keys = false,
  enter = false): DownPanel {
  const layer = new Container();
  let wait: Graphics | null = null;
  const shade = backdrop(f.w, f.h);
  layer.addChild(shade);
  // stacked top down: [view, height it takes]
  const items: [Container, number][] = [[label(t('run.down'), 80, COLORS.text), 120]];
  if (info) items.push(...fallLines(info, wave, TEXT_W, icons));
  // the way out matches the revive in size and font, so declining the ad never looks disabled
  // (CrazyGames' rewarded-ad rules), but wears the lobby's dark secondary fill: gold is the revive's
  // room for the key cap over the first button's corner
  items.push([new Container(), 24]);
  const giveUp = button(t('run.giveUp'), 640, 150, () => actions.giveUp(), { fill: COLORS.panelLocked });
  if (down !== 'none') {
    // waiting on the host: a turning ring says so instead of a panel that looks stuck
    const waiting = down === 'checking' || down === 'playing';
    const free = down === 'free';
    if (waiting) wait = spinner(30, COLORS.text);
    const revive = button(waiting ? t('run.adLoading') : free ? t('run.reviveFree') : t('run.revive'), 640, 150, () => actions.revive(), {
      fill: waiting ? COLORS.panelLocked : COLORS.saffron,
      video: !waiting && !free,
      icon: wait,
    });
    // the way out stays open while the host is asked, never while an ad plays
    if (waiting) revive.eventMode = 'none';
    if (down === 'playing') giveUp.eventMode = 'none';
    else if (keys && !waiting) keyCap(revive, 640, 150, t('common.keyEnter'));
    items.push([revive, 190]);
    if (!waiting) breathe(revive, { amp: 0.05, period: 0.9 });
  }
  if (keys && down !== 'playing') keyCap(giveUp, 640, 150, t('common.keyEsc'));
  items.push([giveUp, 190]);
  const h = items.reduce((sum, [, step]) => sum + step, 0) + 80;
  const box = new Container();
  box.position.set(f.w / 2, f.h / 2);
  box.addChild(panel(W, h));
  let y = -h / 2 + 40;
  for (const [view, step] of items) {
    view.y = y + step / 2;
    box.addChild(view);
    y += step;
  }
  layer.addChild(box);
  if (enter) {
    enterPanel(shade, box);
  }
  return { view: layer, spinner: wait };
}
