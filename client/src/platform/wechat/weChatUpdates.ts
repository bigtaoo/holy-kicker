import type { AppUpdates, UpdateOffer } from '../types';

// A released mini-game's own update (docs/platforms.md "WeChat updates"): WeChat checks
// for a newer version at each cold start and downloads it by itself, then takes it only at the next
// cold start. Here the lobby's update panel (ui/panels/updatePrompt.ts, as for the iOS app's hot
// updates) offers it as soon as it is downloaded, and Update restarts the game into it at once.
// A preview or a trial build never hears of one.

/** How long a check waits for WeChat's answer before saying there is none (it asks again later). */
const UPDATE_WAIT_MS = 60_000;

export function weChatUpdates(manager: WxUpdateManager | undefined, wait = UPDATE_WAIT_MS): AppUpdates | undefined {
  if (!manager) return undefined;
  let answer: 'ready' | 'none' | null = null;
  const waiting = new Set<() => void>();
  const settle = (a: 'ready' | 'none') => {
    // a download that fails after one was ready changes nothing
    answer ??= a;
    for (const wake of waiting) wake();
    waiting.clear();
  };
  manager.onCheckForUpdate((r) => !r.hasUpdate && settle('none'));
  manager.onUpdateReady(() => settle('ready'));
  manager.onUpdateFailed(() => settle('none'));
  // WeChat names no version; the panel then shows none
  const offer: UpdateOffer = {
    version: '',
    install: async (progress) => {
      progress(1);
      manager.applyUpdate();
    },
  };
  return {
    check: () =>
      new Promise((resolve) => {
        const reply = () => resolve(answer === 'ready' ? offer : null);
        if (answer) return reply();
        waiting.add(reply);
        setTimeout(() => {
          if (waiting.delete(reply)) resolve(null);
        }, wait);
      }),
  };
}
