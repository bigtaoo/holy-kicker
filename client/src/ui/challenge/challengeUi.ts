import type { Container } from 'pixi.js';
import type { Challenge, TopRun } from '@hk/protocol';
import { t } from '../../i18n';
import type { WeekClaim } from '../../meta/weekly';
import type { BoardUi, FetchBoard } from './boardUi';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import type { DailyView, WeeklyView } from './challengeFlow';
import { LOBBY_KIT } from '../lobby/lobbyParts';
import { railButton } from '../lobby/lobbyRail';
import { spot } from '../layout/spots';

// The challenges in the lobby (docs/live-ops.md "Challenges"): a round button on the Play tab's right rail with the daily's
// time left (or Done; the weekly's when there is no daily), which opens a panel with a tab for
// each. The daily's: its mutator, the rules, the milestones and what they pay, the player's share of the board
// once their run is in (offline, made up on the device: the day's best instead, and no Ranks), the
// streak and what its next day pays, and Play (Practice once the day's run counted) and Ranks. The weekly's:
// ui/challenge/weeklyPage.ts, its board with the top runs to watch. On another engine version than the
// record's, the button says to update and the panel offers no run. A closed week waiting to be paid
// shows its claim card over the lobby. The lobby shows no button while there is no challenge
// (ui/challenge/challengeFlow.ts).
// This is the rail button and the panel's state; the panel (challengePanel.ts) and the claim card
// (weeklyPage.ts) are drawn once the lobby's later parts are there (lobbyKit.ts).

export interface ChallengeLobby {
  daily: DailyView | null;
  weekly: WeeklyView | null;
  /** A closed week's reward ready to claim. */
  claim: WeekClaim | null;
  /** Starts a run of `c` on `chapter`. */
  play(c: Challenge, chapter: number): void;
  /** Fetches a challenge board; null without a name on the boards. */
  board: FetchBoard | null;
  /** Fetches weekly board `board`'s top run and watches it (from pick tick `from`); null without a name on the boards. */
  watch: ((board: string, top: TopRun, name: string, from?: number) => Promise<boolean>) | null;
  /** Pays `claim` into the save. */
  take(claim: WeekClaim): void;
}

export type ChallengeTab = 'daily' | 'weekly';

export class ChallengeUi {
  private open = false;
  private tab: ChallengeTab = 'daily';
  /** The panel opened by itself on the weekly a friend's link named, once a launch. */
  private invited = false;

  constructor(
    /** Read at each layout: the record may come in while the lobby is up. */
    private readonly current: () => ChallengeLobby | null,
    private readonly boards: BoardUi,
    private readonly icons: IconSheet,
    private readonly relayout: () => void,
  ) {}

  /** The button on the Play tab's right rail, or null when there is no challenge to show. */
  rail(): Container | null {
    const lobby = this.current();
    const d = lobby?.daily;
    if (!d) return lobby?.weekly ? this.weeklyRail(lobby.weekly) : null;
    // an open daily (or a weekly not played yet this week) wears a dot, like the tabs with something waiting
    return spot('daily', railButton({
      icon: iconSprite(this.icons, 'daily', 100),
      name: t('challenge.tile'),
      sub: d.state === 'update'
        ? t('challenge.tileUpdate')
        : d.state === 'done'
        ? t('challenge.tileDone')
        : t('challenge.tileOpen', { h: d.hours }),
      lit: d.state === 'open',
      dim: d.state !== 'open',
      dot: d.state === 'open' || (lobby.weekly?.state === 'open' && lobby.weekly.best === 0),
    }, () => this.show(true, 'daily')).view);
  }

  /** The rail button when the weekly is the only challenge: its time left, a dot until played this week. */
  private weeklyRail(wk: WeeklyView): Container {
    const open = wk.state === 'open';
    return railButton({
      icon: iconSprite(this.icons, wk.challenge.loadout!.relic, 100),
      name: t('weekly.tab'),
      sub: open
        ? (wk.days > 0 ? t('weekly.tileOpen', { d: wk.days, h: wk.hours }) : t('challenge.tileOpen', { h: wk.hours }))
        : t('challenge.tileUpdate'),
      lit: open && wk.best === 0,
      dim: !open,
      dot: open && wk.best === 0,
    }, () => this.show(true, 'weekly')).view;
  }

  private show(on: boolean, tab: ChallengeTab = this.tab): void {
    this.open = on;
    this.tab = tab;
    this.relayout();
  }

  overlay(w: number, h: number): Container | null {
    const lobby = this.current();
    if (!lobby) return null;
    const claim = lobby.claim;
    if (!claim && lobby.weekly?.invite && !this.invited) {
      this.invited = true;
      this.open = true;
      this.tab = 'weekly';
    }
    if (!claim && !this.open) return null;
    const kit = LOBBY_KIT.now(this.relayout);
    if (!kit) return null;
    if (claim) return kit.claimCard(w, h, claim, this.icons, () => lobby.take(claim));
    return kit.challengePanel({
      lobby,
      tab: this.tab,
      icons: this.icons,
      boards: this.boards,
      choose: (tab) => this.show(true, tab),
      close: () => this.show(false),
      play: (c, chapter) => {
        this.open = false;
        lobby.play(c, chapter);
      },
    }, w, h);
  }
}
