// The player's key and gamepad bindings (docs/design.md "Controls"). Every screen reads keys by the
// codes the keyboard had before rebinding existed (Enter, Escape, P, the arrows, WASD, Space), so a
// rebound key is translated at the source into its action's canonical code and no screen changes.
// Pure, so it is tested without a browser.

export type Action = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'pause' | 'kick';

/** In the order the controls page lists them; the kick only shows on runs with the Holy Kick prototype (?kick). */
export const ACTIONS: readonly Action[] = ['up', 'down', 'left', 'right', 'ok', 'back', 'pause', 'kick'];

/** The four that move the hero (and the focus over a menu). */
export const MOVES: readonly Action[] = ['up', 'down', 'left', 'right'];

/** The code each action reaches the screens as. */
export const CANONICAL: Record<Action, string> = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  ok: 'Enter',
  back: 'Escape',
  pause: 'KeyP',
  kick: 'Space',
};

/** Where each action moves the hero. */
export const MOVE_DIRS: Partial<Record<Action, { x: number; y: number }>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** At most this many keys (or buttons) per action. */
export const MAX_BINDS = 2;

export type KeyBinds = Record<Action, string[]>;
export type PadBinds = Record<Action, number[]>;

export const DEFAULT_KEYS: KeyBinds = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  ok: ['Enter', 'Space'],
  back: ['Escape'],
  pause: ['KeyP'],
  kick: ['Space'],
};

/** Buttons of the standard gamepad layout (W3C "standard" mapping): A, B, X, Start, Select, the D-pad. */
export const DEFAULT_PAD: PadBinds = {
  up: [12],
  down: [13],
  left: [14],
  right: [15],
  ok: [0],
  back: [1],
  pause: [9, 8],
  kick: [2],
};

/** The bindings in force: the defaults with the player's changes (meta/save.ts prefs) over them. */
export function keyBinds(changed: Partial<KeyBinds> | undefined): KeyBinds {
  return fill(DEFAULT_KEYS, changed);
}

export function padBinds(changed: Partial<PadBinds> | undefined): PadBinds {
  return fill(DEFAULT_PAD, changed);
}

function fill<T>(defaults: Record<Action, T[]>, changed: Partial<Record<Action, T[]>> | undefined): Record<Action, T[]> {
  const out = {} as Record<Action, T[]>;
  for (const a of ACTIONS) out[a] = [...(changed?.[a] ?? defaults[a])];
  return out;
}

/** Only what differs from the defaults, as the save keeps it. */
export function changedOnly<T>(binds: Record<Action, T[]>, defaults: Record<Action, T[]>): Partial<Record<Action, T[]>> {
  const out: Partial<Record<Action, T[]>> = {};
  for (const a of ACTIONS) if (binds[a].join() !== defaults[a].join()) out[a] = [...binds[a]];
  return out;
}

/**
 * Binds `input` to `action` in slot `slot` (0 or 1). An action already holding it gives it up and
 * takes what `action` had in that slot, so no input is ever bound twice and nothing is lost.
 */
export function rebind<T>(binds: Record<Action, T[]>, action: Action, slot: number, input: T): Record<Action, T[]> {
  const out = fill(binds, undefined);
  const old = out[action][slot];
  for (const a of ACTIONS) {
    if (a === action) continue;
    const i = out[a].indexOf(input);
    if (i < 0) continue;
    if (old === undefined || out[a].includes(old)) out[a].splice(i, 1);
    else out[a][i] = old;
  }
  const own = out[action];
  const j = own.indexOf(input);
  if (j >= 0) {
    // already this action's in the other slot: the two swap
    if (j !== slot && slot < own.length) [own[j], own[slot]] = [own[slot], own[j]];
  } else if (slot < own.length) own[slot] = input;
  else own.push(input);
  out[action] = own.slice(0, MAX_BINDS);
  return out;
}

/**
 * What a raw key reaches the screens as: itself while its actions keep their default keys (WASD
 * stays WASD for the cards, Space stays Space for the kick), the canonical code of the action it
 * is bound to otherwise, and null for a default key the player moved away (it does nothing now).
 * A key no action names (the digits for the cards, Tab) passes as it is.
 */
export function remapKey(binds: KeyBinds, raw: string): string | null {
  const bound = ACTIONS.filter((a) => binds[a].includes(raw));
  const owners = ACTIONS.filter((a) => DEFAULT_KEYS[a].includes(raw));
  if (bound.length === 0) return owners.length > 0 ? null : raw;
  const asBefore = bound.every((a) => DEFAULT_KEYS[a].includes(raw)) && owners.every((a) => bound.includes(a));
  return asBefore ? raw : CANONICAL[bound[0]];
}

/** The hero's move from the raw keys held: their directions summed and made unit length. */
export function keyMove(binds: KeyBinds, held: Iterable<string>): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const raw of held) {
    for (const a of MOVES) {
      if (!binds[a].includes(raw)) continue;
      x += MOVE_DIRS[a]!.x;
      y += MOVE_DIRS[a]!.y;
    }
  }
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}
