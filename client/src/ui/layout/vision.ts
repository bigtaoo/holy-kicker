// Colour vision (docs/design.md "Accessibility"): the colours that carry meaning, danger and rarity,
// in the player's chosen palette, and the simulation of colour blindness that tests check them by.
// Pure, so it is tested without Pixi; the views read the palette in force through the getters.

import type { Vision } from '../../meta/prefs';

export type { Vision };

/** The kinds of dichromacy the simulation knows (Machado, Oliveira and Fernandes 2009, severity 1). */
export type Dichromacy = 'protan' | 'deutan' | 'tritan';

/** Who each palette is for: red–green covers both protans and deutans. */
export const SIMULATED: Record<Vision, readonly Dichromacy[]> = {
  normal: [],
  redGreen: ['protan', 'deutan'],
  blueYellow: ['tritan'],
};

const MACHADO: Record<Dichromacy, readonly number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};

const decode = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const encode = (v: number) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function linear(color: number): [number, number, number] {
  return [decode((color >> 16) & 255), decode((color >> 8) & 255), decode(color & 255)];
}

function simLinear(color: number, kind: Dichromacy | null): [number, number, number] {
  const l = linear(color);
  if (!kind) return l;
  const m = MACHADO[kind];
  return [0, 1, 2].map((i) => clamp01(m[i * 3] * l[0] + m[i * 3 + 1] * l[1] + m[i * 3 + 2] * l[2])) as [number, number, number];
}

/** `color` as someone with `kind` colour blindness sees it. */
export function simulate(color: number, kind: Dichromacy): number {
  const [r, g, b] = simLinear(color, kind);
  return (encode(r) << 16) | (encode(g) << 8) | encode(b);
}

function lab([r, g, b]: [number, number, number]): [number, number, number] {
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** How far apart two colours look (CIE76 ΔE), to someone with `kind` colour blindness, or normal vision for null. */
export function deltaE(a: number, b: number, kind: Dichromacy | null = null): number {
  const p = lab(simLinear(a, kind));
  const q = lab(simLinear(b, kind));
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/**
 * The gear tiers' colours, common to legendary: one palette per vision. The usual one leans on
 * green against grey and gold and on blue against purple, which red–green colour blindness
 * merges; the others keep the same families and move them apart in lightness and along the axis
 * the player still sees (the tier dots beside them are a second cue, gearDoll.ts).
 */
export const TIER_PALETTES: Record<Vision, readonly number[]> = {
  normal: [0xa0a8a4, 0x5ccf6a, 0x4f9df0, 0xb06cf0, 0xffd040, 0xff7a3a, 0xff4f8a, 0x6ff2ff],
  redGreen: [0xa0a8a4, 0x5ccf6a, 0x7dabf2, 0x8b5fef, 0xffd23d, 0xe66730, 0xe8376c, 0x6ff2ff],
  blueYellow: [0xa0a8a4, 0x3fc963, 0x728ad7, 0xb06cf0, 0xffd040, 0xff8b43, 0xfb407e, 0x77f7ff],
};

/** The danger red of the usual palette (ground decals, the threat mobs' rim, the eyes). */
export const DANGER_RED = 0xff2a2a;
/** Danger for red–green colour blindness: a cold magenta, still apart from the warm hero and the ground. */
export const DANGER_MAGENTA = 0xff3ad0;

/** The colour danger is drawn in: red, magenta where red would sink into the greens and greys. */
export function dangerColor(v: Vision): number {
  return v === 'redGreen' ? DANGER_MAGENTA : DANGER_RED;
}

/** Whether danger also carries a shape cue: stripes in decals, a second outline on rims. */
export function dangerShapes(v: Vision): boolean {
  return v !== 'normal';
}

let current: Vision = 'normal';
const listeners: ((v: Vision) => void)[] = [];

/** The palette in force (the shell sets it from the save's prefs). */
export function setVision(v: Vision): void {
  if (v === current) return;
  current = v;
  for (const cb of listeners) cb(v);
}

export function vision(): Vision {
  return current;
}

/** Calls `cb` whenever the palette changes (the gear's tier colours follow it). */
export function onVision(cb: (v: Vision) => void): void {
  listeners.push(cb);
}
