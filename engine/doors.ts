import type { RunConfig } from './config';
import { MAP_RULES } from './maps';
import { toFp } from './math/fixed';
import { mix32, Prng } from './math/prng';
import { STAGE, stageRun } from './stage';
import { VARIETY } from './variety';

// The doors between a stage's yards (docs/yard-design.md "Doors"): after a yard's last wave two gates
// of the north wall turn into doors, each under a sign that says what waits in the next yard and what
// clearing it pays; the hero walks through one. After yard 4 the middle gate alone is the hall's door.
// The rules run in systems/doorStep.ts, the swarm yard's in systems/coinYard.ts; the cards, the trial and
// the curses are the wayside sites' (systems/variety.ts).

export const SIGN_IDS = ['sutra', 'medicine', 'coin', 'elite', 'merchant', 'blood', 'bell', 'stele', 'mark'] as const;
export type SignId = (typeof SIGN_IDS)[number];

export interface Door {
  /** Index into yardGates: 0 and 2 the north wall's outer gates, 1 its middle one. */
  gate: number;
  sign: SignId | 'hall';
}

export const DOORS = {
  /** A hero this near a door's middle, along the wall and off it, walks through. */
  halfW: toFp(130),
  depth: toFp(170),
  /** The gates two doors stand in, and the one a single door does. */
  pair: [0, 2],
  single: 1,
};

interface SignRule {
  /** The first chapter and stage it hangs in; every later stage has it too. */
  from: [chapter: number, stage: number];
  /** Its share of the draw among the signs that may hang there. */
  weight: number;
  /** A risky sign is never the only choice, and a stage offers it once. */
  risky: boolean;
}

/**
 * The signs and where they start. Which stages a save has cleared the engine cannot know, so "the
 * second run" is every run that is not a first run (RunConfig.firstRun, whose doors are
 * FIRST_OFFERS), and "chapter 1 cleared" is chapter 2, which opens by clearing chapter 1.
 */
export const SIGNS: Readonly<Record<SignId, SignRule>> = {
  sutra: { from: [1, 1], weight: 3, risky: false },
  medicine: { from: [1, 1], weight: 3, risky: false },
  coin: { from: [1, 1], weight: 3, risky: false },
  elite: { from: [1, 2], weight: 3, risky: true },
  merchant: { from: [1, 2], weight: 2, risky: true },
  blood: { from: [2, 1], weight: 2, risky: true },
  bell: { from: [2, 1], weight: 3, risky: true },
  stele: { from: [2, 1], weight: 3, risky: true },
  mark: { from: [MAP_RULES.from, 1], weight: 3, risky: true },
};

/** What the signs do to their yard and what they pay (docs/yard-design.md "Doors"). */
export const SIGN_YARD = {
  /** Free picks: paid by a cleared Sutra, map's-mark or Merchant yard, by the Elite door's elite as it falls, by the altar for blood. */
  picks: { sutra: 1, mark: 1, merchant: 1, elite: 2, blood: 2 },
  /** Copper a yard pays on top, in percent of a yard's: Coin, a won Bell, and every yard cleared under a Stele's curse. */
  copper: { coin: 100, bell: 100, stele: 50 },
  /** The wave of its yard the Elite's second elite comes on, and the one the Bell's trial starts with. */
  eliteWave: 2,
  bellWave: 2,
  /** What the Bell's felling trial asks for: a yard's horde falls five times as fast as the open field's (VARIETY.trial.kills). */
  bellKills: 200,
  /** Health a Medicine door gives as he comes through it, and as its yard is cleared, in percent of the most a hero has. */
  heal: { enter: 50, clear: 100 },
  /**
   * The swarm yard: the map's pack kind alone at this percent of its health, each leaving this percent
   * of a horde mob's gem. It is as full as a plain yard, which is near YARD.fieldMax already.
   */
  coin: { hp: 50, gems: 150 },
};

/** Mobs a run's felling trial asks for. */
export function trialKills(c: RunConfig): number {
  return stageRun(c) ? SIGN_YARD.bellKills : VARIETY.trial.kills;
}

/** Picks a run's blood altar gives for the blood: one at the wayside, more behind a door, which costs a yard. */
export function bloodPicks(c: RunConfig): number {
  return stageRun(c) ? SIGN_YARD.picks.blood : 1;
}

/** A first run's doors, one after each yard. */
const FIRST_OFFERS: readonly SignId[] = ['sutra', 'medicine', 'sutra'];

/** The door signs' own stream, off the run's seed. */
const STREAM = 0x5d00;

/** Whether sign `id` hangs in the run's stage yet. */
export function signOpen(c: RunConfig, id: SignId): boolean {
  const [chapter, stage] = SIGNS[id].from;
  return c.chapter > chapter || (c.chapter === chapter && (c.stage ?? 1) >= stage);
}

/** One of `ids`, each as likely as its weight. */
function draw(r: Prng, ids: readonly SignId[]): SignId {
  let left = r.int(ids.reduce((sum, id) => sum + SIGNS[id].weight, 0));
  return ids.find((id) => (left -= SIGNS[id].weight) < 0)!;
}

/**
 * The signs offered after yards 1, 2 and 3 of a run, fixed by its seed: a safe one and any other,
 * in either order, a risky one only if the stage has not offered it yet.
 */
export function drawOffers(c: RunConfig): SignId[][] {
  if (c.firstRun) return FIRST_OFFERS.map((id) => [id]);
  const r = new Prng(mix32(c.seed ^ STREAM));
  const open = SIGN_IDS.filter((id) => signOpen(c, id));
  const offers: SignId[][] = [];
  while (offers.length < STAGE.doors) {
    const safe = draw(r, open.filter((id) => !SIGNS[id].risky));
    const other = draw(r, open.filter((id) => id !== safe && !(SIGNS[id].risky && offers.some((o) => o.includes(id)))));
    offers.push(r.int(2) === 0 ? [safe, other] : [other, safe]);
  }
  return offers;
}
