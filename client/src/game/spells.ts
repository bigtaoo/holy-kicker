import { CORGI, CORGI_FX } from './corgiFx';
import { FX_TIER, type FxPool } from './fx';
import { byHeat } from './fxHeat';

// Spell effects for the area-damage stress test, emitted as pool particles. Pure, so their
// particle counts and fill can be tested without Pixi.
//
// Rings come two ways. 'quad' is one ring sprite scaled to the full diameter: one particle,
// but the GPU shades the whole (2r)^2 square, most of it transparent. 'band' builds the ring
// from short bar segments along the circle, so only the band itself is shaded.

export type RingMode = 'band' | 'quad';

const SEGMENTS = 28;
/** Segment length over the arc it covers, so neighbours overlap a little. */
const OVERLAP = 1.12;

/** An expanding ring from radius r0 to r1 over `life` seconds; `thick` is band over radius. */
export function nova(pool: FxPool, x: number, y: number, r0: number, r1: number, life: number, color: number, mode: RingMode, thick = 0.12,
  alpha = 0.9): void {
  if (mode === 'quad') {
    pool.emit({ shape: 'ring', x, y, vx: 0, vy: 0, life, size0: r0 * 2.2, size1: r1 * 2.2, rotation: 0, spin: 0, drag: 1, color, alpha });
    return;
  }
  const arc = ((Math.PI * 2) / SEGMENTS) * OVERLAP;
  for (let i = 0; i < SEGMENTS; i++) {
    const a = (i / SEGMENTS) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const v = (r1 - r0) / life;
    pool.emit({
      shape: 'band',
      x: x + c * r0,
      y: y + s * r0,
      vx: c * v,
      vy: s * v,
      life,
      size0: r0 * arc,
      size1: r1 * arc,
      aspect: thick / arc,
      rotation: a + Math.PI / 2,
      spin: 0,
      drag: 1,
      color,
      alpha,
    });
  }
}

/**
 * How much longer the corgi's cluster bomb goes off than the monk's, and its mobs flinch: its
 * blast was over before it could be seen.
 */
export const BOOM_SLOW = CORGI ? 2 : 1;

/**
 * How a blast is split between the layers. Only a small core and the sparks go over the figures;
 * the blast's light, its shock ring and its smoke lie on the ground under the mobs and the gems
 * (Game's ground layer), so a screen full of Thunder Rain still shows what stands in it. A bomblet
 * gets `small` of the sparks and smoke; a hot battle fewer still (fxHeat.ts).
 */
export const BLAST = {
  /** The core over the figures: its diameter over the radius, cold and hot, and its life (s). */
  core: [0.8, 0.5] as const,
  coreLife: 0.1,
  /** The light on the ground and its shock ring: peak opacity (the ring's cold and hot). */
  light: 0.6,
  ring: [0.9, 0.55] as const,
  sparks: [12, 5] as const,
  smoke: [10, 5] as const,
  small: 0.5,
};

/**
 * A meteor or bomb landing (`small`: a bomblet) on `pool`, over the figures, and `ground`, under
 * them: a flash, a shock ring, smoke and sparks; `slow` times as long (the smoke drifting as far).
 */
export function explosion(pool: FxPool, ground: FxPool, rand: () => number, x: number, y: number, r: number, mode: RingMode, slow = 1,
  small = false): void {
  const heat = pool.heat;
  const share = small ? BLAST.small : 1;
  ground.emit({ shape: 'glow', x, y, vx: 0, vy: 0, life: 0.22 * slow, size0: r * 1.4, size1: r * 2, rotation: 0, spin: 0, drag: 1,
    color: 0xffe6a0, alpha: BLAST.light }, FX_TIER.hero);
  nova(ground, x, y, r * 0.2, r * 1.1, 0.3 * slow, 0xfff2c8, mode, 0.16, byHeat(heat, BLAST.ring[0], BLAST.ring[1]));
  const core = r * byHeat(heat, BLAST.core[0], BLAST.core[1]);
  pool.emit({ shape: 'glow', x, y: y - r * 0.2, vx: 0, vy: 0, life: BLAST.coreLife * slow, size0: core, size1: core * 0.5, rotation: 0,
    spin: 0, drag: 1, color: 0xfff8e0, alpha: 0.9 });
  const smoke = Math.round(byHeat(heat, BLAST.smoke[0], BLAST.smoke[1]) * share);
  for (let i = 0; i < smoke; i++) {
    const a = rand() * Math.PI * 2;
    const v = r * (0.6 + rand() * 0.8);
    ground.emit({
      shape: 'puff',
      x,
      y: y - r * 0.15,
      vx: (Math.cos(a) * v) / slow,
      vy: (Math.sin(a) * v * 0.6 - r * 0.4) / slow,
      life: (0.5 + rand() * 0.3) * slow,
      size0: r * 0.35,
      size1: r * 0.8,
      rotation: rand() * Math.PI,
      spin: (rand() - 0.5) * 2,
      drag: 0.1,
      color: i % 2 ? 0x7d6f86 : 0x5d5f73,
      alpha: 0.7,
    }, true);
  }
  const sparks = Math.round(byHeat(heat, BLAST.sparks[0], BLAST.sparks[1]) * share);
  for (let i = 0; i < sparks; i++) {
    const a = rand() * Math.PI * 2;
    const v = r * (2 + rand() * 2);
    pool.emit({
      shape: 'spark',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: (0.3 + rand() * 0.15) * slow,
      size0: 34,
      size1: 6,
      rotation: rand() * Math.PI,
      spin: (rand() - 0.5) * 20,
      drag: 0.03,
      color: 0xffd36a,
      alpha: 1,
    }, true);
  }
}

/** The Mountain Palm's stone hand sinking into its print: a low ring of stone dust round its base. */
export function rubble(pool: FxPool, rand: () => number, x: number, y: number, r: number): void {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.5;
    const c = Math.cos(a);
    const v = r * (0.5 + rand() * 0.4);
    pool.emit({
      shape: 'puff',
      x: x + c * r * 0.3,
      y: y + Math.sin(a) * r * 0.12,
      vx: c * v,
      vy: Math.sin(a) * v * 0.35 - r * 0.25,
      life: 0.45 + rand() * 0.25,
      size0: r * 0.25,
      size1: r * 0.55,
      rotation: rand() * Math.PI,
      spin: (rand() - 0.5) * 2,
      drag: 0.08,
      color: i % 2 ? 0x8c8a8f : 0x6c6b74,
      alpha: 0.6,
    }, true);
  }
}

/** The Endless Chain's bolts are gold and thicker (the corgi's Tesla Storm: white-hot cyan). */
const BOLT = { color: 0xc8f0ff, spark: 0xe0f8ff, width: 16 };
const GOLD_BOLT = CORGI ? { color: CORGI_FX.cyan, spark: CORGI_FX.cyanPale, width: 24 } : { color: 0xffe070, spark: 0xfff4c0, width: 24 };

/**
 * A lightning bolt from (x0, y0) to (x1, y1): a few jagged bar segments and a spark at the end;
 * `gold` for the Endless Chain.
 */
export function bolt(pool: FxPool, rand: () => number, x0: number, y0: number, x1: number, y1: number, gold = false): void {
  const look = gold ? GOLD_BOLT : BOLT;
  const n = 4;
  const nx = -(y1 - y0);
  const ny = x1 - x0;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const j = i === n ? 0 : (rand() - 0.5) * 0.25;
    const qx = x0 + (x1 - x0) * t + nx * j;
    const qy = y0 + (y1 - y0) * t + ny * j;
    const len = Math.hypot(qx - px, qy - py) * 1.08;
    pool.emit({
      shape: 'band',
      x: (px + qx) / 2,
      y: (py + qy) / 2,
      vx: 0,
      vy: 0,
      life: 0.16,
      size0: len,
      size1: len,
      aspect: look.width / Math.max(1, len),
      rotation: Math.atan2(qy - py, qx - px),
      spin: 0,
      drag: 1,
      color: look.color,
      alpha: 1,
    });
    px = qx;
    py = qy;
  }
  const spark = gold ? 1.3 : 1;
  pool.emit({ shape: 'glow', x: x1, y: y1, vx: 0, vy: 0, life: 0.16, size0: 70 * spark, size1: 110 * spark, rotation: 0, spin: 0, drag: 1,
    color: look.spark, alpha: 0.9 });
}

/** Light motes rising from a ground field of radius r, in two alternating colours. */
export function fieldMotes(pool: FxPool, rand: () => number, x: number, y: number, r: number, n: number,
  colors: readonly [number, number] = [0xffc860, 0xfff0a8]): void {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * r;
    pool.emit({
      shape: 'glow',
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d * 0.45,
      vx: 0,
      vy: -120 - rand() * 120,
      life: 0.6 + rand() * 0.4,
      size0: 28,
      size1: 8,
      rotation: 0,
      spin: 0,
      drag: 1,
      color: colors[i % 2],
      alpha: 0.9,
    }, true);
  }
}

/** The Heavenly Seal's burst colours: vermilion and gold (the corgi's missile: orange and white-hot). */
const SEAL = CORGI
  ? { ring: CORGI_FX.orange, glow: CORGI_FX.hot, spark: CORGI_FX.laserCore }
  : { ring: 0xff5a3c, glow: 0xffd36a, spark: 0xfff0b0 };

/**
 * A Heavenly Seal bursting where its talisman struck (`y` on the ground, `lift` up to where it
 * hangs): like a blast, its light and thick ring lie on `ground` under the mobs and the gems, and
 * only a short core and the scraps go over them on `pool`.
 */
export function sealBurst(pool: FxPool, ground: FxPool, rand: () => number, x: number, y: number, r: number, mode: RingMode,
  lift = 0): void {
  ground.emit({ shape: 'glow', x, y, vx: 0, vy: 0, life: 0.18, size0: r * 1.2, size1: r * 1.8, rotation: 0, spin: 0, drag: 1,
    color: SEAL.glow, alpha: BLAST.light }, FX_TIER.hero);
  nova(ground, x, y, r * 0.3, r, 0.24, SEAL.ring, mode, 0.22);
  const top = y - lift;
  pool.emit({ shape: 'glow', x, y: top, vx: 0, vy: 0, life: BLAST.coreLife, size0: r * 0.6, size1: r * 0.3, rotation: 0, spin: 0, drag: 1,
    color: SEAL.spark, alpha: 0.9 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rand() * 0.6;
    const v = r * (2.2 + rand() * 1.2);
    pool.emit({
      shape: 'spark',
      x,
      y: top,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.22 + rand() * 0.1,
      size0: 30,
      size1: 6,
      rotation: a,
      spin: 0,
      drag: 0.05,
      color: SEAL.spark,
      alpha: 1,
    }, true);
  }
}

/** A streak left behind a flying knife of the Thousand Blades. */
export function bladeTrail(pool: FxPool, x: number, y: number, angle: number): void {
  pool.emit({ shape: 'band', x, y, vx: 0, vy: 0, life: 0.14, size0: 70, size1: 30, aspect: 0.18, rotation: angle, spin: 0, drag: 1,
    color: CORGI ? CORGI_FX.cyanPale : 0xfff0c8, alpha: 0.55 }, true);
}

/** A cymbal glancing off a foe to the next: a small flash and three sparks, cut first on a busy screen. */
export function clang(pool: FxPool, rand: () => number, x: number, y: number): void {
  const color = CORGI ? CORGI_FX.cyanPale : 0xfff0b0;
  pool.emit({ shape: 'glow', x, y, vx: 0, vy: 0, life: 0.12, size0: 50, size1: 70, rotation: 0, spin: 0, drag: 1, color, alpha: 0.6 });
  for (let i = 0; i < 3; i++) {
    const a = rand() * Math.PI * 2;
    const v = 260 + rand() * 160;
    pool.emit({ shape: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.16, size0: 22, size1: 5, rotation: a, spin: 0,
      drag: 0.05, color, alpha: 0.9 });
  }
}
