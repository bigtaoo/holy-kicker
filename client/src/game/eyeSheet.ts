import { Container, Filter, GlProgram, Rectangle, Sprite, defaultFilterVert, type Renderer } from 'pixi.js';
import { bakeTexture } from './bake';
import { sliceSheet, type MobSheet } from './mobView';
import { dangerColor, type Vision } from '../ui/layout/vision';

// The enemies' red eyes under a red–green palette (docs/design.md "Accessibility"): the eyes are
// painted into the mob sheets, so when a run starts each sheet the horde draws is baked once more
// through a small shader that turns its strongly red pixels to the palette's danger colour. Only
// pixels far redder than they are green or blue move, so the cold bodies keep their colours, and
// the bake costs nothing per frame. The other palettes keep red eyes and need no copy.

/** How much redder than green and blue a pixel must be to start turning, and to turn all the way. */
export const EYE_FROM = 0.3;
export const EYE_TO = 0.55;

/** The colour the eyes turn to under `v`, or null where they stay red. */
export function eyeTarget(v: Vision): number | null {
  return v === 'redGreen' ? dangerColor(v) : null;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The shader's sum on one straight-alpha pixel (0..1 channels), in plain code for the tests. */
export function recolorPixel([r, g, b]: readonly [number, number, number], target: number): [number, number, number] {
  const m = smooth(EYE_FROM, EYE_TO, r - Math.max(g, b));
  const to = [((target >> 16) & 255) / 255, ((target >> 8) & 255) / 255, (target & 255) / 255].map((c) => c * r);
  return [r + (to[0] - r) * m, g + (to[1] - g) * m, b + (to[2] - b) * m];
}

const FRAGMENT = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec3 uTarget;
void main(void) {
  vec4 c = texture(uTexture, vTextureCoord);
  if (c.a <= 0.0) { finalColor = c; return; }
  vec3 rgb = c.rgb / c.a;
  float m = smoothstep(${EYE_FROM.toFixed(2)}, ${EYE_TO.toFixed(2)}, rgb.r - max(rgb.g, rgb.b));
  finalColor = vec4(mix(rgb, uTarget * rgb.r, m) * c.a, c.a);
}`;

function eyeFilter(target: number): Filter {
  const rgb = new Float32Array([((target >> 16) & 255) / 255, ((target >> 8) & 255) / 255, (target & 255) / 255]);
  return new Filter({
    glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment: FRAGMENT, name: 'eye-recolor' }),
    resources: { eyeUniforms: { uTarget: { value: rgb, type: 'vec3<f32>' } } },
  });
}

/** `sheet` with its red eyes turned to `target`: a bake of the run's (bake.ts frees it when the run ends). */
export function eyeSheet(renderer: Renderer, sheet: MobSheet, target: number): MobSheet {
  const { meta, textures } = sheet;
  const box = new Container();
  textures.forEach((tex, i) => {
    box.addChild(new Sprite({ texture: tex, position: { x: (i % meta.cols) * meta.frameW, y: Math.floor(i / meta.cols) * meta.frameH } }));
  });
  box.filters = [eyeFilter(target)];
  const rows = Math.ceil(textures.length / meta.cols);
  const page = bakeTexture(renderer, { target: box, frame: new Rectangle(0, 0, meta.cols * meta.frameW, rows * meta.frameH),
    resolution: 1 });
  return sliceSheet(meta, page);
}

/**
 * A run's recolouring under the palette `v`: null where the eyes stay red, else a function that
 * gives each sheet's copy, baked the first time a look asks for it (only the kinds that come).
 */
export function eyeRecolor(renderer: Renderer, v: Vision): ((sheet: MobSheet) => MobSheet) | null {
  const target = eyeTarget(v);
  if (target === null) return null;
  const copies = new Map<MobSheet, MobSheet>();
  return (sheet) => {
    let copy = copies.get(sheet);
    if (!copy) copies.set(sheet, copy = eyeSheet(renderer, sheet, target));
    return copy;
  };
}

/** Makes `look`'s `key` sheet the recoloured copy, baked when it is first read (a mob of that kind comes). */
export function lazyRecolor<T extends object, K extends keyof T>(look: T, key: K, recolor: (sheet: MobSheet) => MobSheet): T {
  const sheet = look[key] as unknown as MobSheet | undefined;
  if (!sheet) return look;
  let copy: MobSheet | null = null;
  Object.defineProperty(look, key, { enumerable: true, configurable: true, get: () => (copy ??= recolor(sheet)) });
  return look;
}
