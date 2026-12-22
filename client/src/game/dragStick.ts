// Virtual joystick: the stick centre is wherever the finger went down, or, fixed (the
// accessibility page), a spot in a corner whose zone takes the thumb; a touch outside that zone is
// a tap (the Holy Kick), as is a second finger while the stick is held. A finger landing on the
// kick's ring (the HUD's `kickAt`) kicks at once and never takes the stick, like a button. Pure
// logic in screen pixels, fed by each platform's pointer/touch events.

export interface Vec2 {
  x: number;
  y: number;
}

/** A tap is a touch lifted within this many ms. */
export const TAP_MS = 180;
/** A mouse click may be held this long, if the mouse rests: walking with the mouse needs no button. */
export const CLICK_MS = 500;
/** The stick's reach from where the drag began, in logical units (Game.ts draws it this big). */
export const STICK_RADIUS = 70;

/** A fixed stick's centre and the reach of its zone, screen pixels. */
export interface FixedStick {
  x: number;
  y: number;
  zone: number;
}

/**
 * Where a fixed stick of `radius` sits on a `w`×`h` screen: under the right thumb in portrait
 * (one hand holds the phone), the left in landscape (two thumbs, like a pad), the other side for a
 * left hand; above the screen's foot, clear of a phone's home bar.
 */
export function fixedStickAt(w: number, h: number, hand: 'right' | 'left', radius: number): FixedStick {
  const wide = w > h;
  const onLeft = wide !== (hand === 'left');
  const inset = radius * 2;
  return { x: onLeft ? inset : w - inset, y: h - radius * 2.4, zone: radius * 2.2 };
}

/** A round spot on screen, screen pixels. */
export interface Spot {
  x: number;
  y: number;
  r: number;
}

export class DragStick {
  /** The fixed stick's spot, or null for a floating stick (the run sets it each frame). */
  fixed: FixedStick | null = null;
  /** Where the kick's ring is now, null while it does not show; set by the run, cleared after it. */
  kickAt: (() => Spot | null) | null = null;
  /** A finger down outside the fixed stick's zone: a tap if lifted soon. */
  private tapId: number | null = null;
  private tapAt = 0;
  private id: number | null = null;
  private ox = 0;
  private oy = 0;
  private vec: Vec2 = { x: 0, y: 0 };
  /** Fingers put down so far (a new tap shows as a change). */
  presses = 0;
  /**
   * Quick taps so far (the Holy Kick): a finger down and up within TAP_MS, never out of the dead zone.
   * A mouse steers by hovering, so its click counts while it moves too, and up to CLICK_MS at rest.
   */
  taps = 0;
  private downAt = 0;
  private moved = false;
  /** The press is a mouse button, not a finger. */
  private mouse = false;

  constructor(
    private readonly radius = 70,
    private readonly deadZone = 0.12,
    private readonly now: () => number = () => performance.now(),
  ) {}

  down(id: number, x: number, y: number, mouse = false): void {
    const k = this.kickAt?.();
    if (k && Math.hypot(x - k.x, y - k.y) <= k.r) {
      this.taps++;
      return;
    }
    const f = this.fixed;
    // outside a fixed stick's zone, or a second finger beside a held stick: a tap if lifted soon
    if ((f && Math.hypot(x - f.x, y - f.y) > f.zone) || (this.id !== null && id !== this.id)) {
      if (this.tapId === null) {
        this.tapId = id;
        this.tapAt = this.now();
      }
      return;
    }
    if (this.id !== null) return;
    this.presses++;
    this.downAt = this.now();
    this.moved = false;
    this.mouse = mouse;
    this.id = id;
    this.ox = f ? f.x : x;
    this.oy = f ? f.y : y;
    this.vec = { x: 0, y: 0 };
    // a fixed stick leans the way the thumb landed
    if (f) {
      this.move(id, x, y);
      this.moved = false;
    }
  }

  move(id: number, x: number, y: number): void {
    if (id !== this.id) return;
    let dx = (x - this.ox) / this.radius;
    let dy = (y - this.oy) / this.radius;
    const len = Math.hypot(dx, dy);
    if (len < this.deadZone) {
      this.vec = { x: 0, y: 0 };
      return;
    }
    this.moved = true;
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    this.vec = { x: dx, y: dy };
  }

  up(id: number): void {
    if (id === this.tapId) {
      if (this.now() - this.tapAt < TAP_MS) this.taps++;
      this.tapId = null;
      return;
    }
    if (id !== this.id) return;
    const held = this.now() - this.downAt;
    if (this.moved ? this.mouse && held < TAP_MS : held < (this.mouse ? CLICK_MS : TAP_MS)) this.taps++;
    this.id = null;
    this.vec = { x: 0, y: 0 };
  }

  /** Movement vector with length in [0, 1]. */
  read(): Vec2 {
    return this.vec;
  }

  /** Where to draw the stick's base: the fixed spot always, a floating stick's while held. */
  base(): Vec2 | null {
    return this.fixed ? { x: this.fixed.x, y: this.fixed.y } : this.origin();
  }

  /** Stick centre while a finger is down, for drawing the stick. */
  origin(): Vec2 | null {
    return this.id === null ? null : { x: this.ox, y: this.oy };
  }
}
