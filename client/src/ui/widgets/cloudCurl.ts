// The cloud-scroll curl (祥云, docs/art-direction.md section 6) in a frame's corner, as pure
// geometry that panel.ts draws: a spiral tucked into the corner with an arm along each edge, each
// arm ending in a small curl of its own. It takes the place of the generic gold L brackets on the
// panels drawn without the lacquer frame (whose atlas corners carry painted clouds already).

/** Points on the spiral and on each arm's end curl. */
const SPIRAL_STEPS = 28;
const HOOK_STEPS = 10;

/**
 * The curl for a top-left corner at (0, 0), reaching `n` along each edge (inward is +x and +y), as
 * flat [x0, y0, x1, y1, …] polylines: the spiral, the top arm and the left arm. Mirror the x or y
 * for the other corners.
 */
export function cloudCurl(n: number): number[][] {
  const r = n * 0.36;
  const hook = n * 0.14;
  // the spiral: from the top of a circle touching both edges, round the corner side and inwards
  const spiral: number[] = [];
  for (let i = 0; i <= SPIRAL_STEPS; i++) {
    const k = i / SPIRAL_STEPS;
    const a = -Math.PI / 2 - k * Math.PI * 1.75;
    const rr = r * (1 - 0.62 * k);
    spiral.push(r + rr * Math.cos(a), r + rr * Math.sin(a));
  }
  // the top arm: from the spiral's start along the edge, turning down and back in a small curl
  const top: number[] = [r, 0, n - hook, 0];
  for (let i = 1; i <= HOOK_STEPS; i++) {
    const a = -Math.PI / 2 + (i / HOOK_STEPS) * Math.PI * 1.25;
    const rr = hook * (1 - 0.35 * (i / HOOK_STEPS));
    top.push(n - hook + rr * Math.cos(a), hook + rr * Math.sin(a));
  }
  // the left arm is the top one mirrored over the diagonal
  const left: number[] = [];
  for (let i = 0; i < top.length; i += 2) left.push(top[i + 1]!, top[i]!);
  return [spiral, top, left];
}
