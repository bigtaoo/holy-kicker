import type { MonkId, RelicId } from '@hk/engine';
import type { OfferPlace } from '@hk/protocol';
import type { TaoAsset } from '../../game/tao/TaoActor';
import type { SaveData } from '../../meta/save';
import type { Store } from '../../platform/types';
import type { FetchBoard } from '../challenge/boardUi';
import type { ChallengeLobby } from '../challenge/challengeUi';
import type { LobbyTrack } from '../economy/economyHost';
import type { CodeOutcome } from '../panels/giftCode';
import type { SettingsActions } from '../panels/settingsPanel';

// What the lobby (LobbyScreen.ts) asks of the shell.

export interface LobbyActions {
  play(chapter: number): void;
  /** Stage 1 to 5 of a chapter in the yards (meta/stagesLive.ts). */
  playStage(chapter: number, stage: number, hard: boolean): void;
  playArena(): void;
  chooseArena(): void; // the arena (meta/arena.ts): its run; the card shows it
  /** This season's trial run (meta/trial.ts), from the tasks panel's Trial page. */
  playTrial(): void;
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
  /** The dye shop's preview rigs; null where there is no dye shop (the corgi build). */
  dyeLook: DyeLook | null;
}

/**
 * Monk `monk` in dye `dye` (a dye id, null for his own colours) for the dye shop's preview, his art loaded
 * first (game/dyedRig.ts previewRig); `free` lets it go.
 */
export interface DyeLook {
  rig(monk: MonkId, dye: string | null): Promise<TaoAsset>;
  free(monk: MonkId, rig: TaoAsset): void;
}
