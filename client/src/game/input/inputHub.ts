// The keyboard and the gamepad as one source (docs/design.md "Controls"): the host feeds it raw
// key events and a pad snapshot each frame; the game reads the hero's move and the keys the
// screens understand, with the player's bindings applied (bindings.ts). The controls page takes
// the next raw key or button through capture(). No browser APIs, so the web hosts and the
// headless tests run the same code.

import type { Vec2 } from '../dragStick';
import { MOVES, keyBinds, keyMove, padBinds, remapKey, type KeyBinds, type PadBinds } from './bindings';
import { PadReader, type PadSnap } from './pad';

/** What the controls page waited for: a key, or a pad's button. */
export type Captured = { key: string } | { button: number };

export type KeyListener = (code: string, repeat: boolean) => void;

export class InputHub {
  private keys: KeyBinds = keyBinds(undefined);
  private readonly pad = new PadReader(padBinds(undefined));
  private readonly held = new Set<string>();
  private listeners: KeyListener[] = [];
  private capturing: ((c: Captured) => void) | null = null;
  /** The last pad's name as the browser gives it (PlayStation pads get their shapes on the controls page). */
  padId = '';

  /** The player's bindings, the defaults where left out. */
  bind(keys: Partial<KeyBinds> | undefined, pad: Partial<PadBinds> | undefined): void {
    this.keys = keyBinds(keys);
    this.pad.binds = padBinds(pad);
  }

  /** The key bindings in force. */
  get keyBinds(): KeyBinds {
    return this.keys;
  }

  get padBinds(): PadBinds {
    return this.pad.binds;
  }

  /** Whether a gamepad sent anything since launch. */
  get padUsed(): boolean {
    return this.pad.used;
  }

  /** Whether a key went down since launch (a touch device with a keyboard gets the controls page). */
  keyUsed = false;
  /** Keys and pad buttons put down so far, repeats left out (a new one shows as a change). */
  presses = 0;

  /** A raw key went down; returns whether the game uses it (the page then keeps it from scrolling). */
  keyDown(raw: string, repeat: boolean): boolean {
    if (this.capturing) {
      if (repeat) return true;
      const cb = this.capturing;
      this.capturing = null;
      cb({ key: raw });
      return true;
    }
    this.keyUsed = true;
    if (!repeat) this.presses++;
    this.held.add(raw);
    const code = remapKey(this.keys, raw);
    if (code === null) return false;
    for (const cb of [...this.listeners]) cb(code, repeat);
    return isGameKey(this.keys, raw);
  }

  keyUp(raw: string): void {
    this.held.delete(raw);
  }

  /** The page lost the focus: nothing is held any more. */
  blur(): void {
    this.held.clear();
    this.pad.reset();
  }

  /** This frame's pad (null when none is connected) at `now` milliseconds. */
  padFrame(snap: PadSnap | null, now: number): void {
    if (snap) this.padId = snap.id;
    const capture = this.capturing;
    const keys = this.pad.frame(snap, now, capture ?
      (button) => {
        if (this.capturing !== capture) return;
        this.capturing = null;
        capture({ button });
      } :
      undefined);
    this.presses += keys.filter((k) => !k.repeat).length;
    for (const k of keys) for (const cb of [...this.listeners]) cb(k.code, k.repeat);
  }

  /** The hero's move from the keys and the pad together, at most unit length. */
  move(): Vec2 {
    const k = keyMove(this.keys, this.held);
    const x = k.x + this.pad.move.x;
    const y = k.y + this.pad.move.y;
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  }

  /** Calls `cb` with every key that reaches the screens, until the returned function is called. */
  onKey(cb: KeyListener): () => void {
    this.listeners.push(cb);
    return () => (this.listeners = this.listeners.filter((c) => c !== cb));
  }

  /** The next raw key or pad button goes to `cb` alone (the controls page rebinding); the returned function gives up waiting. */
  capture(cb: (c: Captured) => void): () => void {
    this.capturing = cb;
    return () => {
      if (this.capturing === cb) this.capturing = null;
    };
  }

  /** Whether the controls page is waiting for an input. */
  get waiting(): boolean {
    return this.capturing !== null;
  }
}

/** The keys a page would scroll with (Space, the arrows) and the ones that move the hero, which the game keeps for itself. */
function isGameKey(keys: KeyBinds, raw: string): boolean {
  return raw === 'Space' || raw.startsWith('Arrow') || MOVES.some((a) => keys[a].includes(raw));
}
