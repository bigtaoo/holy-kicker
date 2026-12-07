import type { RelicId } from '@hk/engine';
import type { OfferPlace } from '@hk/protocol';
import type { SaveData } from '../../meta/save';
import type { Store } from '../../platform/types';
import type { FetchBoard } from '../challenge/boardPanel';
import type { ChallengeLobby } from '../challenge/challengePanel';
import type { LobbyTrack } from '../economy/lobbyEconomy';
import type { CodeOutcome } from '../panels/giftCode';
import type { SettingsActions } from '../panels/settingsPanel';

// What the lobby (LobbyScreen.ts) asks of the shell.

export interface LobbyActions {
  play(chapter: number): void;
  playArena(): void; chooseArena(): void; // the arena (meta/arena.ts): its run; the card shows it
  selectChapter(chapter: number): void; // a cleared chapter or the first uncleared one, on the card
  /** Switches the shown chapter between its normal and hard mode (open with its three stars). */
  chooseTrack(hard: boolean): void;
  selectRelic(relic: RelicId): void;
  /** The settings panel's reads and changes (settingsPanel.ts), all but closing it. */
  settings: Omit<SettingsActions, 'close'>;
  /** Asks for a gift code and redeems it (giftCode.ts); unset where codes are not offered. */
  redeem?: () => Promise<CodeOutcome>;
  /** Stores a save the lobby changed (a merge, a training node). */
  commit(save: SaveData): void;
  /** Whether a rewarded ad can be offered, and playing one (shop chests, patrol). */
  adAvailable(): Promise<boolean>;
  rewarded(at: OfferPlace): Promise<boolean>;
  /** Fetches a leaderboard; null offline (no Ranks button then). */
  board: FetchBoard | null;
  /** The daily challenge for the tile beside PLAY; null while there is none to show (challengeFlow.ts). */
  challenge: () => ChallengeLobby | null;
  /** The ad-free card's purchase, for the Shop tab; null on every host but iOS. */
  store: Store | null;
  track: LobbyTrack;
}
