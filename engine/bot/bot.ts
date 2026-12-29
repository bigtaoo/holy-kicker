import { fixedHand, MONK_LEAN, type Card, type PassiveId, type SpellId } from '../content';
import type { SignId } from '../doors';
import { inscriptionOf, type InscriptionId } from '../inscriptions';
import { MAG_FULL, type PlayerCommand } from '../input';
import { dist2, toFp } from '../math/fixed';
import { atan2B, BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import { Prng } from '../math/prng';
import type { Player, SimState } from '../state';
import { cardHabit } from './cardHabit';
import { CLOSE_IN, danger, type CloseIn } from './danger';
import { groundGoal } from './groundSense';
import { dashAim, wantsKick, type KickHabit } from './kickAim';
import { siteChoice, siteGoal, siteScore } from './siteSense';
import { planWant, roam } from './stagePlay';
import { campSpot, doorChoice, doorGoal, type DoorHabit, lapGoal, onScreen, roundTo, yardStride } from './yardSense';
import { lightsTier, TAGS } from '../synergy';

// A bot that plays a chapter for the balance report (bot/balance.ts), and later perhaps a
// demo or a stand-in teammate. It reads the sim state like a player reads the screen and
// answers with ordinary commands, so it changes nothing in the rules. Integer-only like the
// sim, so a bot run is as reproducible as a replay.
//
// Moving: when enemies press close, it steps to the open side (the boss's marked slam circle
// the elite's marked charge lane and marked zones count most); with nothing pressing, it walks to the nearest gem or stands. With the staff
// the wooden fish or the prayer beads it goes after the elite and the boss and lets them into the relic's reach
// (it still runs from a slam).
// `skilled` re-decides every tenth of a second, `casual` every 0.4 s and holds the stick in
// between; `human` plays like `skilled` with a person's limits, slower to react and seeing only what the
// screen shows; `greedy` is `casual` with a taste for the Coin's door; `still` never moves: the floor of what
// a build alone survives; `straight` holds
// on one way the whole run (swerving at most 60 degrees round what is in the way), the player
// who outruns the horde instead of fighting it; `circle` runs round and round where the run
// began, whatever is in the way, the player who kites the whole horde in one loop; `kite` (and
// `kitewide`, on a loop of 1500) keeps to that loop but steps round what is in the way (within
// 45 degrees of it), the player who kites well; `corner` and `gate` camp in a yard
// (bot/yardSense.ts), where the circling styles lap along the walls. In a stage every style, `still`
// too, walks to one of the doors that open after a yard and settles on it, and `skilled` looks further
// ahead and builds to a plan (bot/stagePlay.ts). On the late ground
// (bot/groundSense.ts) every style that looks steps out of hazards, and `skilled` and `casual` stand in
// a lit altar and break the props near them when calm; in
// a variety run they walk to a site near when calm (bot/siteSense.ts).

/**
 * `human` is `skilled` with a person's limits (HUMAN_REACTION, his own screen), `greedy` a `casual` who
 * takes a stage's Coin door first.
 */
export type BotStyle =
  | 'skilled'
  | 'human'
  | 'casual'
  | 'greedy'
  | 'still'
  | 'straight'
  | 'circle'
  | 'kite'
  | 'kitewide'
  | 'corner'
  | 'gate';

/** Ticks between a style's decisions, 3 where it is not named: a skilled player reacts at once, a casual one late. */
const REACTION: Partial<Record<BotStyle, number>> = { casual: 12, greedy: 12 };
const QUICK = 3;
/** The `human` style decides again after 6 to 9 ticks, 0.2 to 0.3 s. */
const HUMAN_REACTION = { least: 6, spread: 4 };

/** How far ahead a step is judged. */
const LOOK = toFp(260);
/** The `circle` style's loop round the start: its radius, and how far ahead on it the bot aims. */
const LOOP = toFp(900);
const LOOP_AHEAD = BRAD_FULL / 12;
/** The `kitewide` style's loop. */
const LOOP_WIDE = toFp(1500);
/** In a yard the loops follow its walls instead, this far inside them: clear of the gates, and right through them. */
const LAP = toFp(300);
const LAP_WIDE = toFp(100);
const GEM_REACH = toFp(900);
const DIRS = 16;
/** Danger the hero shrugs off: below it he goes for gems or stands and lets the build work. */
const CALM = toFp(120);

export class Bot {
  private readonly rng: Prng;
  private lastDir = -1;
  private nextDir = -1;
  private held: [number, number] = [0, 0];
  /** The gate of the stage's door it has settled on, -1 while none stands open. */
  private door = -1;
  /** How it spends a full Holy Kick charge in a kick run (bot/kickAim.ts). */
  kick: KickHabit = 'aim';
  /** The sign it walks to wherever a stage's doors show it; without one, its style's own order (doorChoice). */
  want?: SignId;
  /** When the `human` style decides next. */
  private nextAt = 0;
  private readonly skilled: boolean;
  private readonly doors: DoorHabit;

  constructor(readonly owner: number, readonly style: BotStyle, seed: number) {
    this.rng = new Prng(seed ^ 0x51ed27);
    this.skilled = style === 'skilled' || style === 'human';
    this.doors = this.skilled ? 'bold' : style === 'greedy' ? 'greedy' : 'safe';
  }

  command(s: SimState): PlayerCommand {
    const p = s.players.find((q) => q.owner === this.owner)!;
    const cmd: PlayerCommand = { owner: this.owner, tick: s.tick + 1, moveBrad: 0, moveMag: 0 };
    if (p.offer.length > 0) {
      if (siteHand(p)) return { ...cmd, pick: siteChoice(s, p, this.skilled) };
      const act = cardHabit(s, p);
      if (act) return { ...cmd, ...act };
      cmd.pick = this.choose(p, s.config.inscriptions ?? [], this.plans(s));
      return cmd;
    }
    if (this.door < 0 || !s.yard?.stage?.doors.length) this.door = doorChoice(s, p, this.doors, this.want);
    if (p.dead || (this.style === 'still' && this.door < 0)) return cmd;
    if (wantsKick(s, p, this.kick)) cmd.kick = true;
    if (this.decides(s.tick)) this.held = this.heading(this.style === 'human' ? seen(s, p) : s, p);
    const [dx, dy] = this.held;
    if (dx !== 0 || dy !== 0) {
      cmd.moveBrad = atan2B(dy, dx) & 65535;
      cmd.moveMag = MAG_FULL;
    }
    const aim = cmd.kick ? dashAim(s, p) : null;
    if (aim !== null) {
      // the novice flies the way he runs: at the mob he kicks
      cmd.moveBrad = aim;
      cmd.moveMag = MAG_FULL;
    }
    return cmd;
  }

  /** Whether it plays to the skilled player's plan (bot/stagePlay.ts): in the stages only, the open field's reports stay comparable. */
  private plans(s: SimState): boolean {
    return this.skilled && !!s.yard?.stage;
  }

  private decides(tick: number): boolean {
    if (this.style !== 'human') return tick % (REACTION[this.style] ?? QUICK) === 0;
    if (tick < this.nextAt) return false;
    this.nextAt = tick + HUMAN_REACTION.least + this.rng.int(HUMAN_REACTION.spread);
    return true;
  }

  /**
   * Toward the open side: of 16 steps around, the one with least danger along the way (a
   * little in favour of the way it already goes, so it does not dither); with no danger near,
   * toward the nearest gem, or nowhere.
   */
  private heading(s: SimState, p: Player): [number, number] {
    if (this.door >= 0) return doorGoal(s, p, this.door);
    const close = CLOSE_IN[p.relicId];
    if (this.style === 'straight') return this.onward(s, p, close);
    if (this.style === 'circle') return s.yard ? lapGoal(s, p, LAP, LOOP_AHEAD) : loop(p);
    if (this.style === 'corner' || this.style === 'gate') return campSpot(s, p, this.style);
    if (this.style === 'kite' || this.style === 'kitewide') return this.kite(s, p, close, this.style === 'kite' ? LOOP : LOOP_WIDE);
    const here = danger(s, p.x, p.y, close, true);
    const stop = here < CALM ? (siteGoal(s, p) ?? groundGoal(s, p)) : null;
    if (stop) return stop;
    if (this.plans(s)) {
      const r = roam(s, p, close, this.lastDir);
      this.lastDir = r.dir;
      return r.way;
    }
    if (here < CALM) return this.toGem(s, p);
    let best = here * 2;
    let bx = 0;
    let by = 0;
    for (let k = 0; k < DIRS; k++) {
      const a = (k * BRAD_FULL) / DIRS;
      const [dx, dy] = yardStride(s, p, Math.trunc((cosB(a) * LOOK) / TRIG_ONE), Math.trunc((sinB(a) * LOOK) / TRIG_ONE));
      let d = danger(s, p.x + dx, p.y + dy, close, true) + danger(s, p.x + (dx >> 1), p.y + (dy >> 1), close, true);
      if (k === this.lastDir) d -= d >> 3;
      if (d < best) {
        best = d;
        bx = dx;
        by = dy;
        this.nextDir = k;
      }
    }
    this.lastDir = bx === 0 && by === 0 ? -1 : this.nextDir;
    return [bx, by];
  }

  /** The `straight` style: of the steps within 60 degrees of its one way, the least dangerous. */
  private onward(s: SimState, p: Player, close: CloseIn | null): [number, number] {
    return this.around(s, p, close, 2 + (this.owner << 2));
  }

  /** The `kite` styles: round the loop of radius `r` about the start, stepping round what is in the way. */
  private kite(s: SimState, p: Player, close: CloseIn | null, r: number): [number, number] {
    const [tx, ty] = s.yard ? lapGoal(s, p, r === LOOP ? LAP : LAP_WIDE, LOOP_AHEAD) : loop(p, r);
    return this.around(s, p, close, Math.trunc(((atan2B(ty, tx) & 65535) * DIRS + (BRAD_FULL >> 1)) / BRAD_FULL) % DIRS);
  }

  /** Of the steps within two of the 16 ways round `way`, the least dangerous, `way` itself winning a tie and a little more. */
  private around(s: SimState, p: Player, close: CloseIn | null, way: number): [number, number] {
    let best = -1;
    let out: [number, number] = [0, 0];
    for (let k = way - 2; k <= way + 2; k++) {
      const a = (((k + DIRS) % DIRS) * BRAD_FULL) / DIRS;
      const [dx, dy] = yardStride(s, p, Math.trunc((cosB(a) * LOOK) / TRIG_ONE), Math.trunc((sinB(a) * LOOK) / TRIG_ONE));
      // the straight way wins a tie, and a little more
      const d = danger(s, p.x + dx, p.y + dy, close) + danger(s, p.x + (dx >> 1), p.y + (dy >> 1), close) + Math.abs(k - way) * CALM;
      if (best < 0 || d < best) {
        best = d;
        out = [dx, dy];
      }
    }
    return out;
  }

  private toGem(s: SimState, p: Player): [number, number] {
    this.lastDir = -1;
    let best = GEM_REACH * GEM_REACH;
    let gx = 0;
    let gy = 0;
    for (const g of s.gems) {
      const d = dist2(g.x - p.x, g.y - p.y);
      if (d < best) {
        best = d;
        gx = g.x - p.x;
        gy = g.y - p.y;
      }
    }
    return roundTo(s, p, [gx, gy]);
  }

  /** Spells first while slots are open, then levels on what it has, with a little chance, or to a `plan` instead of it. */
  private choose(p: Player, ins: readonly InscriptionId[], plan: boolean): number {
    let best = 0;
    let bestScore = -1;
    p.offer.forEach((c, i) => {
      const score = cardScore(p, c, ins) + (plan ? planWant(p, c) : this.rng.int(25));
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    return best;
  }
}

/** The run as the player's screen shows it: the mobs, gems and shots beyond its edges left out. */
function seen(s: SimState, p: Player): SimState {
  const shown = onScreen(s, p);
  return { ...s, mobs: s.mobs.filter(shown), gems: s.gems.filter(shown), bullets: s.bullets.filter(shown), elites: s.elites.filter(shown) };
}

/**
 * What an inscription the run carries adds to the want of its spell or passive: a light lean, mostly
 * hidden by choose's random 0-24, on purpose (docs/mastery.md Part 3): a want of 15 steered the bot into
 * its inscribed spells so reliably that the set gained 14-21 wins in 40, more than the power target.
 */
export const INSCRIBED_WANT = 3;

/**
 * What a card of the run's monk's lean (content.ts MONK_LEAN) adds to its want: a tilt against
 * choose's 0-24 noise, not an override. At 20 the lean beat the bot's sense of a good card, and a
 * weak lean cost its monk up to 9 wins in 24 (docs/kick.md "One kick per monk (engine 62)").
 */
export const MONK_WANT = 12;

/** MONK_WANT when card `c` is one `p`'s monk's kick leans on, else 0. */
function leanWant(p: Player, c: Card): number {
  const lean = MONK_LEAN[p.monk];
  if (c.kind === 'relic') return lean.includes('relic') ? MONK_WANT : 0;
  return (c.kind === 'spell' || c.kind === 'passive') && lean.includes(c.id as SpellId) ? MONK_WANT : 0;
}

/**
 * What a held card sharing a tag with the offered one adds to its want (docs/cards.md "The bot"), for at most
 * TAG_COUNTED of them, and TIER_WANT more when the pick would light a tier: a lean inside choose's 0-24 noise.
 */
export const TAG_WANT = 5;
const TAG_COUNTED = 3;
export const TIER_WANT = 10;

/** TAG_WANT for each held card sharing a tag with `c` (at most TAG_COUNTED), plus TIER_WANT if it lights a tier. */
function tagWant(p: Player, c: Card): number {
  if (c.kind !== 'spell' && c.kind !== 'passive') return 0;
  const id = c.id as SpellId | PassiveId;
  const held = [...p.spells.map((sp) => sp.id), ...p.passives.map((ps) => ps.id)];
  const sharing = held.filter((h) => h !== id && TAGS[h].some((tag) => TAGS[id].includes(tag))).length;
  return Math.min(TAG_COUNTED, sharing) * TAG_WANT + (lightsTier(p, id) ? TIER_WANT : 0);
}

/**
 * How much the bot wants card `c`: evolutions, then spells (new ones first), relic levels,
 * passives; a spell or passive the run's inscriptions `ins` name a little more, and one that
 * shares tags with the build or lights a tier more again (tagWant).
 */
export function cardScore(p: Player, c: Card, ins: readonly InscriptionId[] = []): number {
  // at a shrine: heal when hurt, else the free pick (the bot never bets)
  if (c.kind === 'shrine') return c.id === 'heal' ? (p.hp * 100 < p.maxHp * 60 ? 100 : 0) : c.id === 'insight' ? 60 : -100;
  if (c.kind === 'evolve') return 120;
  if (c.kind === 'wayside' || c.kind === 'curse') return siteScore(p, c);
  if (c.kind === 'relic') return 70 + leanWant(p, c);
  const named = c.kind === 'spell' || c.kind === 'passive' ? inscriptionOf(c.id as Parameters<typeof inscriptionOf>[0]) : null;
  const want = (named !== null && ins.includes(named) ? INSCRIBED_WANT : 0) + leanWant(p, c) + tagWant(p, c);
  if (c.kind === 'spell') return want + (p.spells.some((sp) => sp.id === c.id) ? 80 : 90);
  return want + (p.passives.some((ps) => ps.id === c.id) ? 50 : 40);
}

/** The level `p` has of what card `c` raises (0 for something new). */
function ownLevel(p: Player, c: Card): number {
  if (c.kind === 'relic') return p.relic;
  if (c.kind === 'spell') return p.spells.find((sp) => sp.id === c.id)?.level ?? 0;
  if (c.kind === 'passive') return p.passives.find((ps) => ps.id === c.id)?.level ?? 0;
  return 0;
}

/**
 * How much a new player (chapter 1 never cleared) is steered to card `c`: toward the healing
 * incense until it is evolved, its pair the rice once, and whatever heals while below half
 * health; anything else as the bot wants it.
 */
export function steerScore(p: Player, c: Card): number {
  if (c.kind === 'evolve' && c.id === 'incense') return 200;
  const hurt = p.hp * 2 < p.maxHp;
  if (c.kind === 'passive' && c.id === 'rice') return hurt ? 160 : p.passives.some((ps) => ps.id === 'rice') ? cardScore(p, c) : 140;
  if (c.kind === 'spell' && c.id === 'incense') return hurt ? 155 : 150;
  return cardScore(p, c);
}

/**
 * The card of `p`'s offer to suggest to a player who hesitates: the bot's choice without its
 * chance (a new player's, `steer`, by steerScore), the lower level winning a tie (so a build
 * grows evenly), the first one after that.
 */
export function suggestCard(p: Player, steer = false, ins: readonly InscriptionId[] = []): number {
  const score = steer ? steerScore : (q: Player, c: Card) => cardScore(q, c, ins);
  let best = 0;
  p.offer.forEach((c, i) => {
    const d = score(p, c) - score(p, p.offer[best]);
    if (d > 0 || (d === 0 && ownLevel(p, c) < ownLevel(p, p.offer[best]))) best = i;
  });
  return best;
}

/** True when `p`'s open hand is a site's (systems/variety.ts). */
function siteHand(p: Player): boolean {
  return fixedHand(p.offer[0].kind) && p.offer[0].kind !== 'shrine';
}

/** Toward a point a little ahead on the loop of radius `r` round the start (the `circle` and `kite` styles). */
function loop(p: Player, r = LOOP): [number, number] {
  const a = (atan2B(p.y, p.x) + LOOP_AHEAD) & 65535;
  return [Math.trunc((cosB(a) * r) / TRIG_ONE) - p.x, Math.trunc((sinB(a) * r) / TRIG_ONE) - p.y];
}
