// What a run waits for before it plays (RunWatch's `hold`): a first run, or one back from a revive's ad, stands
// still on the move hint while the player cannot reach the game or has not come to it yet.
import type { DragStick } from '../../../game/dragStick';
import type { Platform } from '../../../platform/types';

/**
 * Whether the player has reached a run just started; null where a run never waits. A desktop: the keys reach the
 * game, or a mouse that steers has moved over it (which a portal's iframe sees before any click). Under a portal that
 * covers the game with a page of its own as it opens (Platform.covered) any device also waits for a sign of the
 * player since this run began: a tap at the loading screen does not say that the portal's page is gone, and neither
 * does the focus, which the game takes for itself as it boots.
 */
export function startReach(platform: Platform, stick: Pick<DragStick, 'presses' | 'taps'>, desktop: boolean): (() => boolean) | null {
  const came = platform.covered ? signSince(platform, stick) : null;
  if (!desktop || !platform.keysReach) return came;
  // asked again as a run comes back from a revive's ad, which may have taken the keys
  const reaches = () => platform.keysReach!() || !!platform.hover?.read();
  return came ? () => came() && reaches() : reaches;
}

/** Whether a finger, the mouse, a key or a pad did anything in the game since this call. */
function signSince({ input, hover }: Platform, stick: Pick<DragStick, 'presses' | 'taps'>): () => boolean {
  const count = () => stick.presses + stick.taps + (input?.presses ?? 0) + (hover?.moves ?? 0);
  const before = count();
  let came = false;
  return () => came ||= count() !== before || moving(input?.move());
}

/** A pad's stick is no press. */
function moving(v?: { x: number; y: number }): boolean {
  return !!v && (v.x !== 0 || v.y !== 0);
}
