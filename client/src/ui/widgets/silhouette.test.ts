import { describe, expect, it } from 'vitest';
import { silhouetteMatrix } from './silhouette';

/** The matrix applied to one opaque pixel, as the shader does. */
function apply(m: number[], [r, g, b]: [number, number, number]): number[] {
  return [0, 1, 2, 3].map((row) => m[row * 5] * r + m[row * 5 + 1] * g + m[row * 5 + 2] * b + m[row * 5 + 3] + m[row * 5 + 4]);
}

describe('silhouetteMatrix', () => {
  const m = silhouetteMatrix(0x000033, 0xff8066);

  it('maps black to the dark tone and white to the light one', () => {
    expect(apply(m, [0, 0, 0]).map((v) => Math.round(v * 255))).toEqual([0, 0, 0x33, 1 * 255]);
    expect(apply(m, [1, 1, 1]).map((v) => Math.round(v * 255))).toEqual([0xff, 0x80, 0x66, 255]);
  });

  it('drops the hue: two colours as bright land on one tone', () => {
    const a = apply(m, [0.59, 0.3, 0.3]);
    const b = apply(m, [0.3, 0.447, 0.3]);
    a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 2));
  });
});
