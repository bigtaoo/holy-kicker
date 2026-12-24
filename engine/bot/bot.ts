import { fixedHand, MONK_LEAN, type Card, type PassiveId, type RelicId, type SpellId } from '../content';
import { inscriptionOf, type InscriptionId } from '../inscriptions';
import { MAG_FULL, type PlayerCommand } from '../input';
import { dist, dist2, toFp } from '../math/fixed';
import { atan2B, BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import { Prng } from '../math/prng';
import { EMERGE } from '../config';
import { rising, underground, type Elite, type Player, type SimState } from '../state';
import { laneDistance } from '../systems/elite';
import { cardHabit } from './cardHabit';
import { groundDanger, groundGoal } from './groundSense';
import { dashAim, wantsKick, type KickHabit } from './kickAim';
import { nightDanger } from './nightSense';
import { siteChoice, siteGoal, siteScore } from './siteSense';
import { campSpot, doorChoice, doorGoal, lapGoal, yardStride } from './yardSense';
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
// between; `still` never moves: the floor of what a build alone survives; `straight` holds
// on one way the whole run (swerving at most 60 degrees round what is in the way), the player
// who outruns the horde instead of fighting it; `circle` runs round and round where the run
// began, whatever is in the way, the player who kites the whole horde in one loop; `kite` (and
// `kitewide`, on a loop of 1500) keeps to that loop but steps round what is in the way (within
// 45 degrees of it), the player who kites well; `corner` and `gate` camp in a yard
// (bot/yardSense.ts), where the circling styles lap along the walls. In a stage every style, `still`
// too, walks to one of the doors that open after a yard and settles on it. On the late ground
// (bot/groundSense.ts) every style that looks steps out of hazards, and `skilled` and `casual` stand in
// a lit altar and break the props near them when calm; in
// a variety run they walk to a site near when calm (bot/siteSense.ts).

export type BotStyle = 'skilled' | 'casual' | 'still' | 'straight' | 'circle' | 'kite' | 'kitewide' | 'corner' | 'gate';

/** Ticks between a style's decisions: a skilled player reacts at once, a casual one late. */
const REACTION: Record<BotStyle, number> = { skilled: 3, casual: 12, still: 3, straight: 3, circle: 3, kite: 3, kitewide: 3, corner: 3,
  gate: 3 };

/** How far ahead a step is judged, and the reach of each kind of danger. */
const LOOK = toFp(260);
const NEAR_MOB = toFp(300);
const NEAR_ELITE = toFp(450);
const NEAR_BOSS = toFp(500);
/** The `circle` style's loop round the start: its radius, and how far ahead on it the bot aims. */
const LOOP = toFp(900);
const LOOP_AHEAD = BRAD_FULL / 12;
/** The `kitewide` style's loop. */
const LOOP_WIDE = toFp(1500);
/** In a yard the loops follow its walls instead, this far inside them: clear of the gates, and right through them. */
const LAP = toFp(300);
const LAP_WIDE = toFp(100);
/**
 * A close relic lets the big ones come `near`, inside its reach; being further than `chase`
 * from one counts as danger too (the bot goes after it). null: keep away (the cuju).
 */
interface CloseIn {
  near: number;
  chase: number;
}
const CLOSE_IN: Record<RelicId, CloseIn | null> = {
  ball: null,
  staff: { near: toFp(200), chase: toFp(280) },
  fish: { near: toFp(220), chase: toFp(330) },
  beads: { near: toFp(200), chase: toFp(260) },
  bowl: null,
};
/** A bullet's path counts this many ticks ahead, and this far either side of it. */
const BULLET_AHEAD = 30;
const NEAR_BULLET = toFp(130);
/** Keep this much further than its radius from a marked zone. */
const ZONE_MARGIN = toFp(90);
/** Keep this far from a marked charge lane. */
const LANE = toFp(200);
const GEM_REACH = toFp(900);
const DIRS = 16;
/** Danger the hero shrugs off: below it he goes for gems or stands and lets the build work. */
const CALM = toFp(120);

/** How bad standing at (x, y) is: every enemy in reach counts, the closer the more; `seek` adds a lit altar's pull. */
function danger(s: SimState, x: number, y: number, close: CloseIn | null, seek = false): number {
  let sum = groundDanger(s, x, y, seek);
  const add = (bx: number, by: number, reach: number, weight: number) => {
    const d = dist(bx - x, by - y);
    if (d < reach) sum += (reach - d) * weight;
  };
  const chase = (bx: number, by: number) => {
    const d = dist(bx - x, by - y);
    if (close && d > close.chase) sum += d - close.chase;
  };
  for (const m of s.mobs) {
    // a water ghost's mark counts like a slam circle; one deeper under the ground not at all
    if (!underground(m)) add(m.x, m.y, NEAR_MOB, 1);
    else if (rising(m, EMERGE.warn)) add(m.x, m.y, EMERGE.grab * 3, 20);
  }
  for (const b of s.bullets) {
    // the nearest point of its path ahead
    const vv = b.vx * b.vx + b.vy * b.vy || 1;
    const k = Math.max(0, Math.min(BULLET_AHEAD, Math.trunc(((x - b.x) * b.vx + (y - b.y) * b.vy) / vv)));
    add(b.x + b.vx * k, b.y + b.vy * k, NEAR_BULLET, 8);
  }
  // a marked zone (a toad king's pool) counts like the slam circle
  for (const z of s.zones) add(z.x, z.y, z.radius + ZONE_MARGIN, 40);
  const b = s.boss;
  const boss = b && b.phase !== 'down' ? b : null;
  let near: Elite | null = null;
  for (const e of s.elites) {
    add(e.x, e.y, close ? close.near : NEAR_ELITE, 4);
    // a marked charge lane counts like the slam circle
    const lane = laneDistance(e, x, y);
    if (lane >= 0 && lane < LANE) sum += (LANE - lane) * 40;
    if (!near || dist(e.x - x, e.y - y) < dist(near.x - x, near.y - y)) near = e;
  }
  // a close-in relic goes after the nearest elite
  if (near && !boss) chase(near.x, near.y);
  // the carp under water is nothing to bump into, and its circle once locked counts like the slam's
  if (boss && boss.phase === 'rise') add(boss.zoneX, boss.zoneY, toFp(460), 40);
  else if (boss && boss.phase !== 'dive') {
    add(boss.x, boss.y, close ? close.near : NEAR_BOSS, 6);
    if (boss.night) {
      // a night boss's attack (bot/nightSense.ts); a close-in relic goes in while it walks or lies open
      sum += nightDanger(s, boss, x, y);
      if (boss.phase === 'walk' || boss.phase === 'recover') chase(boss.x, boss.y);
    } else if (boss.phase === 'windup') add(boss.zoneX, boss.zoneY, toFp(480), 40);
    else chase(boss.x, boss.y);
  }
  return sum;
}

export class Bot {
  private readonly rng: Prng;
  private lastDir = -1;
  private nextDir = -1;
  private held: [number, number] = [0, 0];
  /** The gate of the stage's door it has settled on, -1 while none stands open. */
  private door = -1;
  /** How it spends a full Holy Kick charge in a kick run (bot/kickAim.ts). */
  kick: KickHabit = 'aim';

  constructor(readonly owner: number, readonly style: BotStyle, seed: number) {
    this.rng = new Prng(seed ^ 0x51ed27);
  }

  command(s: SimState): PlayerCommand {
    const p = s.players.find((q) => q.owner === this.owner)!;
    const cmd: PlayerCommand = { owner: this.owner, tick: s.tick + 1, moveBrad: 0, moveMag: 0 };
    if (p.offer.length > 0) {
      if (siteHand(p)) return { ...cmd, pick: siteChoice(s, p, this.style === 'skilled') };
      const act = cardHabit(s, p);
      if (act) return { ...cmd, ...act };
      cmd.pick = this.choose(p, s.config.inscriptions ?? []);
      return cmd;
    }
    if (this.door < 0 || !s.yard?.stage?.doors.length) this.door = doorChoice(s, p, this.style === 'skilled');
    if (p.dead || (this.style === 'still' && this.door < 0)) return cmd;
    if (wantsKick(s, p, this.kick)) cmd.kick = true;
    if (s.tick % REACTION[this.style] === 0) this.held = this.heading(s, p);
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
    if (here < CALM) return siteGoal(s, p) ?? groundGoal(s, p) ?? this.toGem(s, p);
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
    return [gx, gy];
  }

  /** Spells first while slots are open, then levels on what it has, with a little chance. */
  private choose(p: Player, ins: readonly InscriptionId[]): number {
    let best = 0;
    let bestScore = -1;
    p.offer.forEach((c, i) => {
      const score = cardScore(p, c, ins) + this.rng.int(25);
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    return best;
  }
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
