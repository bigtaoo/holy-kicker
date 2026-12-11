import { perTick, ticks, toFp } from './math/fixed';

// The rules of engine 65's three spells (docs/cards.md); their levels are SPELL_LEVELS' rows in content.ts.

/** Stone Lions (systems/guardians.ts): summons trotting at the hero's side, pouncing on what comes near. */
export const LIONS = {
  /** They keep this far from the hero, spread evenly round him, trotting at up to `trot` a tick. */
  ring: toFp(160),
  trot: perTick(700),
  /** A lion pounces at the enemy nearest to it within `reach`; the leap takes `leap`. */
  reach: toFp(700),
  leap: ticks(0.35),
  /** Golden Lions: a pounce that fells leaps again at once, up to this many times. */
  chain: 2,
  /** A lion that strays this far from the hero (he ran on) comes back to his side at once. */
  leash: toFp(1400),
};

/** Wooden Men (systems/guardians.ts): summons planted at the crowd, solid, sweeping with their arms. */
export const WOODEN = {
  /** Planted this far from the hero toward the densest crowd within `reach`; more than one stand `spread` brads apart round him. */
  plant: toFp(220),
  reach: toFp(600),
  spread: 7282,
  /** The arms sweep every `spin`; mobs are kept `body` from the post. */
  spin: ticks(0.5),
  body: toFp(55),
  /** Wooden Lane: its three posts stand in a row `gap` apart, pull the mobs within `pull` at `pullSpeed`, and burst as they sink. */
  gap: toFp(170),
  pull: toFp(300),
  pullSpeed: perTick(40),
  sinkRadius: toFp(260),
  sinkPercent: 200,
};

/** Sky Lanterns (systems/guardians.ts): lanterns drifting to the crowds and burning where they come down. */
export const LANTERNS = {
  /** Each picks a different crowd within `reach`, drifting there for `drift`. */
  reach: toFp(800),
  drift: ticks(1),
  /** Lantern Festival: each lands with a blast of this share of its damage. */
  landPercent: 150,
};

/** A Stone Lion of a hero: trotting at his side, or `leap` ticks short of landing a pounce from (x0, y0) on (tx, ty). */
export interface Lion {
  id: number;
  owner: number;
  x: number;
  y: number;
  leap: number;
  x0: number;
  y0: number;
  tx: number;
  ty: number;
  /** The landing blast's radius and damage percent, set at the pounce. */
  radius: number;
  damage: number;
  /** Golden Lions: the pounces it may still chain after this one. */
  chain: number;
}

/** A Wooden Man planted at (x, y): stands `life` ticks, sweeping every enemy within `radius` when `next` runs out. */
export interface Dummy {
  id: number;
  owner: number;
  x: number;
  y: number;
  age: number;
  life: number;
  radius: number;
  damage: number;
  next: number;
  /** Wooden Lane: pulls the mobs near and bursts as it sinks. */
  lane: boolean;
}

/** A Sky Lantern drifting from (x0, y0) to (tx, ty), `t` ticks into its flight; its fire is `radius`, `life`, `damage`. */
export interface Lantern {
  id: number;
  owner: number;
  x0: number;
  y0: number;
  tx: number;
  ty: number;
  t: number;
  radius: number;
  life: number;
  damage: number;
  /** Lantern Festival: the landing blast's damage percent, 0 for none. */
  blast: number;
}
