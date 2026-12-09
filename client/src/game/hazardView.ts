import type { Graphics } from 'pixi.js';
import { FP, LATE, MAP_RULES, TRIG_ONE, type Altar, type Hazard, type Mob } from '@hk/engine';
import { lerpX, lerpY } from './fixedStep';
import { fusePhase, hazardGlow, warnShare } from './groundLook';
import { beatRing, disc, lane } from './telegraph';

// The late ground's floor, redrawn each frame on one Graphics (docs/content.md "Map mechanics",
// "Late mobs"; docs/art-direction.md "Telegraphs"): a decal for what is coming, a glow for what
// hurts now. Every warning is the danger-red decal (telegraph.ts disc and lane) filling in like a
// timer; once it strikes, a lasting hazard glows in its own cold colour (a serpent's violet slick,
// marsh gas, the soldiers' grey dust) and a one-off blow shows as its burst (groundFx.ts). The
// incense altar is the hero's: warm gold.

/** The serpent's slick and the gas cloud, cold violet and green-grey (enemies stay cold). */
const SLICK = 0x5a34b0;
const SLICK_LIT = 0xa47cf0;
const GAS = 0x6f9882;
const GAS_LIT = 0xb4d8c0;
const ALTAR = 0xf2b33d;
const ALTAR_LIT = 0xfff0b0;
/** A ring to show a mask dancer winding up, at its feet. */
const DANCE = 90;

/** One hazard, `alpha` of the way through the tick. */
export function drawHazard(g: Graphics, h: Hazard, alpha: number): void {
  const age = h.age + alpha;
  const w = warnShare(age, h.warn);
  if (h.len > 0) return soldiers(g, h, alpha, age, w);
  const x = h.x / FP;
  const y = h.y / FP;
  const r = h.radius / FP;
  // a fuse's blast is over in a tick: its burst shows it (groundFx.ts)
  if (h.kind === 'fuse') return;
  if (w < 1) return disc(g, x, y, r, w);
  const glow = hazardGlow(age, h.warn, h.life);
  if (h.kind === 'trail') {
    g.circle(x, y, r).fill({ color: SLICK, alpha: 0.34 * glow });
    g.circle(x, y, r * 0.55).fill({ color: SLICK_LIT, alpha: 0.22 * glow });
  } else if (h.kind === 'gas') {
    // a cloud lying on the floor, a ring welling out of it on each sting
    const q = h.every > 0 ? ((age - h.warn) % h.every) / h.every : 0;
    g.circle(x, y, r).fill({ color: GAS, alpha: 0.26 * glow });
    g.circle(x, y, r * 0.6).fill({ color: GAS_LIT, alpha: 0.16 * glow });
    g.circle(x, y, r * (0.55 + 0.45 * q)).stroke({ color: GAS_LIT, width: 6, alpha: 0.5 * (1 - q) * glow });
  }
  // a mask's and a vent's strike is a tick long: the burst carries it
}

/**
 * The ghost soldiers' column: while it waits to set off, a red lane from its head over the way it
 * will march; on the march the lane over the way still ahead, and the men themselves (propView.ts)
 * are what hurts (a tinted band under them read as a hard grey box).
 */
function soldiers(g: Graphics, h: Hazard, alpha: number, age: number, w: number): void {
  const ux = h.dx / TRIG_ONE;
  const uy = h.dy / TRIG_ONE;
  const { x, y } = bandMiddle(h, alpha);
  const l = h.len / FP;
  const r = h.radius / FP;
  const marching = age >= h.warn;
  const left = (marching ? h.life - age : h.life - h.warn) * (h.speed / FP);
  if (left > 0) lane(g, x + ux * l, y + uy * l, ux, uy, left + r, r, marching ? 1 : w, 'arrow');
}

/** Where a band's middle is drawn, world units: between the last tick's place and this one's. */
export function bandMiddle(h: Hazard, alpha: number): { x: number; y: number } {
  const back = h.age > h.warn && h.speed > 0 ? (h.speed * (1 - alpha)) / FP : 0;
  return { x: h.x / FP - (h.dx / TRIG_ONE) * back, y: h.y / FP - (h.dy / TRIG_ONE) * back };
}

/**
 * A late mob about to act: a fuse ghost's blast round it while lit or counting down, and its dash
 * lane with the blast at its end once it runs; a mask dancer's violet wind-up at its feet (the
 * spot it will strike is its hazard's disc).
 */
export function drawLateMark(g: Graphics, m: Mob, alpha: number): void {
  if (m.hp <= 0 || m.t === 0) return;
  const x = lerpX(m, alpha);
  const y = lerpY(m, alpha);
  if (m.kind === 'mask') {
    if (m.t < 0) beatRing(g, x, y, DANCE, (((-m.t + alpha) % 8) + 8) % 8 / 8);
    return;
  }
  if (m.kind !== 'fuse') return;
  const k = LATE.fuse;
  const f = fusePhase(m.t, k.warn, k.dash, k.mark);
  const r = k.radius / FP;
  if (f.phase === 'lit' || f.phase === 'count') return disc(g, x, y, r, f.k);
  if (f.phase !== 'dash') return;
  // it blows where the dash ends, or on the hero first if he is in its way
  const ex = (m.x + m.vx * -m.t) / FP;
  const ey = (m.y + m.vy * -m.t) / FP;
  const len = Math.hypot(ex - x, ey - y);
  // as wide as its reach on a hero
  if (len > 1) lane(g, x, y, (ex - x) / len, (ey - y) / len, len, k.hit / FP, f.k, 'arrow');
  disc(g, ex, ey, r, f.k);
}

/** The incense altar: a warm ring dimming as it burns out, its arc filling while a hero stands in it. */
export function drawAltar(g: Graphics, a: Altar): void {
  const k = MAP_RULES.altar;
  const x = a.x / FP;
  const y = a.y / FP;
  const r = k.radius / FP;
  const life = Math.min(1, a.life / (k.life / 4));
  g.circle(x, y, r).fill({ color: ALTAR, alpha: 0.12 * life }).stroke({ color: ALTAR, width: 8, alpha: 0.4 + 0.5 * life });
  // moveTo first: an arc continues the path it is added to, and a stroke's path would run a line from its last point
  if (a.t > 0)
    g.moveTo(x, y - (r - 14)).arc(x, y, r - 14, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * a.t) / k.need).stroke({ color: ALTAR_LIT,
      width: 14, alpha: 0.9 });
}
