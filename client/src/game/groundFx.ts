import type { HazardKind, PropKind } from '@hk/engine';
import type { FxPool } from './fx';

// The late ground's moments (engine late.ts, props.ts; simEvents.ts calls these): a blow
// striking (a mask's spot, a fuse ghost's blast, a vent erupting, the first sting of marsh gas), a
// prop breaking, the incense altar lit and paid out, the ghost soldiers rising, and the late mobs
// winding up. Cold for the enemies' blows, warm gold only for the altar the hero earns.

const VIOLET = 0xb04cff;
const SOUL = 0xc8a8ff;
const TEAL = 0x58e4f4;
const GAS = 0x9cc4ac;
const ICE = 0xc8ecff;
const SMOKE = 0x8c96aa;
const GOLD = 0xf2b33d;
const GOLD_LIT = 0xfff0b0;

/** A burst's colour by hazard kind. */
const BURST: Record<HazardKind, number> = { mask: VIOLET, trail: VIOLET, fuse: TEAL, gas: GAS, soldiers: SMOKE, vent: TEAL };

/** A late blow struck at (x, y), `r` round: a flat ring out to its edge and sparks thrown up. */
export function burstFx(fx: FxPool, kind: HazardKind, x: number, y: number, r: number): void {
  const color = BURST[kind];
  fx.emit({ shape: 'ring', x, y, vx: 0, vy: 0, life: 0.32, size0: r * 0.4, size1: r * 2, rotation: 0, spin: 0, drag: 1, color,
    alpha: 0.9 });
  fx.emit({ shape: 'glow', x, y: y - 30, vx: 0, vy: 0, life: 0.25, size0: r * 1.6, size1: r * 0.6, rotation: 0, spin: 0, drag: 1, color,
    alpha: 0.6 });
  const n = kind === 'fuse' ? 12 : 8;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.4;
    const v = r * (1.1 + Math.random() * 0.8);
    fx.emit({
      shape: 'spark',
      x,
      y: y - 20,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v * 0.55 - 80,
      life: 0.4,
      size0: 16,
      size1: 5,
      rotation: a,
      spin: 4,
      drag: 0.08,
      color: k % 3 ? color : SOUL,
      alpha: 0.95,
    });
  }
  // a fuse ghost goes up in smoke, a vent throws its steam up
  if (kind === 'fuse' || kind === 'vent') smoke(fx, x, y, kind === 'fuse' ? 8 : 5, kind === 'fuse' ? SMOKE : ICE);
}

/** What flies off each map's breakable thing: glazed clay, reeds, snow, a paper robe, bones. */
const SHARDS: readonly number[] = [0xa9c0c4, 0x74886f, 0xdfe6f2, 0xc3c8d0, 0x9a98a8];

/** A jar, or what stands for one on map `map`, broke at (x, y): its shards fly low. */
export function jarBreakFx(fx: FxPool, map: number, x: number, y: number): void {
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI * (0.05 + 0.9 * Math.random());
    const v = 140 + Math.random() * 200;
    fx.emit({ shape: 'spark', x, y: y - 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45, size0: 22, size1: 8,
      rotation: Math.random() * Math.PI, spin: 9, drag: 0.07, color: SHARDS[map - 1], alpha: 1 });
  }
}

/** A prop broke at (x, y): a gas bubble bursts wet, an ice pillar shatters into shards. */
export function propBreakFx(fx: FxPool, kind: PropKind, x: number, y: number): void {
  if (kind === 'vent') return;
  const color = kind === 'bubble' ? GAS : ICE;
  const n = kind === 'bubble' ? 10 : 12;
  for (let k = 0; k < n; k++) {
    const a = -Math.PI * (0.1 + 0.8 * Math.random());
    const v = 180 + Math.random() * 220;
    fx.emit({
      shape: kind === 'bubble' ? 'puff' : 'spark',
      x,
      y: y - 50,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.5,
      size0: kind === 'bubble' ? 22 : 20,
      size1: 6,
      rotation: Math.random() * Math.PI,
      spin: kind === 'bubble' ? 0 : 10,
      drag: 0.06,
      color,
      alpha: 0.95,
    });
  }
  fx.emit({ shape: 'glow', x, y: y - 50, vx: 0, vy: 0, life: 0.22, size0: 170, size1: 60, rotation: 0, spin: 0, drag: 1, color,
    alpha: 0.7 });
}

/** The incense altar lit up at (x, y) (a warm call to stand in it) or paid out (gold sparks rising). */
export function altarFx(fx: FxPool, done: boolean, x: number, y: number): void {
  fx.emit({ shape: 'glow', x, y: y - 60, vx: 0, vy: 0, life: done ? 0.5 : 0.4, size0: done ? 320 : 220, size1: 80, rotation: 0, spin: 0,
    drag: 1, color: GOLD, alpha: 0.75 });
  if (!done) return;
  for (let k = 0; k < 14; k++) {
    const a = -Math.PI * (0.15 + 0.7 * Math.random());
    const v = 220 + Math.random() * 240;
    fx.emit({
      shape: 'spark',
      x,
      y: y - 70,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.7,
      size0: 18,
      size1: 6,
      rotation: a,
      spin: 6,
      drag: 0.05,
      color: k % 2 ? GOLD : GOLD_LIT,
      alpha: 1,
    });
  }
}

/** The ghost soldiers rose, their column's middle at (x, y): a grey dust cloud. */
export function soldiersFx(fx: FxPool, x: number, y: number): void {
  smoke(fx, x, y, 10, SMOKE);
}

/** A late mob wound up at (x, y): a mask dancer's violet flare, a fuse ghost's teal spark, a serpent's violet splash. */
export function lateMobFx(fx: FxPool, kind: 'maskMark' | 'fuseLit' | 'serpent', x: number, y: number): void {
  if (kind === 'fuseLit') {
    fx.emit({ shape: 'glow', x, y: y - 70, vx: 0, vy: 0, life: 0.3, size0: 140, size1: 50, rotation: 0, spin: 0, drag: 1, color: TEAL,
      alpha: 0.9 });
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI * (0.2 + 0.6 * Math.random());
      fx.emit({
        shape: 'spark',
        x,
        y: y - 80,
        vx: Math.cos(a) * 200,
        vy: Math.sin(a) * 200,
        life: 0.3,
        size0: 12,
        size1: 4,
        rotation: a,
        spin: 0,
        drag: 0.1,
        color: TEAL,
        alpha: 1,
      });
    }
    return;
  }
  if (kind === 'maskMark') {
    fx.emit({ shape: 'glow', x, y: y - 60, vx: 0, vy: 0, life: 0.35, size0: 200, size1: 70, rotation: 0, spin: 0, drag: 1, color: VIOLET,
      alpha: 0.75 });
    return;
  }
  fx.emit({ shape: 'ring', x, y, vx: 0, vy: 0, life: 0.35, size0: 30, size1: 170, rotation: 0, spin: 0, drag: 1, color: VIOLET, alpha: 0.85,
    aspect: 0.5 });
  smoke(fx, x, y, 6, SOUL);
}

function smoke(fx: FxPool, x: number, y: number, n: number, color: number): void {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.5;
    const v = 50 + Math.random() * 90;
    fx.emit({
      shape: 'puff',
      x,
      y: y - 30,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v * 0.5 - 70,
      life: 0.6,
      size0: 34,
      size1: 12,
      rotation: 0,
      spin: 0,
      drag: 0.05,
      color,
      alpha: 0.75,
    });
  }
}
