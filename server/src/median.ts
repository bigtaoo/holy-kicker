/** The median of weighted values [value, count]: the middle one, the upper of two; 0 for none. */
export function median(xs: [number, number][]): number {
  const total = xs.reduce((s, [, n]) => s + n, 0);
  if (total === 0) return 0;
  const sorted = [...xs].sort(([a], [b]) => a - b);
  let seen = 0;
  for (const [v, n] of sorted) {
    seen += n;
    if (seen > Math.floor(total / 2)) return v;
  }
  return sorted[sorted.length - 1][0];
}
