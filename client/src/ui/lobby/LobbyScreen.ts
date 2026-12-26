import { Container, Graphics, type Renderer, type Texture } from 'pixi.js';
import { rollDice } from '@hk/protocol';
import { t } from '../../i18n';
import { earnedSutras, tabLock, type Lock, type Tab } from '../../meta/progress';
import type { SaveData } from '../../meta/save';
import type { EvolveId } from '../../meta/codex';
import type { Tag } from '@hk/engine';
import { merge, mergeAll, type ItemId, type Tier } from '../../meta/gear';
import { train } from '../../meta/training';
import type { IconSheet } from '../hud/buildBar';
import type { CodexView, FoesView } from './foesTab';
import { codexEntries } from '../../meta/codex';
import { EconomyUi } from '../economy/lobbyEconomy';
import type { CodeOutcome } from '../panels/giftCode';
import type { PatrolLook } from '../economy/economyPanels';
import type { GearActions, GearOpen } from '../gear/gearTab';
import { inscribe } from '../../meta/inscriptions';
import type { MergeView } from '../gear/MergeView';
import { hintArrow, tabBar, topBar } from './lobbyBars';
import { lobbyScenery } from './lobbyScenery';
import { LobbyMotion } from './lobbyMotion';
import { LobbyToast } from './lobbyToast';
import { RewardFlight } from './rewardFlightView';
import { hintTab, nextStep } from './lobbyHint';
import { figureFeet, isWide, playY, TAB_H, TOP_H } from './lobbyLayout';
import { LobbyDrift, LobbyFigure } from './lobbyStage';
import type { PlayButton } from './lobbyPlay';
import { playTab } from './lobbyPlayTab';
import type { SettingsPage } from '../panels/settingsPanel';
import { TechniqueUi } from './techniqueRow';
import type { Sheet } from './lobbySheets';
import { LOBBY_KIT, type LobbyKit } from './lobbyParts';
import { DyeSheet } from './dyeSheet';
import type { PlayerName } from '../challenge/playerName';
import type { Screen, UiFrame } from '../layout/uiLayout';
import { BoardUi } from '../challenge/boardUi';
import { ChallengeUi } from '../challenge/challengeUi';
import { consentCard, watched } from '../panels/privacyUi';
import { redrawn, reminderCard } from '../shell/reminders';
import { COLORS } from '../widgets/colors';
import { oneDot } from '../widgets/badges';
import type { LobbyActions } from './lobbyActions';

// The lobby (docs/design.md "Lobby layout"): top bar, the chapter card with its progress
// chests, the monk on stage with the relic to play with at his feet and PLAY under them, round
// buttons down both sides (patrol, tasks, the challenge, the gift), and five bottom tabs. Gear merges,
// training and the economy (lobbyEconomy.ts: shop, patrol, tasks) are pure save changes made here and handed
// to the shell to store.

export type { LobbyActions } from './lobbyActions';

/** The gap between the top bar and a menu tab's title. */
const MENU_TOP = 40;
/** The monk's height on the Gear tab before the Play tab has drawn him. */
const FIGURE_H = 440;
/** A Train tap this soon after a node was bought is the same thumb's second tap. */
const TRAIN_GAP_MS = 400;

function lockText(lock: Lock): string {
  if (lock.kind === 'firstRun') return t('tab.unlockFirstRun');
  if (lock.kind === 'level') return t('tab.unlockLevel', { level: lock.level });
  return t('tab.unlockChapter', { n: lock.n });
}

export class LobbyScreen implements Screen {
  readonly view = new Container();
  private tab: Tab = 'play';
  private settingsOpen = false;
  private accountOpen = false; // settings' second panel
  private settingsPage: SettingsPage | null = null; // or its controls, accessibility or credits page
  private sheet: Sheet | null = null; // the monk panel, a dye shop or the form panel
  /** The dye shop's monk, pick and preview rig (dyeSheet.ts); null without one (the corgi build). */
  private readonly dyes: DyeSheet | null;
  /** The Codex entry shown in detail. */
  private codexPick: EvolveId | null = null;
  /** The Codex's view, and the Enemies view's page and pick (foesTab.ts). */
  private codexView: CodexView = 'evolutions';
  private foesView: FoesView = { page: 0, pick: null };
  /** The Synergies view's tag shown in detail (synergyTab.ts). */
  private tagPick: Tag = 'fire';
  /** The gear slot open in detail, the training node shown, the merge effect playing. */
  private gearOpen: GearOpen | null = null;
  private trainPick: number | null = null;
  /** When the last node was bought: a double tap's second tap lands on the next node's button, its price unseen. */
  private trainedAt = -Infinity;
  private merging: MergeView | null = null;
  private frame: UiFrame | null = null;
  private readonly flight: RewardFlight;
  private readonly toasts = new LobbyToast();
  private readonly motion = new LobbyMotion();
  private readonly econ: EconomyUi;
  private readonly boards: BoardUi;
  private readonly challenge: ChallengeUi;
  private readonly techniques = new TechniqueUi({ save: () => this.save, change: (s) => this.change(s), relayout: () => this.relayout(),
    icons: () => this.icons });
  private hint: Container | null = null;
  /** No panel, card or first-steps arrow is up: a prompt from outside may show (ui/panels/updatePrompt.ts). */
  idle = false;
  /** The monk in the courtyard (Play tab) and the specks drifting over it. */
  private figure: LobbyFigure | null = null;
  private play: PlayButton | null = null;
  private drift: LobbyDrift | null = null;
  private figureRig: unknown = null;
  /** How tall the Play tab last drew the monk; Gear draws him the same so he holds still between them. */
  private figureH = FIGURE_H;
  private clock = 0;

  constructor(
    private save: SaveData,
    /** The player's name (ui/challenge/playerName.ts). */
    private readonly names: PlayerName,
    private readonly actions: LobbyActions,
    private readonly icons: IconSheet,
    private readonly renderer: Renderer,
    /** Null if it failed to load: the plain background shows. */
    private readonly backdrop: Texture | null,
    /** What the patrol panel's scene is drawn with (the chosen monk's rig). */
    private readonly patrolLook: () => PatrolLook,
  ) {
    const ads = actions.adAvailable();
    this.flight = new RewardFlight(icons);
    this.econ = new EconomyUi({
      save: () => this.save,
      change: (s) => {
        this.flight.paid(this.save, s);
        this.change(s);
        this.relayout();
      },
      relayout: () => this.relayout(),
      toast: (text) => this.showToast(text),
      rewarded: (at) => actions.rewarded(at),
      icons: this.icons,
      patrolLook,
      store: actions.store,
      track: actions.track,
      playTrial: () => actions.playTrial(),
    }, ads);
    this.boards = new BoardUi(actions.board, () => this.relayout(), icons);
    this.dyes = actions.dyeLook && new DyeSheet(actions.dyeLook, () => this.relayout());
    this.challenge = new ChallengeUi(actions.challenge, this.boards, icons, () => this.relayout());
  }

  layout(f: UiFrame): void {
    this.frame = f;
    // the merge effect lives across relayouts
    if (this.merging) this.view.removeChild(this.merging.view);
    this.motion.before();
    this.view.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.view.position.set(f.x, f.y);
    this.view.scale.set(f.scale);
    this.econ.reset();
    // the menu tabs and panels come in a chunk of their own (lobbyKit.ts), fetched as the lobby first draws;
    // one shown before it is there draws once it is
    const needsKit = (this.tab !== 'play' && this.tab !== 'shop') || this.settingsOpen || this.sheet !== null;
    const kit = LOBBY_KIT.now(() => {
      if (needsKit) this.relayout();
    });
    const scene = lobbyScenery(f, this.tab, this.save.chapter, this.renderer, this.backdrop);
    this.view.addChild(new Graphics().rect(0, -f.h, f.w, 3 * f.h).fill(COLORS.bg), scene);
    this.figure = null;
    this.play = null;
    // the specks drift over the painted stage only (Play, Gear); on the menu tabs they were stray dots
    this.drift = this.tab === 'play' || this.tab === 'gear' ? new LobbyDrift(f.w, f.h - TOP_H - TAB_H, this.save.cleared) : null;
    if (this.drift) this.view.addChild(this.drift.view).y = TOP_H;
    // a portal account names the player and a guest on its host has none; everyone else gets a
    // die to roll a new name with
    const reroll = !this.names.rolls() ? null : () => {
      this.change({ ...this.save, dice: rollDice(Math.random) });
      this.relayout();
    };
    const bar = this.view.addChild(topBar(f.w, this.save, this.names.shown(this.save), this.icons, {
      reroll,
      monks: () => {
        this.sheet = 'monks';
        this.relayout();
      },
      settings: () => {
        this.settingsOpen = true;
        this.accountOpen = false;
        this.relayout();
      },
    }));
    // the menu tabs hang from a fixed line under the top bar, so switching tabs does not move the titles
    const top = TOP_H + MENU_TOP;
    if (this.tab === 'play') this.playTab(f.w, f.h);
    else if (this.tab === 'shop') this.shopTab(f.w, f.h, top);
    else if (!kit) {
      // drawn once the kit is there
    } else if (this.tab === 'codex') this.codexTab(kit, f.w, f.h, top);
    else if (this.tab === 'gear') this.gearTab(kit, f.w, f.h, top);
    else this.trainTab(kit, f, top);
    // a new player's next step before chapter 1 is cleared: an arrow bobbing over its tab (lobbyHint.ts)
    const hint = hintTab(this.save, Date.now(), this.tab);
    const tabs = this.view.addChild(tabBar(f.w, f.h, this.save, this.tab, this.icons, {
      locked: (lock) => this.showToast(lockText(lock)),
      select: (tab, save) => {
        if (save !== this.save) this.change(save);
        this.tab = tab;
        this.gearOpen = null;
        this.relayout();
      },
    }, nextStep(this.save, Date.now())));
    // one red dot (something new) at a time: the hinted tab's, else this tab's, the tab bar's, the monk's; badges always show
    const content = this.view.children.slice(this.view.getChildIndex(bar) + 1, this.view.getChildIndex(tabs));
    oneDot(hint ? [tabs, ...content, bar] : [...content, tabs, bar]);
    this.hint = hint ? hintArrow(f.w, f.h, hint) : null;
    if (this.hint) this.view.addChild(this.hint);
    // the consent card waits at the foot of the lobby, under every panel, until it is answered
    const privacy = watched(this.actions.settings.privacy, () => this.relayout());
    const reminders = this.actions.settings.reminders && redrawn(this.actions.settings.reminders, () => this.relayout());
    if (privacy?.asking()) this.view.addChild(consentCard(f.w, f.h - TAB_H - 200, privacy));
    else if (reminders?.offering()) this.view.addChild(reminderCard(f.w, f.h - TAB_H - 200, reminders));
    if (this.tab === 'gear' && this.gearOpen && kit)
      this.view.addChild(this.motion.panel('gear', kit.gearOverlay(this.save, this.gearOpen, this.icons, f.w, f.h, this.gearActions())));
    const overlay = this.econ.overlay(f.w, f.h);
    if (overlay) this.view.addChild(this.motion.panel(this.econ.panelKey, overlay, overlay.children[0]));
    const daily = this.tab === 'play' ? this.challenge.overlay(f.w, f.h) : null;
    if (daily) this.view.addChild(this.motion.panel('daily', daily));
    const technique = this.tab === 'play' ? this.techniques.overlay(f.w, f.h) : null;
    if (technique) this.view.addChild(this.motion.panel('technique', technique));
    const board = this.boards.overlay(f.w, f.h);
    if (board) this.view.addChild(this.motion.panel('board', board));
    if (this.settingsOpen && kit) {
      // its account page is a panel of its own, so going there and back pops like opening one
      this.view.addChild(
        this.motion.panel(this.accountOpen ? 'account' : this.settingsPage ?? 'settings',
          kit.lobbySettings(f.w, f.h, this.actions.settings, privacy, reminders, {
            accountOpen: this.accountOpen,
            openAccount: (open) => {
              this.accountOpen = open;
              this.relayout();
            },
            page: this.settingsPage,
            openPage: (page) => {
              this.settingsPage = page;
              this.relayout();
            },
            close: () => {
              this.settingsOpen = this.accountOpen = false;
              this.settingsPage = null;
              this.relayout();
            },
            relayout: () => this.relayout(),
            toast: (text) => this.showToast(text),
            redeem: this.actions.redeem && (() => void this.actions.redeem!().then((out) => this.redeemed(out))),
          })),
      );
    }
    if (this.sheet && kit) this.view.addChild(this.motion.panel(this.sheet, this.sheetPanel(kit, this.sheet, f)));
    if (this.merging) this.view.addChild(this.merging.view);
    this.motion.after(this.view, { f, scene, tabs, content, tab: this.tab,
      purse: { bar, copper: this.save.copper, jade: this.save.jade, flying: (k) => this.flight.flying(k) } });
    this.flight.attach(this.view, bar, f);
    this.toasts.restore(this.view, f);
    this.idle = !nextStep(this.save, Date.now()) && !privacy?.asking() && !reminders?.offering() && !(this.tab === 'gear' && this.gearOpen)
      && !overlay && !daily && !technique && !board && !this.settingsOpen && !this.sheet && !this.merging;
  }

  /** The monk or form panel over the lobby (lobbySheets.ts); a change redraws it. */
  private sheetPanel(kit: LobbyKit, sheet: Sheet, f: UiFrame): Container {
    const redraw = (save: SaveData) => {
      this.change(save);
      this.relayout();
    };
    return kit.lobbySheet(sheet, f, {
      save: this.save,
      icons: this.icons,
      change: redraw,
      toast: (text) => this.showToast(text),
      track: this.actions.track,
      dyes: this.dyes,
      open: (next) => {
        this.sheet = next;
        this.relayout();
      },
      close: () => {
        this.sheet = null;
        this.dyes?.close();
        this.relayout();
      },
    });
  }

  update(dt: number): void {
    this.merging?.update(dt);
    this.econ.update(dt);
    this.flight.update(dt, this.econ.holding);
    this.clock += dt;
    if (this.hint && !this.hint.destroyed) this.hint.pivot.y = -Math.abs(Math.sin(this.clock * 4)) * 24;
    if (this.view.destroyed) return;
    this.drift?.update(dt);
    this.figure?.update(dt);
    this.play?.update(dt);
    if (this.sheet === 'dyes') this.dyes?.update(dt);
    // the chosen monk's rig loads after the first lobby is up: he steps in once it is there
    if (this.figure && this.patrolLook().rig !== this.figureRig) this.relayout();
  }

  destroy(): void {
    this.toasts.destroy();
    this.merging?.destroy();
    this.dyes?.close();
    this.view.destroy({ children: true });
  }

  private change(save: SaveData): void {
    this.save = save;
    this.actions.commit(save);
  }

  private gearActions(): GearActions {
    return {
      open: (slot) => {
        this.gearOpen = slot;
        this.relayout();
      },
      close: () => {
        this.gearOpen = null;
        this.relayout();
      },
      inscribe: (i, id) => this.change(inscribe(this.save, i, id)),
      merge: (item: ItemId, tier: Tier) => {
        this.change(merge(this.save, item, tier));
        this.playMerge({ item, tier: (tier + 1) as Tier });
      },
      mergeAll: () => {
        const { save, done } = mergeAll(this.save);
        if (done.length === 0) return;
        this.change(save);
        const best = done.reduce((a, b) => (b.tier >= a.tier ? b : a));
        this.playMerge({ ...best, all: done });
      },
      toast: (text) => this.showToast(text),
    };
  }

  private playMerge(show: ConstructorParameters<typeof MergeView>[4]): void {
    const kit = LOBBY_KIT.get();
    if (!this.frame || !kit) return;
    this.merging?.destroy();
    this.merging = new kit.MergeView(this.renderer, this.icons, this.frame.w, this.frame.h, show, () => {
      this.merging?.destroy();
      this.merging = null;
      this.relayout();
    });
    this.relayout();
  }

  private gearTab(kit: LobbyKit, w: number, h: number, top: number): void {
    // the chosen monk stands among his gear: the Play tab's figure, updated and swapped like it
    const look = this.patrolLook();
    this.figureRig = look.rig;
    // a landscape Play tab's monk stands taller than the gear around him leaves room for
    this.figure = new LobbyFigure(look.rig, Math.min(this.figureH, FIGURE_H));
    const stand = { hero: this.figure.view, feet: figureFeet(h) - top, button: playY(h) - top };
    const tab = kit.gearTab(this.save, this.icons, this.gearActions(), h - TAB_H - top, stand, isWide(w, h));
    tab.position.set(w / 2, top);
    this.view.addChild(tab);
  }

  private trainTab(kit: LobbyKit, f: UiFrame, top: number): void {
    const tab = kit.trainTab(this.save, this.icons, this.trainPick, { train: () => {
      const now = Date.now();
      if (now - this.trainedAt < TRAIN_GAP_MS) return;
      const next = train(this.save);
      if (next !== this.save) {
        this.trainedAt = now;
        this.actions.track('buy', { item: 'train', node: next.trained, spent: this.save.copper - next.copper });
      }
      this.change(next);
      this.trainPick = null;
      this.relayout();
    },
      pick: (n) => {
        this.trainPick = n;
        this.relayout();
      }, toast: (text) => this.showToast(text) }, { room: f.h - TAB_H - top, frameW: f.w, wide: isWide(f.w, f.h) });
    tab.position.set(f.w / 2, top);
    this.view.addChild(tab);
  }

  /** Opens on the settings panel (the lobby is rebuilt after a language change). */
  openSettings(): void {
    this.settingsOpen = true;
  }

  get shownTab(): Tab {
    return this.tab;
  }

  /** Opens the tasks panel on the season trial's page (after a trial run). */
  openTrial(): void {
    this.econ.openTasks('trial');
  }

  /** Opens on `tab` (the results' next step), unless it is still locked. */
  openTab(tab: Tab): void {
    if (!tabLock(this.save, tab)) this.tab = tab;
  }

  /** Draws the lobby again where it stands: same tab, panels and toast. */
  relayout(): void {
    // an ad can finish after the lobby is gone
    if (this.frame && !this.view.destroyed) this.layout(this.frame);
  }

  private readonly stagePick: { picked: number | null } = { picked: null };

  private playTab(w: number, h: number): void {
    const tab = playTab(this.view, w, h, {
      save: this.save,
      icons: this.icons,
      actions: this.actions,
      boards: this.boards,
      challenge: this.challenge,
      econ: this.econ,
      techniques: this.techniques,
      patrolLook: () => this.patrolLook(),
      toast: (text) => this.showToast(text),
      relayout: () => this.relayout(),
      stage: this.stagePick,
      forms: () => {
        this.sheet = 'forms';
        this.relayout();
      },
    });
    ({ figure: this.figure, figureRig: this.figureRig, figureH: this.figureH, play: this.play } = tab);
  }

  private codexTab(kit: LobbyKit, w: number, h: number, top: number): void {
    const [room, wide, sutras] = [h - TAB_H - top - 20, isWide(w, h), earnedSutras(this.save)];
    const evolved = { n: this.save.codex.length, total: codexEntries(this.save.codex, sutras).length };
    const head = kit.codexSwitch(this.codexView, evolved, this.save.foes.length, kit.codexWidth(wide), (v) => {
      this.codexView = v;
      this.relayout();
    });
    const tab = this.codexView === 'synergies'
      ? kit.synergyTab(head, this.icons, this.tagPick, (tag) => {
        this.tagPick = tag;
        this.relayout();
      }, wide)
      : this.codexView === 'enemies'
      ? kit.foesTab(this.save.foes, head, this.foesView, (v) => {
        this.foesView = v;
        this.relayout();
      }, room, wide)
      : kit.codexTab(this.save.codex, sutras, this.icons, this.codexPick, (id) => {
        this.codexPick = id;
        this.relayout();
      }, room, wide, this.techniques.codexStart(), head);
    tab.position.set(w / 2, top);
    this.view.addChild(tab);
  }

  private shopTab(w: number, h: number, top: number): void {
    const tab = this.econ.shopTab(h - TAB_H - top - 30, w, isWide(w, h));
    tab.position.set(w / 2, top);
    this.view.addChild(tab);
  }

  /** A gift code's answer: a refusal in a toast; a payment closes settings and shows its haul. */
  private redeemed(out: CodeOutcome): void {
    if (out === null) return;
    if (typeof out === 'string') return this.showToast(out);
    this.settingsOpen = this.accountOpen = false;
    this.econ.paidCode(out);
  }

  private showToast(text: string, ms = 1800): void {
    if (this.frame) this.toasts.show(this.view, this.frame, text, ms);
  }
}
