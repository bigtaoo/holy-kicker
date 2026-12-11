import { RUN_KEY } from '../meta/resume';
import type { KeyValueStore, SaveStore } from '../meta/saveStore';
import { SENT_KEY } from '../ui/challenge/playerName';
import { STASH_KEY } from './anomalyStash';
import { INSTALL_KEY, type Backend } from './backend';
import { CLOUD_GC_KEY, CLOUD_KEY, type CloudSync } from './cloudSync';

// "Delete my data" in Settings › Account & data (ui/panels/accountPanel.ts, after two confirmations):
// the server deletes what it holds of the install (server/src/forget.ts: events, scores, name,
// reports, collected replays, gift code claims) and the cloud slot, then the device forgets the
// player too and the game starts afresh, as on a new install. The cloud sync stops first, so no
// pass makes the slot again or writes the old save back; nothing leaves the device from the moment
// the request goes (Backend.forget). When the server does not answer, nothing is deleted anywhere
// and the game goes on as before.

/**
 * What the device keeps of the player, blanked (a blank reads as none everywhere, and the iOS store's
 * native copy takes a blank too where a removal would bring the copy back): a run in progress, the
 * install id, the stalls waiting to be reported, the cloud slot's code and its Game Center player,
 * the name last sent. The save and its copies go through the save store (SaveStore.forget), the
 * board runs waiting through the backend. The settings (language, sound, the privacy answer) and an
 * ad-free purchase stay: they are the device's, not the player's record.
 */
export const PLAYER_KEYS = [RUN_KEY, INSTALL_KEY, STASH_KEY, CLOUD_KEY, CLOUD_GC_KEY, SENT_KEY] as const;

/** The game reloads this long after the wipe, so a host whose storage writes behind (Playgama's Bridge) has written the blanks (ms). */
export const FORGET_SETTLE_MS = 1500;

export interface ForgetHost {
  net: Pick<Backend, 'forget'>;
  /** The cloud save, where the host has one. */
  cloud: Pick<CloudSync, 'halt' | 'code'> | null;
  store: Pick<SaveStore, 'forget'>;
  kv: KeyValueStore;
  /** Starts the game afresh (the page reloads). */
  restart(): void;
  later?: (fn: () => void, ms: number) => void;
}

/** Deletes the player's data on the server and the device; false, with nothing deleted, when the server did not answer. */
export async function forgetMe(h: ForgetHost): Promise<boolean> {
  await h.cloud?.halt();
  if (!(await h.net.forget(h.cloud?.code() ?? null))) {
    void h.cloud?.halt(false);
    return false;
  }
  h.store.forget();
  for (const key of PLAYER_KEYS) h.kv.setItem(key, '');
  (h.later ?? setTimeout)(() => h.restart(), FORGET_SETTLE_MS);
  return true;
}
