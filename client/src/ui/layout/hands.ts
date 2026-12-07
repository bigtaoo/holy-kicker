// The touch screen's choices from the accessibility page (meta/prefs.ts Stick, Hand), which the
// shell puts in force from the save on a touch screen only: whether the run's stick is fixed in a
// corner, and the hand it is for. A left hand mirrors the fixed stick and the HUD's pause and
// speed buttons (docs/design.md "Accessibility").

export type StickMode = 'float' | 'fixed';
export type Handed = 'right' | 'left';

let stick: StickMode = 'float';
let hand: Handed = 'right';

export function setTouchChoice(s: StickMode, h: Handed): void {
  stick = s;
  hand = h;
}

/** The run's stick: wherever the thumb lands, or fixed in a corner. */
export function stickMode(): StickMode {
  return stick;
}

/** The hand the touch layout is for. */
export function handed(): Handed {
  return hand;
}
