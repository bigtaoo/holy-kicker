import type { OfferPlace, PropValue } from '@hk/protocol';
import type { SaveData } from '../../meta/save';
import type { Store } from '../../platform/types';
import type { IconSheet } from '../hud/buildBar';
import type { PatrolLook } from './economyPanels';

// What the lobby's economy (lobbyEconomy.ts) asks of the lobby that holds it.

export interface EconomyHost {
  save(): SaveData;
  change(save: SaveData): void;
  relayout(): void;
  toast(text: string): void;
  /** Plays the rewarded ad offered at `at`; resolves whether it finished. */
  rewarded(at: OfferPlace): Promise<boolean>;
  /** The icon sheet, with the chests as chest_free, chest_ad, chest_jade and (the copper one) chest. */
  icons: IconSheet;
  /** What the patrol panel's scene is drawn with. */
  patrolLook(): PatrolLook;
  /** The ad-free card's purchase; null on every host but iOS. */
  store: Store | null;
  track: LobbyTrack;
  /** Starts this season's trial run (meta/trial.ts). */
  playTrial(): void;
}

/** Reports a lobby purchase, payout or rewarded offer to analytics (Backend.track). */
export type LobbyTrack = (e: 'buy' | 'claim' | 'iap' | 'offer', p: Record<string, PropValue>) => void;
