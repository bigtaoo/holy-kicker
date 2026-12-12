// Where an offscreen pointer sits (a wayside site's, varietyView.ts): on the edge of the visible box
// round the camera, inset by `inset`, along the line to the target. Pure, so it is tested without Pixi.

/** The pointer's spot and the angle it points at, or null while the target is on screen. */
export function edgePoint(tx: number, ty: number, cx: number, cy: number, halfW: number, halfH: number, inset: number): { x: number;
  y: number; angle: number } | null {
  const dx = tx - cx;
  const dy = ty - cy;
  if (Math.abs(dx) <= halfW && Math.abs(dy) <= halfH) return null;
  const w = Math.max(1, halfW - inset);
  const h = Math.max(1, halfH - inset);
  // the share of the way to the target where the line meets the inset box
  const k = Math.min(w / Math.max(1e-6, Math.abs(dx)), h / Math.max(1e-6, Math.abs(dy)));
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) };
}
