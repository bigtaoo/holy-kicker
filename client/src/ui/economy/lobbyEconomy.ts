import type { OfferPlace, PropValue } from '@hk/protocol';
import { Container } from 'pixi.js';
import { t, type Key } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { untilNextDay } from '../../meta/daily';
import { lampBlock, lampPrice, lightLamp } from '../../meta/lamps';
import type { Haul } from '../../meta/haul';
import { collectPatrol, patrolHours, quickPatrol, type QuickPay } from '../../meta/patrol';
import { openProgressChest } from '../../meta/progressChests';
import { openStageChest } from '../../meta/stageClear';
import { stageNumber } from '../../meta/stages';
import type { SaveData } from '../../meta/save';
import { OfferLog } from '../../net/offers';
import { schedule } from '../../meta/events';
import { eventCard } from './eventCard';
import { CHEST_KINDS, chestBlock, chestsLeft, jadeTargeted, openChest, type ChestKind } from '../../meta/shop';
import type { ItemId } from '../../meta/gear';
import { CARD_W, chestCard, shopSpots } from './shopCards';
import type { TasksView } from './achievePanel';
import { adFreeCard } from './adFreeCard';
import { haulChest, hoursText, lampTitle } from './economyBits';
import type { Live, Tick } from './economyPanels';
import { COLORS } from '../widgets/colors';
import { fit, label } from '../widgets/text';
import type { EconomyHost } from './economyHost';
import { giftRail, patrolRail, tasksRail, type RailDeps } from './economyRails';
import type { Modal, ModalActs } from './economyModals';
import { LOBBY_KIT } from '../lobby/lobbyParts';

// The lobby's economy (docs/live-ops.md "Retention", "Ads and monetization"): the Shop tab's
// chests (and on iOS the ad-free card, adFreeCard.ts), the patrol and daily-task buttons on
// the Play tab's left rail (economyRails.ts), a new player's welcome gift, and their panels
// (economyModals.ts). Holds what is open and whether an ad or a purchase is under way; the save
// changes themselves are pure (meta/shop.ts, meta/patrol.ts, meta/daily.ts) and go back to the
// lobby (economyHost.ts) to store. Each one that went through is reported to analytics: a chest or a quick patrol
// as `buy`, anything paid out as `claim`, every ad-free buy or restore as `iap`.
//
// Rewarded offers are hidden, not shown disabled, when the host has no ad (CrazyGames' rule
// for adblocked players).

const CHEST_TOASTS = { jade: 'shop.noJade', copper: 'gear.noCopper', used: 'shop.tomorrow', full: 'shop.full' } as const satisfies Record<
  string,
  Key
>;

/** What the player is told after an ad-free buy or restore (nothing after a cancel). */
const AD_FREE_TOASTS: Record<'buy' | 'restore', Record<string, Key>> = {
  buy: { owned: 'shop.bought', pending: 'shop.waiting', failed: 'shop.buyFailed' },
  restore: { owned: 'shop.restored', none: 'shop.nothingToRestore', failed: 'shop.storeOffline' },
};

export class EconomyUi {
  private modal: Modal | null = null;
  private haul: Haul | null = null;
  /** Seconds the haul popup has been up, for its pop (haulPanel.ts). */
  private haulAge = 0;
  /** The chest it came out of, opened before it shows (haulCeremony.ts); null for a patrol. */
  private haulChest: string | null = null;
  private adOk = false;
  private playing = false;
  /** An ad-free buy or restore is under way. */
  private buying = false;
  private live: Live[] = [];
  private ticks: Tick[] = [];
  private clock = 0;
  /** The tasks panel's page: today's tasks first, unless only an achievement waits. */
  private tasksView: TasksView = 'daily';
  private achievePage = 0;
  /** This lobby's rewarded offers, each reported once as shown or no-fill. */
  private readonly offers: OfferLog;

  constructor(private readonly host: EconomyHost, adAvailable: Promise<boolean>, private readonly now: () => number = Date.now) {
    this.offers = new OfferLog(host.track);
    void adAvailable.then((ok) => {
      this.adOk = ok;
      this.offers.answer(ok);
      if (ok) host.relayout();
    });
  }

  /** Called at the start of every lobby layout: the live numbers are rebuilt with it. */
  reset(): void {
    this.live = [];
    this.ticks = [];
  }

  update(dt: number): void {
    // a haul paid before its popup's code is there opens from the start once it is
    if (this.haul && LOBBY_KIT.get()) this.haulAge += dt;
    for (const f of this.ticks) f(dt);
    this.clock += dt;
    if (this.clock < 1) return;
    this.clock = 0;
    for (const f of this.live) f();
  }

  /** The Patrol button for the Play tab's left rail (economyRails.ts). */
  patrolRail(): Container {
    return patrolRail(this.rails());
  }

  /** The Tasks button under Patrol, once tasks are open (economyRails.ts). */
  tasksRail(): Container | null {
    return tasksRail(this.rails());
  }

  /** Opens the tasks panel on page `view` (the trial's after a trial run). */
  openTasks(view: TasksView): void {
    this.tasksView = view;
    this.achievePage = 0;
    this.show('tasks');
  }

  /** The welcome or return gift for the right rail (economyRails.ts); null when neither is on. */
  giftRail(): Container | null {
    return giftRail(this.rails());
  }

  private rails(): RailDeps {
    return { host: this.host, now: this.now, live: this.live, show: (m) => this.show(m), openTasks: (v) => this.openTasks(v) };
  }

  /** The event card under the chapter card (eventCard.ts), `w` wide; null while no event shows. */
  eventCard(w: number): Container | null {
    return eventCard(this.host.save(), schedule(), this.now(), w, this.host.icons, {
      open: () => this.show('event'),
      toast: (text) => this.host.toast(text),
    });
  }

  /** Opens a progress chest the runs reached (progressChests.ts) and shows what it paid. */
  progressChest(chapter: number, hard: boolean, index: number): void {
    this.pay(openProgressChest(this.host.save(), chapter, hard, index), 'claim', { what: 'progressChest', chapter, hard, index });
  }

  /** Opens the chest of a chapter's won stage `index` (0 to 4; meta/stageClear.ts) and shows what it paid. */
  stageChest(chapter: number, hard: boolean, index: number): void {
    const opened = openStageChest(this.host.save(), stageNumber(chapter, index + 1), hard);
    this.pay(opened, 'claim', { what: 'stageChest', chapter, hard, index });
  }

  /**
   * The Shop tab, centred on x = 0 from y = 0 down, `room` tall: the chests, then on iOS the
   * ad-free card, sharing the room (so a host with fewer cards shows them bigger, not a bare
   * floor), and the refill countdown under them.
   */
  /** The Shop tab, its top centre at 0,0; `row` lays a landscape frame `frameW` wide out as one row of tall cards. */
  shopTab(room: number, frameW: number, row: boolean): Container {
    const c = new Container();
    c.label = 'list'; // the cards are dealt in as the tab opens (lobbyMotion.ts)
    const kinds = CHEST_KINDS.filter((k) => k !== 'ad' || this.adOk);
    if ((chestsLeft(this.host.save(), this.now(), 'ad') ?? 0) > 0) this.offers.place('lobby_chest');
    const store = this.host.store;
    const at = shopSpots(kinds.length + (store ? 1 : 0), room, frameW, row && !store);
    const deps = { save: this.host.save(), now: this.now(), icons: this.host.icons, playing: this.playing,
      open: (kind: ChestKind) => void this.open(kind) };
    kinds.forEach((kind, i) => {
      const card = chestCard(deps, kind, at.w, at.h, at.row);
      card.position.set(at.at[i].x, at.at[i].y);
      c.addChild(card);
    });
    if (store) {
      const card = adFreeCard(store, this.buying, at.w, at.h, {
        buy: () => void this.adFree('buy', () => store.buy()),
        restore: () => void this.adFree('restore', () => store.restore()),
        toast: (text) => this.host.toast(text),
      });
      card.y = at.at[kinds.length].y;
      c.addChild(card);
    }
    if (at.foot === null) return c;
    const foot = label('', 48, COLORS.text, { stroke: { color: COLORS.outline, width: 8 } });
    foot.y = at.foot;
    const refresh = () => {
      foot.text = t('shop.refill', { time: hoursText(untilNextDay(this.now()) / 3_600_000) });
      fit(foot, CARD_W);
    };
    refresh();
    this.live.push(refresh);
    c.addChild(foot);
    return c;
  }

  /** A haul popup is up: a claim's reward flight waits for its OK. */
  get holding(): boolean {
    return this.haul !== null;
  }

  /** The open panel and the haul over it, or null. */
  /** The open panel's key for the lobby's motion (lobbyMotion.ts); null while none is. */
  get panelKey(): string | null {
    return this.modal && `econ:${this.modal}`;
  }

  overlay(w: number, h: number): Container | null {
    // the panels come with the lobby's later parts (lobbyKit.ts); one asked for before they are there draws once they are
    const kit = this.modal || this.haul ? LOBBY_KIT.now(() => this.host.relayout()) : null;
    if (!kit) return null;
    const c = new Container();
    const panel = this.modal && kit.modalPanel(this.modal, this.acts(), w, h);
    if (panel) c.addChild(panel);
    if (this.haul) {
      const haul = kit.haulPanel(this.haul, this.host.icons, w, h, () => {
        this.haul = null;
        this.host.relayout();
      }, this.haulChest);
      haul.pop(this.haulAge);
      this.ticks.push(() => haul.pop(this.haulAge));
      c.addChild(haul.view);
    }
    return c;
  }

  /** What the open panel reads and calls (economyModals.ts). */
  private acts(): ModalActs {
    return {
      host: this.host,
      now: this.now,
      adOk: this.adOk,
      playing: this.playing,
      offers: this.offers,
      live: this.live,
      ticks: this.ticks,
      tasksView: this.tasksView,
      achievePage: this.achievePage,
      page: (n) => {
        this.achievePage = n;
        this.host.relayout();
      },
      view: (v) => {
        this.tasksView = v;
        this.achievePage = 0;
        this.host.relayout();
      },
      show: (m) => this.show(m),
      claim: (next, events) => this.claim(next, events),
      pay: (r, e, p) => this.pay(r, e, p),
      lamp: () => this.lamp(),
      collect: (double) => void this.collect(double),
      quick: (pay) => void this.quick(pay),
      buyJade: (item) => this.buyJade(item),
    };
  }

  private show(modal: Modal | null): void {
    this.modal = modal;
    this.host.relayout();
  }

  /** Stores a payout and reports it, unless nothing was paid (the save came back as it was). */
  private claim(next: SaveData, events: Record<string, PropValue>[]): void {
    if (next === this.host.save()) return;
    this.host.change(next);
    for (const p of events) this.host.track('claim', p);
  }

  /** A gift code paid (giftCode.ts): its haul shown as any claim's. */
  paidCode(r: { save: SaveData; haul: Haul; id: string }): void {
    this.pay(r, 'claim', { what: 'code', code: r.id });
  }

  /** Lights the next offering lamp: a milestone's dye shows as a haul, a new title as a toast. */
  private lamp(): void {
    const s = this.host.save();
    const r = lightLamp(s);
    if (!r) {
      if (lampBlock(s) === 'copper') this.host.toast(t('gear.noCopper'));
      return;
    }
    const dye = r.dye >= 0 ? BALANCE.dyes.list[r.dye].id : null;
    if (r.dye >= 0) {
      this.haul = { copper: 0, jade: 0, drops: [], dyes: [r.dye] };
      this.haulAge = 0;
      this.haulChest = null;
    }
    this.host.change(r.save);
    this.host.track('buy', { item: 'lamp', n: r.lamp, spent: lampPrice(r.lamp), ...(r.title ? { title: r.title } : {}),
      ...(dye ? { dye } : {}) });
    if (r.title) this.host.toast(t('lamps.newTitle', { title: lampTitle(r.title) }));
  }

  private pay(r: { save: SaveData; haul: Haul } | null, e: 'buy' | 'claim', p: Record<string, PropValue>): void {
    if (!r) return;
    // a buy's price is the jade that went beyond what the haul paid in
    const spent = this.host.save().jade + r.haul.jade - r.save.jade;
    this.haul = r.haul;
    this.haulAge = 0;
    this.haulChest = haulChest(p);
    this.host.change(r.save);
    this.host.track(e, { ...p, ...(e === 'buy' ? { spent } : {}), copper: r.haul.copper, jade: r.haul.jade, drops: r.haul.drops.length });
  }

  /** Plays the rewarded ad with every ad button locked; resolves whether it finished. */
  private async watch(at: OfferPlace): Promise<boolean> {
    if (this.playing) return false;
    this.playing = true;
    this.host.relayout();
    const paid = await this.host.rewarded(at);
    this.playing = false;
    if (!paid) this.host.relayout();
    return paid;
  }

  /** A buy or a restore of the ad-free card; ownership itself comes back through the store, which
   *  redraws the lobby (main.ios.ts). */
  private async adFree(what: 'buy' | 'restore', go: () => Promise<string>): Promise<void> {
    if (this.buying) return;
    this.buying = true;
    this.host.relayout();
    const outcome = await go();
    this.buying = false;
    this.host.relayout();
    this.host.track('iap', { what, item: 'adfree', outcome });
    const toast = AD_FREE_TOASTS[what][outcome];
    if (toast) this.host.toast(t(toast));
  }

  private async collect(double: boolean): Promise<void> {
    if (double && !(await this.watch('patrol_double'))) return;
    const hours = patrolHours(this.host.save(), this.now());
    this.pay(collectPatrol(this.host.save(), this.now(), double), 'claim', { what: 'patrol', hours: Math.round(hours * 10) / 10, double });
  }

  private async quick(pay: QuickPay): Promise<void> {
    if (pay === 'ad' && !(await this.watch('patrol_quick'))) return;
    this.pay(quickPatrol(this.host.save(), this.now(), pay), 'buy', { item: 'patrol', pay });
  }

  private async open(kind: ChestKind): Promise<void> {
    const block = chestBlock(this.host.save(), this.now(), kind);
    if (block) return this.host.toast(t(CHEST_TOASTS[block]));
    // from the chapter 20 clear the jade chest asks which item first
    if (kind === 'jade' && jadeTargeted(this.host.save())) return this.show('pick');
    if (kind === 'ad' && !(await this.watch('lobby_chest'))) return;
    this.pay(openChest(this.host.save(), this.now(), kind), 'buy', { item: 'chest', kind });
  }

  /** A targeted jade chest of `item`: the picker closes, the haul shows. */
  private buyJade(item: ItemId): void {
    this.modal = null;
    const r = openChest(this.host.save(), this.now(), 'jade', Math.random, item);
    if (!r) return this.host.relayout();
    this.pay(r, 'buy', { item: 'chest', kind: 'jade', pick: item });
  }
}
