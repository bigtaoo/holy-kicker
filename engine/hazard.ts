import { TRIG_ONE } from './math/trig';

// The late game's ground (docs/content.md "Map mechanics", "Late mobs"): danger on the ground
// that warns, then hurts, and things on the field the hero breaks by stepping into them. Split
// out of state.ts, which holds the arrays (SimState.hazards, props, altar).

/**
 * What a hazard is, for the view, the sounds and the hurt source: a mask dancer's strike, a trail
 * serpent's trail, a fuse ghost's blast, marsh gas, the ghost soldiers' march, a vent's eruption.
 */
export type HazardKind = 'mask' | 'trail' | 'fuse' | 'gas' | 'soldiers' | 'vent';

/**
 * Danger on the ground (systems/hazards.ts): `warn` ticks it only shows, then until `life` it
 * strikes every `every` ticks: players inside take `hurt` (a blow's base value, scaled by the
 * chapter like any other), and with `mobHurt` above 0 the horde inside loses that much health
 * (the map's own damage source). A circle of `radius` round (x, y), or with `len` above 0 a band
 * (a column): `radius` either side of the line through (x, y) along (dx, dy) / TRIG_ONE, `len`
 * along it each way, moving `speed` a tick along (dx, dy) once its warning is over.
 */
export interface Hazard {
  kind: HazardKind;
  x: number;
  y: number;
  radius: number;
  age: number;
  warn: number;
  life: number;
  every: number;
  hurt: number;
  mobHurt: number;
  dx: number;
  dy: number;
  speed: number;
  len: number;
}

/** A marsh gas bubble, an ice pillar (solid: heroes and mobs walk round it) or a ghost-fire vent (it cannot break). */
export type PropKind = 'bubble' | 'pillar' | 'vent';

/**
 * A thing on the field (systems/props.ts), not a foe: nothing aims at it. A hero touching it for
 * `hp` ticks breaks it, and so does a hazard that hurts mobs. A vent's `t` counts to its next eruption.
 */
export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  radius: number;
  hp: number;
  solid: boolean;
  t: number;
}

/** The incense altar (map 1): standing in its ring fills `t` toward MAP_RULES.altar.need; it goes out after `life` ticks. */
export interface Altar {
  x: number;
  y: number;
  t: number;
  life: number;
}

/** A circle hazard. */
export function circle(kind: HazardKind, x: number, y: number, radius: number, warn: number, life: number, every: number, hurt: number,
  mobHurt: number): Hazard {
  return { kind, x, y, radius, age: 0, warn, life, every, hurt, mobHurt, dx: 0, dy: 0, speed: 0, len: 0 };
}

/** Whether hazard `h` strikes this tick: past its warning, on its beat. */
export function striking(h: Hazard): boolean {
  return h.age >= h.warn && (h.age - h.warn) % h.every === 0;
}

/** A hero's running (maps.ts RUN): his eased step (x, y, FP a tick), ticks he kept running, and a mask dancer's slow left. */
export interface Run {
  x: number;
  y: number;
  t: number;
  slow: number;
}

/**
 * The ground of a run from act 2 (SimState.ground; missing before, in the sandbox and the arena,
 * so those runs keep the state and the replays they had): hazards, props, the altar, each hero's
 * running (by owner), altars paid, and ticks to the next prop.
 */
export interface Ground {
  hazards: Hazard[];
  props: Prop[];
  altar: Altar | null;
  runs: Run[];
  altars: number;
  propT: number;
}

export function newGround(players: number): Ground {
  const runs: Run[] = [];
  for (let i = 0; i < players; i++) runs.push({ x: 0, y: 0, t: 0, slow: 0 });
  return { hazards: [], props: [], altar: null, runs, altars: 0, propT: 0 };
}

/** Whether point (x, y), with a body of `pad` round it, stands in hazard h. */
export function inHazard(h: Hazard, x: number, y: number, pad = 0): boolean {
  const ox = x - h.x;
  const oy = y - h.y;
  if (h.len === 0) {
    const r = h.radius + pad;
    return ox * ox + oy * oy <= r * r;
  }
  // a band: `len` along its way (dx, dy), `radius` either side of it
  const along = Math.trunc((ox * h.dx + oy * h.dy) / TRIG_ONE);
  const across = Math.trunc((oy * h.dx - ox * h.dy) / TRIG_ONE);
  return Math.abs(along) <= h.len + pad && Math.abs(across) <= h.radius + pad;
}
