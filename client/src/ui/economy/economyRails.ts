import type { Container } from 'pixi.js';
import { t } from '../../i18n';
import { backMore, backWaiting } from '../../meta/back';
import { BALANCE } from '../../meta/balance';
import { dayKey, tasksOpen } from '../../meta/daily';
import { patrolHours, patrolOpen } from '../../meta/patrol';
import { lobbyWaiting, tasksWaiting } from '../../meta/waiting';
import { giftReady, nextGift } from '../../meta/welcome';
import { iconSprite, lockIcon } from '../hud/buildBar';
import { railButton, setRailSub } from '../lobby/lobbyRail';
import type { TasksView } from './achievePanel';
import type { EconomyHost } from './economyHost';
import { hoursText } from './economyBits';
import type { Live } from './economyPanels';

// The economy's buttons on the Play tab's rails (lobbyEconomy.ts): Patrol and Tasks on the left,
// the welcome or return gift on the right. Each opens its panel through `show` or `openTasks`.

export interface RailDeps {
  host: EconomyHost;
  now: () => number;
  /** This layout's once-a-second refreshes; a rail with a live number adds its own. */
  live: Live[];
  show(modal: 'patrol' | 'gift' | 'back'): void;
  openTasks(view: TasksView): void;
}

/** The Patrol button for the Play tab's left rail: the hours stored, a badge once it is full. */
export function patrolRail(d: RailDeps): Container {
  const save = d.host.save();
  const open = patrolOpen(save);
  const r = railButton({
    icon: open ? iconSprite(d.host.icons, 'patrol', 100) : lockIcon(d.host.icons, 70),
    name: t('patrol.title'),
    dim: !open,
  }, () => {
    if (!open) return d.host.toast(t('tab.unlockFirstRun'));
    d.show('patrol');
  });
  const refresh = () => {
    const hours = patrolHours(d.host.save(), d.now());
    const full = open && hours >= BALANCE.patrol.capHours;
    // the first minute after setting out reads as a start, not as "0h 0m"
    setRailSub(r, !open ? '' : full ? t('patrol.full') : hours < 1 / 60 ? t('patrol.started') : hoursText(hours));
    r.badge.visible = full;
  };
  refresh();
  d.live.push(refresh);
  return r.view;
}

/**
 * The Tasks button under Patrol, once tasks are open: a badge with how many can be claimed over
 * its four pages. A badge, not a dot: the lobby's one-dot-at-a-time rule used to hide it
 * whenever a tab or the monk had a dot of its own, while the results screen counted the tasks.
 */
export function tasksRail(d: RailDeps): Container | null {
  const save = d.host.save();
  if (!tasksOpen(save)) return null;
  const w = lobbyWaiting(save, d.now());
  const daily = w.tasks > 0;
  const week = w.goals > 0;
  const merit = w.merit > 0;
  const achieve = w.achievements > 0;
  const trial = w.trial > 0;
  const lamps = w.lamps;
  return railButton({ icon: iconSprite(d.host.icons, 'tasks', 100), name: t('tasks.button'), count: tasksWaiting(w) }, () => {
    d.openTasks(daily ? 'daily' : week ? 'week' : merit ? 'merit' : trial ? 'trial' : achieve ? 'achieve' : lamps ? 'lamps' : 'daily');
  }).view;
}

/**
 * The welcome gift (meta/welcome.ts) for the right rail: lit with a badge when today's is waiting,
 * dim with "tomorrow" once it is taken; null before the first run and after the last. It opens
 * the week's calendar (giftPanel.ts).
 */
export function giftRail(d: RailDeps): Container | null {
  const save = d.host.save();
  const gift = nextGift(save);
  if (!save.firstRunDone) return null;
  if (!gift) return backRail(d);
  const ready = giftReady(save, d.now());
  return railButton({
    icon: iconSprite(d.host.icons, 'chest_free', 104),
    name: t('gift.button'),
    // the gift's name is too long for the rail; the toast names it once claimed
    sub: ready ? '' : t('gift.later'),
    lit: ready,
    dim: !ready,
    count: ready ? 1 : 0,
  }, () => d.show('gift')).view;
}

/**
 * The return gift (meta/back.ts) in the welcome gift's place once that is done: lit with a badge
 * on a day one waits, dim with "tomorrow" between them; null outside a return. Opens backPanel.ts.
 */
function backRail(d: RailDeps): Container | null {
  const back = d.host.save().back;
  if (!backMore(back)) return null;
  const ready = backWaiting(back, dayKey(d.now())) !== null;
  return railButton({
    icon: iconSprite(d.host.icons, 'chest_free', 104),
    name: t('gift.button'),
    sub: ready ? '' : t('gift.later'),
    lit: ready,
    dim: !ready,
    count: ready ? 1 : 0,
  }, () => d.show('back')).view;
}
