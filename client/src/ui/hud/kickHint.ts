// The Holy Kick's hint ("Space / tap to kick"), on the line low on the screen (tutorialHint.ts):
// the first time the local hero's kick is charged it waits for a free moment (no cards up, no
// pause, no tutorial step showing), then shows until he kicks or KICK_HINT.secs pass. Only his
// first kick ends it for good (RunWatchDeps.kickHint, once per device); a hint that timed out
// comes back in the next run.
//
// The `kickhint` experiment (docs/experiments.md "kickhint") tries a louder hint: in its `spot` arm
// the game slows down (BALANCE.firstRun.slowMo.kick) the first time the hint shows in a run, and the
// hint stays until the hero kicks instead of timing out. `control` is the hint above.

import { armOf } from '../../meta/experiments';
import type { SaveData } from '../../meta/save';

/** The seconds the hint stays up at most (in the `spot` arm it stays until the kick). */
export const KICK_HINT = { secs: 10 };

/** Whether `save` plays the `kickhint` experiment's `spot` arm: the one place the arm is read. */
export function kickSpot(save: SaveData): boolean {
  return armOf(save, 'kickhint') === 'spot';
}

/** off: not due (told before, or no charge yet); armed: charged, waiting for a free moment; up: showing; done. */
type KickHintPhase = 'off' | 'armed' | 'up' | 'done';

export interface KickHint {
  phase: KickHintPhase;
  /** Seconds shown so far. */
  secs: number;
}

export function newKickHint(): KickHint {
  return { phase: 'off', secs: 0 };
}

/** The kick charged ('ready', only the first time counts) or a kick sent ('kicked': no hint needed any more). */
export function seeKick(h: KickHint, what: 'ready' | 'kicked'): KickHint {
  if (what === 'kicked') return h.phase === 'done' ? h : { phase: 'done', secs: h.secs };
  return h.phase === 'off' ? { phase: 'armed', secs: 0 } : h;
}

/** `dt` seconds on; `free` says the line is free for it; `stay` keeps it up until the kick (the `spot` arm). */
export function stepKickHint(h: KickHint, dt: number, free: boolean, stay = false): KickHint {
  if (h.phase === 'armed') return free ? { phase: 'up', secs: 0 } : h;
  if (h.phase !== 'up' || !free) return h;
  const secs = h.secs + dt;
  return secs >= KICK_HINT.secs && !stay ? { phase: 'done', secs } : { phase: 'up', secs };
}
