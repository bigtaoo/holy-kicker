// A gamepad, read once a frame (docs/design.md "Controls"): the left stick and the D-pad move the
// hero, and the bound buttons go down as the canonical key codes the screens already read
// (bindings.ts), so the pad works wherever the keyboard does. Held directions repeat like a held
// key, for walking the focus over a menu. Pure: the host hands in a snapshot of the pad.

import { ACTIONS, CANONICAL, MOVES, MOVE_DIRS, type Action, type PadBinds } from './bindings';

/** What the host read off the pad this frame (navigator.getGamepads()[i], copied). */
export interface PadSnap {
  readonly id: string;
  /** Whether each button is down. */
  readonly buttons: readonly boolean[];
  /** The sticks, -1..1: the left one is axes 0 (x) and 1 (y, down positive). */
  readonly axes: readonly number[];
}

export interface PadKey {
  code: string;
  repeat: boolean;
}

/** Below this the left stick rests (worn sticks drift); the rest of the throw is scaled to 0..1. */
export const STICK_DEAD = 0.2;
/** How far the stick leans before it counts as a direction press on a menu, and where it lets go. */
const STICK_PRESS = 0.55;
const STICK_RELEASE = 0.35;
/** A held direction repeats after this long, then this often (milliseconds). */
export const REPEAT_DELAY = 350;
export const REPEAT_EVERY = 130;

/** Gamepad buttons with an analog trigger read as down from this far. */
export const TRIGGER_DOWN = 0.5;

/** A Gamepad as the browser gives it, copied into a snapshot; null when there is none. */
export function snapOf(pad: Gamepad | null | undefined): PadSnap | null {
  if (!pad || pad.connected === false) return null;
  return {
    id: pad.id,
    buttons: Array.from(pad.buttons, (b) => b.pressed || b.value >= TRIGGER_DOWN),
    axes: Array.from(pad.axes),
  };
}

/** The left stick with its dead zone taken out, as a vector of length 0..1. */
export function stickMove(axes: readonly number[]): { x: number; y: number } {
  const x = axes[0] ?? 0;
  const y = axes[1] ?? 0;
  const len = Math.hypot(x, y);
  if (len <= STICK_DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, (len - STICK_DEAD) / (1 - STICK_DEAD)) / len;
  return { x: x * k, y: y * k };
}

export class PadReader {
  private down = new Set<number>(); // the buttons down last frame
  private stickDir: Action | null = null; // the direction the stick leans past STICK_PRESS
  private held: Action | null = null; // the direction repeating, and when it next repeats
  private nextRepeat = 0;
  /** The hero's move this frame. */
  move = { x: 0, y: 0 };
  /** The pad sent anything since it was read first (the controls page shows its tab then). */
  used = false;

  constructor(public binds: PadBinds) {}

  /**
   * Reads this frame's pad at `now` (ms); returns the keys that went down, in order. `raw` gets each button
   * that went down instead, while the controls page waits for one.
   */
  frame(pad: PadSnap | null, now: number, raw?: (button: number) => void): PadKey[] {
    if (!pad) {
      this.reset();
      return [];
    }
    const out: PadKey[] = [];
    const pressed = new Set<number>();
    pad.buttons.forEach((b, i) => b && pressed.add(i));
    const fresh = [...pressed].filter((b) => !this.down.has(b));
    this.down = pressed;
    if (fresh.length > 0 || pressed.size > 0) this.used = true;

    // the move: the stick, plus any direction buttons held
    const stick = stickMove(pad.axes);
    let x = stick.x;
    let y = stick.y;
    for (const a of MOVES) {
      if (!this.binds[a].some((b) => pressed.has(b))) continue;
      x += MOVE_DIRS[a]!.x;
      y += MOVE_DIRS[a]!.y;
    }
    const len = Math.hypot(x, y);
    this.move = len > 1 ? { x: x / len, y: y / len } : { x, y };
    if (len > 0) this.used = true;

    if (raw) {
      for (const b of fresh) raw(b);
      this.held = null;
      return [];
    }
    // the other buttons: each one that went down, as its first action's code
    for (const b of fresh) {
      const a = ACTIONS.find((act) => !MOVES.includes(act) && this.binds[act].includes(b));
      if (a) out.push({ code: CANONICAL[a], repeat: false });
    }
    // the menu direction: the D-pad first, else the stick leaning far enough
    this.stickDir = leaning(pad.axes, this.stickDir);
    const dir = MOVES.find((a) => this.binds[a].some((b) => pressed.has(b))) ?? this.stickDir;
    if (dir !== this.held) {
      this.held = dir;
      if (dir) {
        out.push({ code: CANONICAL[dir], repeat: false });
        this.nextRepeat = now + REPEAT_DELAY;
      }
    } else if (dir && now >= this.nextRepeat) {
      out.push({ code: CANONICAL[dir], repeat: true });
      this.nextRepeat = now + REPEAT_EVERY;
    }
    return out;
  }

  /** The pad went away (or the page lost the focus): nothing held. */
  reset(): void {
    this.down.clear();
    this.stickDir = null;
    this.held = null;
    this.move = { x: 0, y: 0 };
  }
}

/** Which way the stick leans for a menu: the larger axis past STICK_PRESS, held until it falls under STICK_RELEASE. */
function leaning(axes: readonly number[], was: Action | null): Action | null {
  const x = axes[0] ?? 0;
  const y = axes[1] ?? 0;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const big = Math.max(ax, ay);
  if (was && big >= STICK_RELEASE) {
    const along = was === 'left' || was === 'right' ? ax : ay;
    if (along >= STICK_RELEASE) return was;
  }
  if (big < STICK_PRESS) return null;
  if (ax >= ay) return x < 0 ? 'left' : 'right';
  return y < 0 ? 'up' : 'down';
}
