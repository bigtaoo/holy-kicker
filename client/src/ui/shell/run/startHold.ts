// What a run waits for before it plays (RunWatch's `hold`): a first run, or one back from a revive's ad, stands
// still on the move hint while the player cannot reach the game or has not come to it yet.
import type { DragStick } from '../../../game/dragStick';
import type { Platform } from '../../../platform/types';

/**
 * Whether the player has reached a run just started; null where a run never waits. A desktop: the keys reach the
 * game, or a mouse that steers has moved over it (which a portal's iframe sees before any click). A touch device
 * under a portal that covers the game with a page of its own as it opens (Platform.covered): a finger put down since
 * this run began, one that tapped at the loading screen being no sign that the portal's page is gone.
 */
export function startReach(platform: Platform, stick: Pick<DragStick, 'presses' | 'taps'>, desktop: boolean): (() => boolean) | null {
  if (desktop) return platform.keysReach ? () => platform.keysReach!() || !!platform.hover?.read() : null;
  if (!platform.covered) return null;
  const { presses, taps } = stick;
  // a tablet's keyboard or a pad plays too
  return () => stick.presses !== presses || stick.taps !== taps || !!platform.input && (platform.input.keyUsed || platform.input.padUsed);
}
