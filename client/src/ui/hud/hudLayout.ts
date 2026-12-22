import { handed } from '../layout/hands';
import type { UiFrame } from '../layout/uiLayout';

// Where the run's HUD rows sit in a frame. A portrait frame stacks them in the top band: the
// experience bar, the build strip, then the wave counter and the run buttons on their own row with the
// column's lines under the counter. The boss bar sits just under the experience bar, over the build strip's
// row (the strip fades while a bar is up, RunHud.setBarUp), so the column's lines never run into it. A
// landscape run's frame (about 3400 units wide) has room to put the wave counter in the top left corner
// and the buttons in the top right, level with the build strip, and the boss bar just under it, so the
// fight keeps more of the screen. Pure, so it is tested without Pixi.

export interface HudRows {
  /** The frame is a landscape run's. */
  wide: boolean;
  /** The wave counter's row, the run buttons' row, and the boss bar's top edge. */
  waveY: number;
  buttonsY: number;
  bossTop: number;
  /** The boss plate's row (hudBanner.ts), on the right edge. */
  plateY: number;
}

/** The portrait rows (bossBar.ts keeps the boss bar's own): the bar's name clear under the experience beads. */
const TALL = { waveY: 300, buttonsY: 300, bossTop: 150, plateY: 780 };
/** Level with the build strip (RunHud's BUILD_Y), the boss bar's name clear under its pips. */
const WIDE = { waveY: 150, buttonsY: 150, bossTop: 330, plateY: 560 };

export function isWideFrame(f: Pick<UiFrame, 'w' | 'h'>): boolean {
  return f.w > f.h;
}

/**
 * The camera keeps the monk in the middle of the frame: what the HUD says goes over his head or under his
 * health bar, never on him. HEAD is from the middle up to clear his kick count (game/kickView.ts), FEET down to
 * clear the bar.
 */
const HEAD = 220;
const FEET = 170;
/** The highest a banner may start: under the portrait wave counter, or the landscape build strip. */
const BANNER_TOP = { tall: 380, wide: 250 };

/** The middle of a banner's first line, its lines' block `up` over that middle and `down` under it: standing on the monk's head room. */
export function bannerY(f: Pick<UiFrame, 'w' | 'h'>, up: number, down: number): number {
  return Math.max((isWideFrame(f) ? BANNER_TOP.wide : BANNER_TOP.tall) + up, f.h / 2 - HEAD - down);
}

/** The top of what is said under the monk: a story line, like a subtitle. */
export function subtitleY(f: Pick<UiFrame, 'h'>): number {
  return f.h / 2 + FEET;
}

/** Whether the build strip gives its row to the boss bar (the portrait rows). */
export function stripUnderBar(f: Pick<UiFrame, 'w' | 'h'>): boolean {
  return hudRows(f).bossTop < TALL.waveY;
}

export function hudRows(f: Pick<UiFrame, 'w' | 'h'>): HudRows {
  const wide = isWideFrame(f);
  return { wide, ...(wide ? WIDE : TALL) };
}

/** Whether `count` cards `cardW` wide sit in a row: on a landscape frame wide enough for them (a 4:3 tablet's is not). */
export function cardsInRow(f: Pick<UiFrame, 'w' | 'h'>, count: number, cardW: number, gap: number): boolean {
  return isWideFrame(f) && count * (cardW + gap) + gap <= f.w;
}

/**
 * How wide the choice's `count` cards are on frame `f`, `columnH` being what their column needs:
 * `cardW` where the row fits or, on a frame too narrow for it, the column (a 4:3 tablet's 1920
 * tall); on a 16:9 landscape frame, 1440 tall, narrow enough for the row to fit its width.
 */
export function cardWidth(f: Pick<UiFrame, 'w' | 'h'>, count: number, cardW: number, gap: number, columnH: number): number {
  const rowW = count * (cardW + gap) + gap;
  return !isWideFrame(f) || rowW <= f.w || columnH <= f.h ? cardW : Math.floor((f.w - gap) / count - gap);
}

/**
 * The middle of each of `count` cards `cardW` x `cardH` with `gap` between them, the stack's top
 * edge at `top`: down the middle on a portrait frame, in a row on a landscape one that fits it.
 */
export function cardSpots(f: Pick<UiFrame, 'w' | 'h'>, count: number, cardW: number, cardH: number, gap: number,
  top: number): { x: number; y: number }[] {
  const row = cardsInRow(f, count, cardW, gap);
  return Array.from({ length: count }, (_, i) =>
    row
      ? { x: f.w / 2 + (i - (count - 1) / 2) * (cardW + gap), y: top + cardH / 2 }
      : { x: f.w / 2, y: top + cardH / 2 + i * (cardH + gap) });
}

/**
 * For a left hand (hands.ts) the run buttons swap corners: `x`, laid out for the right, mirrored
 * across the frame; the top-left column moves this far right, clear of them.
 */
export function sideX(f: Pick<UiFrame, 'w'>, x: number, hand: 'right' | 'left' = handed()): number {
  return hand === 'left' ? f.w - x : x;
}
export const LEFT_HAND_SHIFT = 280;
