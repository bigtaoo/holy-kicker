import { ACTIONS, MAX_BINDS, type Action, type KeyBinds, type PadBinds } from '../game/input/bindings';

// The player's accessibility and control choices (docs/design.md "Accessibility" and "Controls"),
// kept in the save so they follow the player to another device; the volume, quality, language,
// shake and haptics stay on the device (settings.ts). Pure, so it is tested without Pixi.

/** Colour vision: the usual palette, or one that keeps danger and rarity apart for red–green or blue–yellow colour blindness. */
export type Vision = 'normal' | 'redGreen' | 'blueYellow';
/** Reduced motion: follow the system's setting, always reduce, or never. */
export type Motion = 'system' | 'reduce' | 'full';
/** The touch stick: wherever the thumb lands, or fixed in a corner. */
export type Stick = 'float' | 'fixed';
export type Hand = 'right' | 'left';

export const VISIONS: readonly Vision[] = ['normal', 'redGreen', 'blueYellow'];
export const MOTIONS: readonly Motion[] = ['system', 'reduce', 'full'];
export const STICKS: readonly Stick[] = ['float', 'fixed'];
export const HANDS: readonly Hand[] = ['right', 'left'];

export interface Prefs {
  vision: Vision;
  motion: Motion;
  stick: Stick;
  hand: Hand;
  /** Only the actions whose keys differ from the defaults (bindings.ts changedOnly). */
  keys: Partial<KeyBinds>;
  pad: Partial<PadBinds>;
  /** When they were last changed (ms since 1970, 0 for never): two saves merged keep the later choices. */
  at: number;
}

export function newPrefs(): Prefs {
  return { vision: 'normal', motion: 'system', stick: 'float', hand: 'right', keys: {}, pad: {}, at: 0 };
}

const KEY_CODE = /^[A-Za-z0-9]{1,24}$/;
const BUTTONS = 32;

function oneOf<T extends string>(v: unknown, all: readonly T[], fallback: T): T {
  return all.includes(v as T) ? (v as T) : fallback;
}

/** Bindings as stored: known actions only, one to MAX_BINDS distinct valid inputs each. */
function bindsOf<T>(v: unknown, valid: (x: unknown) => x is T): Partial<Record<Action, T[]>> {
  const out: Partial<Record<Action, T[]>> = {};
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return out;
  const raw = v as Record<string, unknown>;
  for (const a of ACTIONS) {
    const list = raw[a];
    if (!Array.isArray(list)) continue;
    const ok = [...new Set(list.filter(valid))].slice(0, MAX_BINDS);
    if (ok.length) out[a] = ok;
  }
  return out;
}

const isKey = (x: unknown): x is string => typeof x === 'string' && KEY_CODE.test(x);
const isButton = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < BUTTONS;

/** The prefs as stored; anything missing or broken reads as its default. */
export function parsePrefs(v: unknown): Prefs {
  const raw = (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  const d = newPrefs();
  return {
    vision: oneOf(raw.vision, VISIONS, d.vision),
    motion: oneOf(raw.motion, MOTIONS, d.motion),
    stick: oneOf(raw.stick, STICKS, d.stick),
    hand: oneOf(raw.hand, HANDS, d.hand),
    keys: bindsOf(raw.keys, isKey),
    pad: bindsOf(raw.pad, isButton),
    at: typeof raw.at === 'number' && Number.isSafeInteger(raw.at) && raw.at > 0 ? raw.at : 0,
  };
}

/** The later-changed of two saves' prefs (a tie keeps `lead`'s). */
export function mergePrefs(lead: Prefs, trail: Prefs): Prefs {
  return trail.at > lead.at ? trail : lead;
}
