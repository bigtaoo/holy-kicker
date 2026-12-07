// Centred rows for the results screen's news chips (resultsNews.ts): items in order, a new row
// when the next one would run past `width`, each row centred on x 0. Pure maths.

export interface Flow {
  /** Each item's centre, x from the middle and y from the top. */
  at: [number, number][];
  /** The rows' total height. */
  height: number;
}

/** Lays out items of [width, height] in rows at most `width` wide, `gapX` apart, rows `gapY` apart. */
export function flowRows(sizes: readonly [number, number][], width: number, gapX: number, gapY: number): Flow {
  const rows: number[][] = [];
  let run = 0;
  sizes.forEach(([w], i) => {
    const row = rows[rows.length - 1];
    if (row && run + gapX + w <= width) {
      row.push(i);
      run += gapX + w;
    } else {
      rows.push([i]);
      run = w;
    }
  });
  const at: [number, number][] = sizes.map(() => [0, 0]);
  let y = 0;
  for (const row of rows) {
    const h = Math.max(...row.map((i) => sizes[i][1]));
    const total = row.reduce((n, i) => n + sizes[i][0], 0) + gapX * (row.length - 1);
    let x = -total / 2;
    for (const i of row) {
      at[i] = [x + sizes[i][0] / 2, y + h / 2];
      x += sizes[i][0] + gapX;
    }
    y += h + gapY;
  }
  return { at, height: Math.max(0, y - gapY) };
}
