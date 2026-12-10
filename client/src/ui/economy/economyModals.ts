import type { PropValue } from '@hk/protocol';
import type { Container } from 'pixi.js';
import { t } from '../../i18n';
import { achievementsReady, claimAchievement, claimAllAchievements } from '../../meta/achievements';
import { backPanel } from './backPanel';
import { claimBack } from '../../meta/back';
import { BALANCE } from '../../meta/balance';
import { claimBonus, claimTask, dayKey, today } from '../../meta/daily';
import { claimEvent, eventWaiting, lanternTrack } from '../../meta/events';
import type { ItemId } from '../../meta/gear';
import { claimGoal, claimWeekBonus, thisWeek } from '../../meta/goals';
import { payHaul, type Haul } from '../../meta/haul';
import { claimMerit } from '../../meta/merit';
import { canDouble, quickLeft, type QuickPay } from '../../meta/patrol';
import type { SaveData } from '../../meta/save';
import { claimTrial } from '../../meta/trial';
import { claimGift } from '../../meta/welcome';
import type { OfferLog } from '../../net/offers';
import { dyeName } from '../panels/dyePanel';
import type { TasksView } from './achievePanel';
import { chestPick } from './chestPick';
import type { EconomyHost } from './economyHost';
import { patrolPanel, tasksPanel, type Live, type Tick } from './economyPanels';
import { eventPanel } from './eventPanel';
import { giftPanel } from './giftPanel';

// The economy's panels (lobbyEconomy.ts overlay): patrol, tasks, the welcome and return gifts, the
// jade chest's item pick and the event's track, each wired to the economy's claims and buys.

export type Modal = 'patrol' | 'tasks' | 'gift' | 'pick' | 'back' | 'event';

/** The economy's state and actions a panel reads and calls. */
export interface ModalActs {
  host: EconomyHost;
  now: () => number;
  adOk: boolean;
  playing: boolean;
  offers: OfferLog;
  live: Live[];
  ticks: Tick[];
  tasksView: TasksView;
  achievePage: number;
  /** Turns the tasks panel's achievements to page `n`. */
  page(n: number): void;
  /** Turns the tasks panel to `v`, at its first page. */
  view(v: TasksView): void;
  show(modal: Modal | null): void;
  claim(next: SaveData, events: Record<string, PropValue>[]): void;
  pay(r: { save: SaveData; haul: Haul } | null, e: 'buy' | 'claim', p: Record<string, PropValue>): void;
  lamp(): void;
  collect(double: boolean): void;
  quick(pay: QuickPay): void;
  buyJade(item: ItemId): void;
}

/** The open panel, `w` by `h`; null for the event's while no event runs. */
export function modalPanel(modal: Modal, a: ModalActs, w: number, h: number): Container | null {
  const save = a.host.save();
  const close = () => a.show(null);
  if (modal === 'patrol') {
    if (canDouble(save, a.now())) a.offers.place('patrol_double');
    if (quickLeft(save, a.now(), 'ad') > 0) a.offers.place('patrol_quick');
    return patrolPanel(save, a.now, w, h, a.adOk, a.playing, {
      collect: (double) => a.collect(double),
      quick: (pay) => a.quick(pay),
      close,
      toast: (text) => a.host.toast(text),
    }, a.host.patrolLook(), a.live, a.ticks);
  }
  if (modal === 'tasks') return tasks(a, save, w, h);
  if (modal === 'gift') {
    return giftPanel(save, a.now(), w, h, a.host.icons, {
      claim: () => {
        const r = claimGift(a.host.save(), a.now());
        if (r) a.pay(r, 'claim', { what: 'gift', n: r.n, ...(r.haul.monk ? { monk: r.haul.monk } : {}) });
      },
      close,
    });
  }
  if (modal === 'pick') return chestPick(save, w, h, a.host.icons, { pick: (item) => a.buyJade(item), close });
  if (modal === 'back') {
    return backPanel(save.back, dayKey(a.now()), w, h, a.host.icons, {
      claim: () => {
        const s = a.host.save();
        const r = claimBack(s, s.back, dayKey(a.now()));
        if (r)
          a.pay({ save: { ...payHaul(s, r.haul), back: r.back }, haul: r.haul }, 'claim', { what: 'back', n: s.back.given,
            tier: s.back.tier });
      },
      close,
    });
  }
  const track = lanternTrack(save, a.now());
  if (!track) return null;
  return eventPanel(save, track.e, track.p, a.now(), w, h, a.host.icons, {
    claim: () => {
      const s = a.host.save();
      const cur = lanternTrack(s, a.now());
      const steps = cur ? eventWaiting(cur.p) : [];
      const r = cur && claimEvent(s, cur.p);
      if (r)
        a.pay({ save: { ...payHaul(s, r.haul), event: r.progress }, haul: r.haul }, 'claim', { what: 'event', event: cur.e.id,
          steps: steps.join(',') });
    },
    close,
  });
}

/** The tasks panel: today's tasks, the week's goals, the merit path, the trial, achievements and lamps. */
function tasks(a: ModalActs, save: SaveData, w: number, h: number): Container {
  return tasksPanel(save, a.now(), w, h, a.tasksView, a.achievePage, a.host.icons, {
    claimTask: (i) =>
      a.claim(claimTask(a.host.save(), a.now(), i), [{ what: 'task', task: i, kind: today(a.host.save(), a.now()).tasks[i]?.kind ?? '' }]),
    bonus: () => a.claim(claimBonus(a.host.save(), a.now()), [{ what: 'bonus' }]),
    claimGoal: (i) =>
      a.claim(claimGoal(a.host.save(), a.now(), i), [{ what: 'goal', goal: i,
        kind: thisWeek(a.host.save(), a.now()).tasks[i]?.kind ?? '' }]),
    weekBonus: () => a.pay(claimWeekBonus(a.host.save(), a.now()), 'claim', { what: 'weekBonus' }),
    claimMerit: () => a.pay(claimMerit(a.host.save(), a.now()), 'claim', { what: 'merit' }),
    claimTrial: () => {
      const r = claimTrial(a.host.save(), a.now());
      a.pay(r, 'claim', { what: 'trial' });
      if (r && r.dye >= 0) a.host.toast(t('dye.got', { name: dyeName(BALANCE.dyes.list[r.dye].id) }));
    },
    startTrial: () => a.host.playTrial(),
    lightLamp: () => a.lamp(),
    toast: (text) => a.host.toast(text),
    claim: (i) => a.claim(claimAchievement(a.host.save(), i), [{ what: 'achievement', goal: i }]),
    claimAll: () => {
      const goals = achievementsReady(a.host.save()).map((i) => ({ what: 'achievement', goal: i, all: true }));
      a.claim(claimAllAchievements(a.host.save()), goals);
    },
    page: (n) => a.page(n),
    view: (v) => a.view(v),
    close: () => a.show(null),
  });
}
