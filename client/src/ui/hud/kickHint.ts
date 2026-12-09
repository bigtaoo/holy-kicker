// The Holy Kick's hint ("Space / tap to kick"), on the line low on the screen (tutorialHint.ts):
// the first time the local hero's kick is charged it waits for a free moment (no cards up, no
// pause, no tutorial step showing), then shows until he kicks or KICK_HINT.secs pass. Only his
// first kick ends it for good (RunWatchDeps.kickHint, once per device); a hint that timed out
// comes back in the next run.

/** The seconds the hint stays up at most. */
export const KICK_HINT = { secs: 10 };

/** off: not due (told before, or no charge yet); armed: charged, waiting for a free moment; up: showing; done. */
export type KickHintPhase = 'off' | 'armed' | 'up' | 'done';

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

/** `dt` seconds on; `free` says the line is free for it. */
export function stepKickHint(h: KickHint, dt: number, free: boolean): KickHint {
  if (h.phase === 'armed') return free ? { phase: 'up', secs: 0 } : h;
  if (h.phase !== 'up' || !free) return h;
  const secs = h.secs + dt;
  return secs >= KICK_HINT.secs ? { phase: 'done', secs } : { phase: 'up', secs };
}
