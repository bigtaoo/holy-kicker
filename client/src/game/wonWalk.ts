import { DOORS, FP, HERO, stat, TICK_RATE, YARD, yardGates, yardHalf, type SimState } from '@hk/engine';
import { CLEAR, clearOf } from '@hk/engine/obstacles';
import { keepIn } from '@hk/engine/walls';
import type { Vec } from './camera';

// The walk after a won stage: the run is over and its state stands still, but the hero still walks the hall
// to the door that opened north, and through it into the next stage. Only the view moves him: nothing here
// writes to the state, so the run and its replay end where the boss fell. No Pixi here, so it is tested
// next to the source.

/** Seconds the hero stands while his rewards come in. */
const STAND = 1.2;
/** A held stick, key or mouse steers again once it lets go or turns this far (the cosine) from where the fight left it. */
const TURNED = 0.7;
/** Under this share of full speed the hero stands. */
const STILL = 0.04;

/** What the hero had in the air or on the ground, and what flew at him: gone once the stage is won. */
const SPENT = {
  balls: [],
  bowls: [],
  beads: [],
  fields: [],
  cymbals: [],
  talismans: [],
  knives: [],
  lions: [],
  dummies: [],
  lanterns: [],
  lotuses: [],
  darts: [],
  flyers: [],
  bullets: [],
  zones: [],
} satisfies Partial<SimState>;

export class WonWalk {
  /** His feet, in world units, and his last frame's move as one a tick would make. */
  readonly at: Vec;
  readonly step: Vec = { x: 0, y: 0 };
  facing: 1 | -1;
  moving = false;
  /** Ticks since the door opened. */
  openT = 0;
  /** The state as it is drawn from now on: the spells still out would hang where the fight froze them. */
  readonly drawn: SimState;
  private age = 0;
  /** What was held as the fight ended, until it lets go. */
  private held: Vec | null = null;
  private first = true;
  private done = false;

  /** `alpha`: how far through the last tick the hero was drawn. */
  constructor(private readonly s: SimState, alpha: number, private readonly through: () => void) {
    const p = s.players[0];
    this.at = { x: (p.px + (p.x - p.px) * alpha) / FP, y: (p.py + (p.y - p.py) * alpha) / FP };
    this.facing = p.facing < 0 ? -1 : 1;
    this.drawn = { ...s, ...SPENT };
  }

  /** Moves on `dt` seconds, the player steering `move` (each axis -1 to 1). */
  update(dt: number, move: Vec): void {
    this.age += dt;
    this.openT += dt * TICK_RATE;
    const own = this.fresh(move);
    const m = own && this.age >= STAND ? move : { x: 0, y: 0 };
    const mag = Math.hypot(m.x, m.y);
    const top = ((HERO.speed / FP) * (100 + stat(this.s.players[0], 'speed'))) / 100 / Math.max(1, mag);
    // the engine's own ease, for a frame's share of ticks
    const ticks = dt * TICK_RATE;
    const k = 1 - Math.pow(1 - this.s.config.heroEase / 1000, ticks);
    this.step.x += (m.x * top - this.step.x) * k;
    this.step.y += (m.y * top - this.step.y) * k;
    const [px, py] = [this.at.x * FP, this.at.y * FP];
    const b = { x: Math.round(px + this.step.x * ticks * FP), y: Math.round(py + this.step.y * ticks * FP), px: Math.round(px),
      py: Math.round(py) };
    keepIn(this.s.config, b);
    clearOf(this.s, b, CLEAR.hero);
    this.at.x = b.x / FP;
    this.at.y = b.y / FP;
    this.moving = mag > STILL;
    if (this.moving && m.x !== 0) this.facing = m.x < 0 ? -1 : 1;
    if (this.done || !this.inDoor()) return;
    this.done = true;
    this.through();
  }

  /** Whether `move` is the player's own again, not what the fight left held. */
  private fresh(move: Vec): boolean {
    if (this.first) {
      this.first = false;
      this.held = Math.hypot(move.x, move.y) > STILL ? { ...move } : null;
    }
    if (!this.held) return true;
    const [a, b] = [Math.hypot(move.x, move.y), Math.hypot(this.held.x, this.held.y)];
    if (a > STILL && move.x * this.held.x + move.y * this.held.y > TURNED * a * b) return false;
    this.held = null;
    return true;
  }

  /** As the engine takes a door (doorStep.ts). */
  private inDoor(): boolean {
    const wide = this.s.config.wide === true;
    const gate = yardGates(wide)[DOORS.single];
    return this.openT >= YARD.pauseTicks && this.at.y * FP <= DOORS.depth - yardHalf(wide).h &&
      Math.abs(this.at.x * FP - gate.x) <= DOORS.halfW;
  }
}
