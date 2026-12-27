import type { Drop } from '../../meta/gear';
import { STAGE } from '@hk/engine/stage';
import type { UiFrame } from '../layout/uiLayout';
import { isWideFrame, sideX } from './hudLayout';

// The strip of a won stage (docs/yard-design.md section 9): what it paid on a paper slip low on the screen,
// its stars stamped over the slip, and two buttons under it. The hall stays in sight above, with the door
// to the next stage open in it. What it carries, whether a won stage gets it, and where everything on it
// sits; pure, so it is tested without Pixi (view: stageStripView.ts).

/** What a won stage paid, as whoever pays it says: the strip shows it and works out nothing. */
export interface StageReward {
  /** Stars won, 0 to 3. */
  stars: number;
  copper: number;
  drops: readonly Drop[];
  /** Its chest now waits on the lobby's path, whose tap pays it (meta/stageClear.ts openStageChest). */
  chest: boolean;
  /** Lanterns for a running lantern fair (meta/events.ts). */
  lanterns?: number;
  /** It brought something the full results have to tell (a relic, a monk, hard mode, a first run's gift). */
  opens?: boolean;
}

/** Whether won stage `stage` of its chapter ends on the strip: a chapter's last and one that opens something new keep the results. */
export function endsOnStrip(stage: number, reward: StageReward | null): reward is StageReward {
  return reward !== null && stage < STAGE.count && !reward.opens;
}

/** The ad's double beside the copper: not offered (no ad, no copper), a button, an ad playing, or paid. */
export type DoubleOffer = 'hidden' | 'offered' | 'playing' | 'paid';

/** The copper the strip shows: twice the stage's once the ad has paid. */
export const shownCopper = (reward: StageReward, offer: DoubleOffer): number => reward.copper * (offer === 'paid' ? 2 : 1);

export interface Box {
  /** The middle. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StripPlan {
  slip: Box;
  /** The stars' row, and one star's width. */
  stars: { x: number; y: number; size: number };
  /** Each reward's middle, and their scale. */
  items: { x: number; y: number }[];
  scale: number;
  next: Box;
  lobby: Box;
}

interface Shape {
  slip: { w: number; h: number };
  /** How far the stars' middle is from the slip's (across) or its top edge (down), and their size. */
  star: { x: number; y: number; size: number };
  /** The rewards' middle and the room they have, from the slip's middle. */
  row: { x: number; y: number; w: number };
  /** How much taller the slip grows for a second line of rewards; 0 where one line always does. */
  line: number;
  next: number;
  lobby: number;
  button: number;
}

/** A tall frame stamps the stars over the slip's top edge; a wide one, short of height, sets them at its left. */
const TALL: Shape = {
  slip: { w: 1000, h: 204 },
  star: { x: 0, y: -32, size: 128 },
  row: { x: 0, y: 14, w: 900 },
  line: 126,
  next: 560,
  lobby: 416,
  button: 140,
};
const WIDE: Shape = {
  slip: { w: 1800, h: 176 },
  star: { x: -650, y: 88, size: 116 },
  row: { x: 230, y: 0, w: 1240 },
  line: 0,
  next: 640,
  lobby: 460,
  button: 132,
};
/** Under the buttons, between them, between them and the slip, and between two rewards. */
const GAP = { foot: 44, buttons: 24, slip: 30, items: 44 };
/** Rewards that would shrink below this on one line take two: their numbers stay at 48 units or more. */
const ONE_LINE = 0.78;

const shapeOf = (f: Pick<UiFrame, 'w' | 'h'>): Shape => (isWideFrame(f) ? WIDE : TALL);

/** How much of frame `f`'s foot the strip and its buttons cover at most, UI units: the camera keeps the hero above it. */
export function stripFoot(f: Pick<UiFrame, 'w' | 'h'>): number {
  const s = shapeOf(f);
  const over = Math.max(0, s.star.size / 2 - s.star.y);
  return GAP.foot + s.button + GAP.slip + s.slip.h + s.line + over;
}

const lineWidth = (line: readonly number[]): number => line.reduce((sum, w) => sum + w, 0) + GAP.items * Math.max(0, line.length - 1);

/** `widths` broken, in their order, into the two lines whose longer one is shortest. */
function inTwo(widths: readonly number[]): number[][] {
  const breaks = widths.slice(1).map((_, i) => [widths.slice(0, i + 1), widths.slice(i + 1)]);
  const longer = (b: number[][]) => Math.max(...b.map(lineWidth));
  return breaks.reduce((best, b) => (longer(b) < longer(best) ? b : best), breaks[0] ?? [[...widths]]);
}

/** Where the strip's parts sit on frame `f`, its rewards `widths` wide. */
export function stripPlan(f: Pick<UiFrame, 'w' | 'h'>, widths: readonly number[], hand?: 'right' | 'left'): StripPlan {
  const s = shapeOf(f);
  const by = f.h - GAP.foot - s.button / 2;
  const fit = (lines: readonly (readonly number[])[]) => Math.min(1, s.row.w / Math.max(1, ...lines.map(lineWidth)));
  const lines = s.line > 0 && fit([widths]) < ONE_LINE ? inTwo(widths) : [widths];
  const scale = fit(lines);
  const h = s.slip.h + (lines.length - 1) * s.line;
  const slip = { x: f.w / 2, y: by - s.button / 2 - GAP.slip - h / 2, w: s.slip.w, h };
  const items = lines.flatMap((line, i) => {
    const y = slip.y + s.row.y + (i - (lines.length - 1) / 2) * s.line;
    let x = slip.x + s.row.x - (lineWidth(line) * scale) / 2;
    return line.map((w) => {
      const at = x + (w * scale) / 2;
      x += (w + GAP.items) * scale;
      return { x: at, y };
    });
  });
  // the default button lies under the thumb that steers no stick
  const half = (s.next + GAP.buttons + s.lobby) / 2;
  const button = (at: number, w: number): Box => ({ x: sideX(f, f.w / 2 + at, hand), y: by, w, h: s.button });
  return {
    slip,
    stars: { x: slip.x + s.star.x, y: slip.y - h / 2 + s.star.y, size: s.star.size },
    items,
    scale,
    next: button(half - s.next / 2, s.next),
    lobby: button(s.lobby / 2 - half, s.lobby),
  };
}
