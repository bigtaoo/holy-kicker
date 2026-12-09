import type { Body } from './state';

// The spells' shots in the simulation state (state.ts): palms, cymbals, darts, talismans, bombs, knives, rings,
// beads, lotus seeds and bowls. Split out of state.ts, which re-exports them.

/** A palm on its way down: it lands on (x, y) when `t` runs out. */
export interface Palm {
  owner: number;
  x: number;
  y: number;
  radius: number;
  damage: number;
  /** Ticks until it lands. */
  t: number;
  /** Mountain Palm: the pinning print's life once it lands; 0 for a plain palm. */
  print: number;
}

/** A thrown cymbal: flies straight and hits everything it passes, each target once. */
export interface Cymbal extends Body {
  id: number;
  owner: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  age: number;
  life: number;
  /** Targets it already hit (combat.ts numbering), so each is hit once. */
  hit: number[];
  /** Cymbal Wheel: circles its owner at this radius forever (0 for a thrown one). */
  orbit: number;
  /** Angle around the owner, brads. */
  angle: number;
  /** The target it was thrown at (combat.ts numbering), and the ricochets left after striking it. */
  aim: number;
  bounces: number;
}

/** A halo needle or a lotus petal (systems/darts.ts): pierces, hitting each target once. */
export interface Dart extends Body {
  id: number;
  owner: number;
  kind: 'needle' | 'petal';
  /** Heading, brads; a homing one (Lotus Path's petals) turns up to `turn` a tick toward the nearest target. */
  dir: number;
  speed: number;
  turn: number;
  radius: number;
  damage: number;
  age: number;
  life: number;
  hit: number[];
}

/** A demon-binding talisman: fans out, then homes on its target and strikes once. */
export interface Talisman extends Body {
  id: number;
  owner: number;
  /** Heading, brads. */
  dir: number;
  /** The target it homes on (combat.ts numbering) and where that target was last tick. */
  target: number;
  tx: number;
  ty: number;
  radius: number;
  damage: number;
  age: number;
  life: number;
  /** The Heavenly Seal's radius when it strikes (evolved), 0 for none. */
  seal: number;
}

/** A bomb in the air from (x0, y0) to (x, y), landing when `t` runs out; bomblets do not split. */
export interface Bomb {
  owner: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  t: number;
  radius: number;
  damage: number;
  /** Bomblets it scatters on landing (0 for a bomblet). */
  split: number;
}

/** A knife of the Blade Circle: circles its owner in `slot`, or flies out once volleyed. */
export interface Knife extends Body {
  id: number;
  owner: number;
  slot: number;
  /** 0 while circling. */
  vx: number;
  vy: number;
  flying: boolean;
  /** Thrown by the Thousand Blades: flies back to its owner after KNIVES.life. */
  returns: boolean;
  radius: number;
  damage: number;
  age: number;
  /** Targets hit (cleared every KNIVES.rehit while circling). */
  hit: number[];
}

/** A wooden fish's sound ring: grows from where it was tapped and hits each target once. */
export interface Ring {
  id: number;
  owner: number;
  x: number;
  y: number;
  radius: number;
  reach: number;
  damage: number;
  /** Ticks it stuns what it hits (0 for an ordinary ring). */
  stun: number;
  /** Targets it already hit (combat.ts numbering). */
  hit: number[];
  /** Great Bell (forms.ts): how far it pushes the mobs it hits; only set for that form. */
  push?: number;
}

/** A prayer bead: circles its owner on ring `ring` and hits what it touches once per pass. */
export interface Bead extends Body {
  id: number;
  owner: number;
  ring: number;
  /** Angle around the owner, brads. */
  angle: number;
  /** Targets it touches now (combat.ts numbering): hit when they come in, again only after they left. */
  touching: number[];
  /** Flung Bead (forms.ts): 1 flying out at (fx, fy), 2 flying back to its place, 0 on the ring; only set once thrown. */
  fly?: number;
  fx?: number;
  fy?: number;
}

/** A Lotus Steps seed: waits on the ground and blooms when an enemy steps on it. */
export interface Lotus {
  id: number;
  owner: number;
  x: number;
  y: number;
  radius: number;
  damage: number;
  age: number;
  life: number;
  /** Lotus Path: the bloom sends the gems near it to the hero. */
  pull: boolean;
}

/** A thrown alms bowl: flies out, turns at its reach and comes back to its owner. */
export interface Bowl extends Body {
  id: number;
  owner: number;
  vx: number;
  vy: number;
  /** Distance left on the way out; coming back once it runs out. */
  travel: number;
  back: boolean;
  damage: number;
  /** Mobs it may carry (or swallow, awakened) this throw. */
  carry: number;
  /** Bottomless Bowl: swallows instead of carrying. */
  swallow: boolean;
  /** Mobs swallowed so far. */
  swallowed: number;
  /** Targets hit on this leg (combat.ts numbering). */
  hit: number[];
  /** Mobs dragged along on the way out. */
  carried: number[];
  /** Spinning Bowl (forms.ts): ticks left to spin at the far end; only set for that form. */
  spin?: number;
}
