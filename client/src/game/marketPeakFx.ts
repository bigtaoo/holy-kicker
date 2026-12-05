import type { Graphics } from 'pixi.js';
import { FP, MARKET, PEAK, type Mob } from '@hk/engine';
import type { FxPool } from './fx';
import { lerpX, lerpY } from './fixedStep';

// The ghost market's and Demon Peak's newer mobs (engine market.ts, peak.ts): the chain between a
// Wuchang pair, an eye pillar's sweeping beam, a soul hook's line as it stares and its chain as it
// pulls (drawn every frame on the horde's ground marks), and the effects of their events: a pair
// coming in, the peddler turning up and getting away, a Wuchang raging, a drumbeat and a hook
// biting. Cold colours, with the red of a threat (threat.ts) on what hurts.

const OUTLINE = 0x140c18;
const RIM = 0xff2a2a;
const IRON = 0x5a6478;
const SOUL = 0xc8a8ff;
const VIOLET = 0xb04cff;
const JADE = 0x7fe8e0;
const SMOKE = 0x8c96aa;
/** Brads to radians. */
const BRAD = (Math.PI * 2) / 65536;
/** An eye pillar's beam turns this many brads a tick (engine peak.ts). */
const BEAM_STEP = Math.trunc(65536 / PEAK.eyepillar.turn);
/** Feet to chest: a chain or a line is held this high off the ground. */
const HELD = 50;

/**
 * Draws the lines of the mobs `mobs` on `g`, with the hero at (hx, hy) world units; true when it drew any.
 * A Wuchang's chain goes to its partner (its `vx`, the lower index draws it); a beam from a planted,
 * unstunned pillar along its angle; a hook's line toward the hero while it stares, its chain to him while it pulls.
 */
export function marketPeakLines(g: Graphics, mobs: readonly Mob[], alpha: number, hx: number, hy: number): boolean {
  let drew = false;
  for (let i = 0; i < mobs.length; i++) {
    const m = mobs[i];
    if (m.hp <= 0) continue;
    if (m.kind === 'wuchang') {
      const o = m.vx > i ? mobs[m.vx] : undefined;
      if (!o || o.kind !== 'wuchang' || o.hp <= 0) continue;
      chain(g, lerpX(m, alpha), lerpY(m, alpha) - HELD, lerpX(o, alpha), lerpY(o, alpha) - HELD, (MARKET.pair.width * 2) / FP);
      drew = true;
    } else if (m.kind === 'eyepillar' && m.t === 1 && m.stun === 0) {
      beam(g, lerpX(m, alpha), lerpY(m, alpha), (m.vx - m.vy * BEAM_STEP * (1 - alpha)) * BRAD);
      drew = true;
    } else if (m.kind === 'hook' && m.stun === 0 && (m.t < 0 || (m.t > 0 && m.t <= PEAK.hook.warn))) {
      const x = lerpX(m, alpha), y = lerpY(m, alpha);
      if (m.t < 0) chain(g, x, y - HELD, hx, hy - HELD, 16);
      else hookLine(g, x, y, m.vx / 1000, m.vy / 1000, 1 - (m.t - alpha) / PEAK.hook.warn);
      drew = true;
    }
  }
  return drew;
}

/** An iron chain from (x0, y0) to (x1, y1), `wide` world units across its links. */
function chain(g: Graphics, x0: number, y0: number, x1: number, y1: number, wide: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 1) return;
  g.moveTo(x0, y0).lineTo(x1, y1).stroke({ color: SOUL, width: wide * 0.9, alpha: 0.18, cap: 'round' });
  g.moveTo(x0, y0).lineTo(x1, y1).stroke({ color: OUTLINE, width: 12, alpha: 0.85, cap: 'round' });
  g.moveTo(x0, y0).lineTo(x1, y1).stroke({ color: IRON, width: 6, cap: 'round' });
  // links every so often along it
  const n = Math.max(2, Math.floor(len / 34));
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  for (let k = 1; k < n; k++) {
    const q = k / n;
    g.ellipse(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 10 * Math.abs(ux) + 5, 10 * Math.abs(uy) + 5).stroke({ color: OUTLINE, width: 4 });
  }
}

/** An eye pillar's beam from its foot at (x, y), at `a` radians: as long and wide as it hurts. */
function beam(g: Graphics, x: number, y: number, a: number): void {
  const len = PEAK.eyepillar.length / FP;
  const half = PEAK.eyepillar.width / FP;
  const c = Math.cos(a), s = Math.sin(a);
  const ex = x + c * len, ey = y + s * len;
  g.moveTo(x, y).lineTo(ex, ey).stroke({ color: OUTLINE, width: half * 2 + 8, alpha: 0.35, cap: 'round' });
  g.moveTo(x, y).lineTo(ex, ey).stroke({ color: RIM, width: half * 2, alpha: 0.35, cap: 'round' });
  g.moveTo(x, y).lineTo(ex, ey).stroke({ color: 0xffe4ec, width: half * 0.6, alpha: 0.9, cap: 'round' });
  g.circle(ex, ey, half * 0.8).fill({ color: RIM, alpha: 0.4 });
}

/** A soul hook's line from (x, y) along the unit (ux, uy), `k` (0..1) of the way to its throw. */
function hookLine(g: Graphics, x: number, y: number, ux: number, uy: number, k: number): void {
  const len = PEAK.hook.range / FP;
  const wide = (PEAK.hook.width * 2) / FP;
  k = Math.max(0, Math.min(1, k));
  const ex = x + ux * len, ey = y + uy * len;
  g.moveTo(x, y).lineTo(ex, ey).stroke({ color: OUTLINE, width: wide + 6, alpha: 0.3, cap: 'round' });
  g.moveTo(x, y).lineTo(ex, ey).stroke({ color: RIM, width: wide, alpha: 0.15, cap: 'round' });
  // the line fills in from the hook to its end as the throw nears
  g.moveTo(x, y).lineTo(x + (ex - x) * k, y + (ey - y) * k).stroke({ color: RIM, width: wide * 0.3, alpha: 0.85, cap: 'round' });
  g.circle(ex, ey, wide * 0.5).stroke({ color: RIM, width: 4, alpha: 0.4 + 0.5 * k });
}

/** A Wuchang pair came in around (x, y): a cold smoke ring. */
export function pairFx(fx: FxPool, x: number, y: number): void {
  fx.emit({ shape: 'ring', x, y: y - 30, vx: 0, vy: 0, life: 0.45, size0: 60, size1: 300, rotation: 0, spin: 0, drag: 1, color: SMOKE, alpha: 0.7, aspect: 0.5 });
}

/** The peddler turned up at (x, y): a jade glint, so the hero sees his prize. */
export function peddlerFx(fx: FxPool, x: number, y: number): void {
  fx.emit({ shape: 'glow', x, y: y - 50, vx: 0, vy: 0, life: 0.35, size0: 180, size1: 60, rotation: 0, spin: 0, drag: 1, color: JADE, alpha: 0.8 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    fx.emit({
      shape: 'spark', x, y: y - 50, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, life: 0.4, size0: 16, size1: 6,
      rotation: a, spin: 6, drag: 0.08, color: JADE, alpha: 0.95,
    });
  }
}

/** The peddler got away at (x, y): it vanishes in a puff of smoke. */
export function escapeFx(fx: FxPool, x: number, y: number): void {
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.random() * 0.4;
    const v = 60 + Math.random() * 80;
    fx.emit({
      shape: 'puff', x, y: y - 50, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 60, life: 0.55, size0: 30, size1: 10,
      rotation: 0, spin: 0, drag: 0.06, color: SMOKE, alpha: 0.8,
    });
  }
}

/** A Wuchang's partner fell at (x, y): a violet flare as it rages. */
export function rageFx(fx: FxPool, x: number, y: number): void {
  fx.emit({ shape: 'glow', x, y: y - 60, vx: 0, vy: 0, life: 0.3, size0: 200, size1: 80, rotation: 0, spin: 0, drag: 1, color: VIOLET, alpha: 0.7 });
  fx.emit({ shape: 'ring', x, y: y - 20, vx: 0, vy: 0, life: 0.3, size0: 40, size1: 200, rotation: 0, spin: 0, drag: 1, color: VIOLET, alpha: 0.8, aspect: 0.5 });
}

/** A drum demon beat at (x, y): a ring out to `r`, how far its haste reaches. */
export function drumFx(fx: FxPool, x: number, y: number, r: number): void {
  for (let k = 0; k < 2; k++) {
    fx.emit({
      shape: 'ring', x, y, vx: 0, vy: 0, life: 0.35 + k * 0.12, size0: 40, size1: r * 2 * (1 - k * 0.15),
      rotation: 0, spin: 0, drag: 1, color: k ? SOUL : VIOLET, alpha: 0.75 - k * 0.25, aspect: 0.45,
    });
  }
}

/** A soul hook bit the hero at (x, y): a violet snap. */
export function hookedFx(fx: FxPool, x: number, y: number): void {
  fx.emit({ shape: 'glow', x, y: y - 50, vx: 0, vy: 0, life: 0.14, size0: 140, size1: 50, rotation: 0, spin: 0, drag: 1, color: SOUL, alpha: 0.9 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.random() * 0.5;
    fx.emit({
      shape: 'spark', x, y: y - 50, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, life: 0.25, size0: 14, size1: 4,
      rotation: a, spin: 0, drag: 0.1, color: k % 2 ? SOUL : IRON, alpha: 0.95,
    });
  }
}
