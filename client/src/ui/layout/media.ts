// What the system says about the player and the device, from CSS media queries and the browser's
// network flag. Hosts without them (WeChat) answer no to all.

const query = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches;

/** The device's "reduce motion" wish (prefers-reduced-motion). */
export function systemReducedMotion(): boolean {
  return query('(prefers-reduced-motion: reduce)');
}

let choice: 'system' | 'reduce' | 'full' = 'system';

/** The player's own choice on the accessibility page (meta/prefs.ts Motion), which the shell sets from the save. */
export function setMotionChoice(c: 'system' | 'reduce' | 'full'): void {
  choice = c;
}

/** Whether to reduce motion (no screen shake, a softer white flash, UI motion at its end): the
 *  player's choice, or the device's wish while they leave it to the system. */
export function reducedMotion(): boolean {
  return choice === 'system' ? systemReducedMotion() : choice === 'reduce';
}

/** Calls `changed` whenever the device gains or loses the network (the browser's online and
 *  offline events); returns the stop. A host without them never calls it. */
export function watchNetwork(changed: () => void): () => void {
  const g = globalThis as { addEventListener?: (e: string, f: () => void) => void;
    removeEventListener?: (e: string, f: () => void) => void };
  if (typeof g.addEventListener !== 'function' || typeof g.removeEventListener !== 'function') return () => undefined;
  g.addEventListener('online', changed);
  g.addEventListener('offline', changed);
  return () => {
    g.removeEventListener!('online', changed);
    g.removeEventListener!('offline', changed);
  };
}

/** A phone or tablet with no mouse: a phone turned on its side gets the "turn upright" cover (viewport.ts wantsUpright). */
export function touchOnly(): boolean {
  return query('(hover: none) and (pointer: coarse)');
}

/** Whether the device has lost the network (navigator.onLine false: a sure no, where its true may still be a dead link). */
export function deviceOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}
