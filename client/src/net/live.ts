import { liveAnswer, type LiveEvent } from '@hk/protocol';
import type { KeyValueStore } from '../meta/saveStore';

// The operator's event schedule (GET /v1/live, docs/live-ops.md "Events"), kept on the device as
// `hk.live` so a start without the network still knows what the server last said; meta/events.ts
// lays it over the schedule the build ships. Offline hosts never fetch it and keep the shipped one.

export const LIVE_KEY = 'hk.live';

/** The schedule the server last sent, or null for none (or a stored one that no longer reads). */
export function cachedLive(store: KeyValueStore): LiveEvent[] | null {
  try {
    return liveAnswer(JSON.parse(store.getItem(LIVE_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

/** Asks the server for its schedule and keeps it; the kept one when the server does not answer. */
export async function refreshLive(fetchLive: () => Promise<LiveEvent[] | null>, store: KeyValueStore): Promise<LiveEvent[] | null> {
  const fresh = await fetchLive().catch(() => null);
  if (!fresh) return cachedLive(store);
  store.setItem(LIVE_KEY, JSON.stringify({ events: fresh }));
  return fresh;
}
