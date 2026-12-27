import type { Vec } from './camera';
import type { DoorMark } from './doorPlan';

// The view while a yard's doors stand open (docs/yard-design.md "Doors"), the pure part: the camera pulls
// out and up until the doors stand clear of the HUD, and each sign, drawn at one size on screen whatever
// the zoom, hangs over its door or, where that is out of view or under the HUD, at the nearest place that
// is neither. So both signs can be read whole from anywhere in the yard. No Pixi here, so it is tested
// next to the source; yardView.ts moves the camera by it and doorView.ts the signs.

/** What a frame shows, in world units at no zoom: half the view's size, the HUD's bottom edge from
 * the view's top, a UI unit, and what is covered at the view's foot (a won stage's strip). */
export interface DoorSight {
  w: number;
  h: number;
  hud: number;
  ui: number;
  foot?: number;
}

/** A sign's whole size with its cords, in UI units. */
export interface SignSize {
  w: number;
  h: number;
}
/** The bottom of a sign's slip over its door's threshold, in world units. */
const SIGN_OVER = 140;

/** Room kept in the view: past a door's middle (world units), and round a sign and between two (UI units). */
const EDGE = { door: 120, side: 30, top: 24, gap: 24 };
/** World units kept in view past the hero's feet: beside and above him, and below. */
const ROOM = { side: 110, below: 150 };
/** The furthest the view pulls out: the hero stays large enough to steer. */
export const MIN_ZOOM = 0.6;

/** The zoom that shows the doors `marks` from wall to wall, and from the middle of the yard up to `tall` UI units of sign. */
export function doorZoom(marks: readonly DoorMark[], v: DoorSight, tall: number): number {
  let zoom = 1;
  for (const m of marks) {
    const across = v.w / (Math.abs(m.x) + EDGE.door);
    const up = (2 * v.h - v.hud - (v.foot ?? 0) - (EDGE.top + tall * m.size) * v.ui) / (ROOM.below + SIGN_OVER - m.y);
    zoom = Math.min(zoom, across, up);
  }
  return Math.max(MIN_ZOOM, zoom);
}

/**
 * The camera's middle at `zoom` with a hero at `at`: over the yard's middle, the signs just under the HUD,
 * and no further from him than keeps him in view.
 */
export function doorCam(at: Vec, marks: readonly DoorMark[], v: DoorSight, zoom: number, tall: number): Vec {
  const [w, h] = [v.w / zoom, v.h / zoom];
  let top = Infinity;
  for (const m of marks) top = Math.min(top, m.y - SIGN_OVER - (v.hud + (EDGE.top + tall * m.size) * v.ui) / zoom);
  return {
    x: Math.max(at.x + ROOM.side - w, Math.min(at.x - ROOM.side + w, 0)),
    y: Math.max(at.y + ROOM.below + (v.foot ?? 0) / zoom - h, top + h),
  };
}

/**
 * Where the cords of each door's sign hang from, in the middle of its top edge, and its scale, in a view about
 * `cam`; `marks` run from left to right and `sizes` are their signs'. A sign held inside the view leaves the
 * ones on either side of it their room.
 */
export function signSpots(marks: readonly DoorMark[], sizes: readonly SignSize[], cam: Vec, v: DoorSight,
  zoom: number): { x: number; y: number; scale: number }[] {
  const unit = v.ui / zoom;
  const wide = marks.map((m, k) => sizes[k].w * m.size * unit);
  const room = (from: number, to: number) => wide.slice(from, to).reduce((sum, w) => sum + w + EDGE.gap * unit, 0);
  const side = v.w / zoom - EDGE.side * unit;
  return marks.map((m, k) => {
    const scale = m.size * unit;
    const least = cam.x - side + room(0, k) + wide[k] / 2;
    const most = cam.x + side - room(k + 1, marks.length) - wide[k] / 2;
    return {
      x: Math.max(least, Math.min(most, m.x)),
      y: Math.max(cam.y + (v.hud - v.h) / zoom + EDGE.top * unit, m.y - SIGN_OVER - sizes[k].h * scale),
      scale,
    };
  });
}
