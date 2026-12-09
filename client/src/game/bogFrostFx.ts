import type { FxPool } from './fx';

// The effects of the marsh's and the snow's newer mobs (engine bog.ts, frost.ts): a ring of
// mosquitoes closing in, a leech's splash as it latches on, a snowball bursting on the hero
// and an ice tomb's ice shattering as its jiangshi breaks out. Cold colours only (enemies).

const VIOLET = 0xb04cff;
const SWAMP = 0x8fc8b8;
const SNOW = 0xe8f2ff;
const ICE = 0x9fd4f4;

/** A mosquito ring comes in around the hero at (x, y), `r` world units out: a dark ring closing. */
export function mosquitoFx(fx: FxPool, x: number, y: number, r: number): void {
  for (let k = 0; k < 2; k++) {
    fx.emit({
      shape: 'ring',
      x,
      y: y - 20,
      vx: 0,
      vy: 0,
      life: 0.5 + k * 0.15,
      size0: r * 2 * (1.05 - k * 0.1),
      size1: r * 1.2,
      rotation: 0,
      spin: 0,
      drag: 1,
      color: k ? SWAMP : VIOLET,
      alpha: 0.6 - k * 0.2,
      aspect: 0.55,
    });
  }
}

/** A leech latched on at (x, y): a little swamp splash. */
export function latchFx(fx: FxPool, x: number, y: number): void {
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI * (0.15 + 0.7 * (k / 4));
    fx.emit({
      shape: 'puff',
      x,
      y: y - 20,
      vx: Math.cos(a) * 140,
      vy: Math.sin(a) * 120,
      life: 0.3,
      size0: 12,
      size1: 4,
      rotation: 0,
      spin: 0,
      drag: 0.08,
      color: SWAMP,
      alpha: 0.9,
    });
  }
}

/** A snowball burst at (x, y): a ring of snow and lumps flying off. */
export function snowburstFx(fx: FxPool, x: number, y: number): void {
  fx.emit({ shape: 'ring', x, y: y - 40, vx: 0, vy: 0, life: 0.3, size0: 40, size1: 220, rotation: 0, spin: 0, drag: 1, color: SNOW,
    alpha: 0.9, aspect: 0.6 });
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + Math.random() * 0.4;
    const v = 180 + Math.random() * 160;
    fx.emit({
      shape: 'puff',
      x,
      y: y - 40,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v * 0.6 - 80,
      life: 0.45,
      size0: 22,
      size1: 6,
      rotation: 0,
      spin: 0,
      drag: 0.06,
      color: SNOW,
      alpha: 0.95,
    });
  }
}

/** An ice tomb broke at (x, y): shards of ice burst off it. */
export function thawFx(fx: FxPool, x: number, y: number): void {
  fx.emit({ shape: 'glow', x, y: y - 50, vx: 0, vy: 0, life: 0.16, size0: 140, size1: 60, rotation: 0, spin: 0, drag: 1, color: ICE,
    alpha: 0.8 });
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI * (0.05 + 0.9 * Math.random());
    const v = 200 + Math.random() * 220;
    fx.emit({
      shape: 'spark',
      x,
      y: y - 50,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.45,
      size0: 22,
      size1: 8,
      rotation: Math.random() * Math.PI,
      spin: 10,
      drag: 0.06,
      color: k % 3 ? ICE : SNOW,
      alpha: 0.95,
    });
  }
}
