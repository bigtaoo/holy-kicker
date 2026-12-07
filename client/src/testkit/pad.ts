import type { PadSnap } from '../game/input/pad';

/** A standard gamepad snapshot with the `down` buttons pressed and the left stick at (x, y). */
export function padSnap(down: number[] = [], x = 0, y = 0): PadSnap {
  const buttons = Array.from({ length: 17 }, (_, i) => down.includes(i));
  return { id: 'Test pad (STANDARD GAMEPAD Vendor: 045e)', buttons, axes: [x, y, 0, 0] };
}
