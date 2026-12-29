// The doors of a stage (their signs and numbers: doors.ts): what stands open after a yard, which one a
// hero walks through, and what a cleared yard pays. yardStep.ts runs them; the swarm yard is coinYard.ts.
import { DOORS, drawOffers, SIGN_YARD, type Door } from '../doors';
import type { SimEvent } from '../events';
import { STAGE, stageRun, type StageRun } from '../stage';
import type { SimState } from '../state';
import type { SiteKind } from '../variety';
import { YARD, yardGates, yardHalf, type Yard } from '../yard';
import { deal } from './build';
import { curseHeal } from './curses';
import { closeTrial, signHand, yardCopper } from './variety';

/** A stage run's own state as it starts, undefined on every other run. */
export function newStage(s: SimState): StageRun | undefined {
  const c = s.config;
  if (!stageRun(c)) return undefined;
  return {
    offers: drawOffers(c),
    doors: [],
    openT: 0,
    sign: null,
    taken: [],
    picks: new Array<number>(c.players).fill(0),
    hands: new Array<SiteKind | null>(c.players).fill(null),
    entering: false,
    hunt: null,
    runs: Array.from({ length: c.players }, () => ({ x: 0, y: 0, t: 0 })),
    cleared: 0,
    foeT: 0,
    stillT: c.firstRun ? STAGE.stillTicks : 0,
  };
}

/** Yard `y` is cleared: it pays what its sign said, and its doors stand open. */
export function setDoors(s: SimState, y: Yard, st: StageRun, events: SimEvent[]): void {
  st.cleared++;
  closeTrial(s, events);
  payYard(s, y, st);
  const signs = st.offers[y.n - 1];
  const gates = signs && signs.length > 1 ? DOORS.pair : [DOORS.single];
  st.doors = gates.map((gate, i): Door => ({ gate, sign: signs ? signs[i] : 'hall' }));
  st.openT = 0;
  events.push({ type: 'doorsOpen', yard: y.n });
}

/**
 * What clearing yard `y` pays: a free pick for the first one (not in a first run), else what its sign
 * said. The Merchant's wares, before his pick, and the altar's trade come as cards (dealPicks), the
 * Bell has paid as its trial was won, the Elite pays as it falls (payHunt), and a curse of the Stele's
 * pays for every yard cleared under it.
 */
function payYard(s: SimState, y: Yard, st: StageRun): void {
  const { sign } = st;
  const pays = sign === 'sutra' || sign === 'mark' || sign === 'merchant' ? SIGN_YARD.picks[sign] : 0;
  const picks = y.n === 1 ? (s.config.firstRun ? 0 : 1) : pays;
  st.picks = st.picks.map((n) => n + picks);
  if (sign === 'merchant' || sign === 'blood') st.hands.fill(sign);
  if (sign === 'coin') yardCopper(s, SIGN_YARD.copper.coin);
  if (s.variety && s.variety.curses.length > 0) yardCopper(s, SIGN_YARD.copper.stele);
  if (sign === 'medicine') medicine(s, SIGN_YARD.heal.clear);
}

/** The Medicine door gives every living hero `percent` percent of his health back. */
function medicine(s: SimState, percent: number): void {
  for (const p of s.players) if (!p.dead) p.hp = Math.min(p.maxHp, p.hp + curseHeal(s, Math.trunc((p.maxHp * percent) / 100)));
}

/** The Elite door's elite has fallen, in its own yard or a later one it followed the hero to: its picks are owed now. */
export function payHunt(s: SimState, st: StageRun): void {
  if (st.hunt === null || s.elites.some((e) => e.id === st.hunt)) return;
  st.hunt = null;
  st.picks = st.picks.map((n) => n + SIGN_YARD.picks.elite);
}

/** The cards and the free picks owed are dealt one hand at a time, each once the hand before it is done. */
export function dealPicks(s: SimState, st: StageRun, events: SimEvent[]): void {
  for (const p of s.players) {
    if (p.dead || p.offer.length > 0) continue;
    const site = st.hands[p.owner];
    if (site) {
      st.hands[p.owner] = null;
      signHand(s, events, p, site);
    } else if (st.picks[p.owner] > 0) {
      st.picks[p.owner]--;
      p.hand = false;
      p.offer = deal(s, p);
    }
  }
}

/** A hero has come through the door of the sign st.sign: Medicine heals at once, the Stele's curses are owed before wave one. */
export function enterSign(s: SimState, st: StageRun): void {
  if (st.sign === 'medicine') medicine(s, SIGN_YARD.heal.enter);
  if (st.sign !== 'stele') return;
  st.hands[(s.players.find((p) => !p.dead) ?? s.players[0]).owner] = 'stele';
  st.entering = true;
}

/** The open door a hero stands in, null while none does (or in the doors' first moment, as the gems fly in). */
export function doorTaken(s: SimState, st: StageRun): Door | null {
  if (++st.openT < YARD.pauseTicks) return null;
  const wide = s.config.wide === true;
  const { h } = yardHalf(wide);
  for (const d of st.doors) {
    const g = yardGates(wide)[d.gate];
    if (s.players.some((p) => !p.dead && p.y <= DOORS.depth - h && Math.abs(p.x - g.x) <= DOORS.halfW)) return d;
  }
  return null;
}
