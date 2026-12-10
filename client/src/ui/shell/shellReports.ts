import type { PacedAds } from '../../platform/adPacing';
import type { Platform } from '../../platform/types';
import type { Backend } from '../../net/backend';
import { runLeave } from '../../net/leaveProps';
import type { OfferPlace, PropValue } from '@hk/protocol';
import { LobbyScreen } from '../lobby/LobbyScreen';
import type { Screen } from '../layout/uiLayout';
import { TitleScreen } from '../title/TitleScreen';
import type { RunFlow } from './run/runFlow';

// What the shell (Shell.ts) tells analytics about where the player is: the place a `leave` or an
// `anomaly` names, a `leave`'s props, and the rewarded ads it plays.

/** Where the player is, as `leave` and `anomaly` name it. */
export type Place = 'lobby' | 'results' | 'run' | 'title' | 'other';

/** The place of `screen`, over the run in play when `runs` has one. */
export function placeOf(screen: Screen | null, runs: RunFlow | null): Place {
  if (screen instanceof LobbyScreen) return 'lobby';
  if (screen instanceof TitleScreen) return 'title';
  if (screen?.results) return 'results';
  return runs?.game ? 'run' : 'other';
}

/** Where the player is as the game goes to the background (`place`), and for how long (`secs`) it was on screen. */
export function leaveProps(place: Place, secs: number, screen: Screen | null, runs: RunFlow | null,
  platform: Platform): Record<string, PropValue> {
  if (place === 'run' && runs?.game)
    return { place, secs,
      ...runLeave(runs.game.engine.state, runs.chapter, runs.kills, runs.watch?.tutorial?.step ?? null, platform.attention?.()) };
  if (screen instanceof LobbyScreen) return { place, secs, tab: screen.shownTab };
  return { place, secs };
}

/**
 * A rewarded ad, counted when it paid (`at` says where it was offered), and the offer as taken or failed. A
 * host that throws paid nothing: the screen waiting on it must get its answer.
 */
export async function rewardedAd(ads: PacedAds, net: Backend, at: OfferPlace): Promise<boolean> {
  const paid = await ads.rewarded().catch(() => false);
  if (paid) net.track('ad', ads.adFree() ? { at, free: true } : { at });
  net.track('offer', { at, outcome: paid ? 'taken' : 'failed' });
  return paid;
}
