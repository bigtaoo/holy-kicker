import type { Container } from 'pixi.js';
import { boardId, endlessBoardId, stageBoardId, type BoardReply, type BoardRow, type TopRun } from '@hk/protocol';
import { ARENA } from '@hk/engine/arena';
import { t } from '../../i18n';
import { chapterName } from '../../i18n/chapterName';
import { stagesLive } from '../../meta/stagesLive';
import { THEME } from '../../theme';
import type { IconSheet } from '../hud/buildBar';
import { LOBBY_KIT } from '../lobby/lobbyParts';
import type { WatchTop, WeeklyBoardState } from './weeklyBoard';
import { COLORS } from '../widgets/colors';
import { button } from '../widgets/button';

// The leaderboard (server/README.md): a button on the lobby's chapter card opens the board of
// that chapter and mode, fetched from the backend each time. Each row carries a tag the server
// made from the install and the player's name (ui/challenge/playerName.ts): a portal account's, else a
// dice name read here in the viewer's language; a row without either goes by a dice name made
// from the tag. Offline (no backend) there is no button.
// This is the board's state and its buttons, which the lobby shows; the panel is drawn by
// boardPanel.ts, which comes with the lobby's later parts (lobbyKit.ts).

/**
 * Why the player's latest run is not on the board: still being checked or refused there
 * (BoardReply.own), waiting on the device to go again (`queued`), or the boards are off (`off`).
 */
export type BoardNote = NonNullable<BoardReply['own']> | 'queued' | 'off';
export type NotedBoard = BoardReply & { note?: BoardNote };
export type FetchBoard = (id: string) => Promise<NotedBoard | null>;

/** `r` with the note the player sees under it: the device's own reasons first, then the server's. */
export function noted(r: BoardReply, off: boolean, queued: boolean): NotedBoard {
  const note: BoardNote | undefined = off ? 'off' : queued ? 'queued' : r.own;
  return note ? { ...r, note } : r;
}

/** A board to open: its id, its title and the line under it, and the title's colour. */
export interface BoardView {
  id: string;
  title: string;
  sub: string;
  color: number;
}

export class BoardUi {
  /** The board open, its reply once in ('failed' when the fetch did not work). */
  private open: BoardView | null = null;
  private reply: NotedBoard | 'loading' | 'failed' = 'loading';
  private watch: WatchTop | null = null;
  private weekly: WeeklyBoardState = { chosen: 0, busy: null, failed: null };

  constructor(private readonly fetchBoard: FetchBoard | null, private readonly relayout: () => void,
    private readonly icons: IconSheet = new Map()) {}

  /** The button that opens chapter `chapter`'s board (`stages`: the clear times of its last stage), or null offline. */
  button(chapter: number, hard: boolean, stages = false): Container | null {
    if (!this.fetchBoard) return null;
    const name = chapterName(chapter);
    const view = { id: (stages ? stageBoardId : boardId)(chapter, hard, THEME), title: t('board.title', { n: chapter, name }),
      sub: hard ? t('lobby.hard') : t('lobby.normal'), color: hard ? COLORS.danger : COLORS.text };
    return button(t('board.button'), 200, 80, () => this.show(view), { fill: COLORS.panelLocked, size: 48 });
  }

  /** The button that opens the arena's board (the endless yard's, once the button plays that), or null offline. */
  arenaButton(): Container | null {
    if (!this.fetchBoard) return null;
    const view = { id: stagesLive() ? endlessBoardId(THEME) : boardId(ARENA.chapter, false, THEME, true), title: t('arena.title'), sub: '',
      color: COLORS.jade };
    return button(t('board.button'), 200, 80, () => this.show(view), { fill: COLORS.panelLocked, size: 48 });
  }

  /**
   * Opens `view`'s board, fetched with `fetchBoard` (the challenge boards come through here with their own
   * fetch; a weekly's with `watch`).
   */
  show(view: BoardView, fetchBoard = this.fetchBoard, watch: WatchTop | null = null): void {
    if (!fetchBoard) return;
    this.open = view;
    this.reply = 'loading';
    this.watch = watch;
    this.weekly = { chosen: 0, busy: null, failed: null };
    this.relayout();
    void fetchBoard(view.id).then((r) => {
      // a later open, or a close, wins
      if (this.open !== view) return;
      this.reply = r ?? 'failed';
      this.relayout();
    });
  }

  overlay(w: number, h: number): Container | null {
    const open = this.open;
    if (!open) return null;
    const kit = LOBBY_KIT.now(this.relayout);
    if (!kit) return null;
    return kit.boardPanel({
      view: open,
      reply: this.reply,
      watching: this.watch !== null,
      weekly: this.weekly,
      icons: this.icons,
      choose: (i) => {
        this.weekly.chosen = i;
        this.relayout();
      },
      watchTop: (row, top, from) => this.watchTop(row, top, from),
      close: () => {
        this.open = null;
        this.relayout();
      },
    }, w, h);
  }

  /** Fetches a top run's replay and watches it; the button says so while it loads, or that it failed. */
  private async watchTop(row: BoardRow, top: TopRun, from?: number): Promise<boolean> {
    const watch = this.watch;
    if (!watch || this.weekly.busy) return false;
    this.weekly = { ...this.weekly, busy: top.tag, failed: null };
    this.relayout();
    const ok = await watch(row, top, from);
    this.weekly = { ...this.weekly, busy: null, failed: ok ? null : top.tag };
    if (ok) this.open = null;
    this.relayout();
    return ok;
  }
}
