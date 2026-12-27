import { BALL, DAMAGE, DOOR_GOD, ELITE, extraKind, mapOf, MARSH, MIX, TEMPLE, TOAD_KING, WOLF_LEADER, tempKind, YAKSHA } from '../config';
import { curseHp } from './curses';
import { EVOLVE } from '../content';
import { inscribed, INSCRIPTION } from '../inscriptions';
import type { SimEvent } from '../events';
import { fillCharge, killFill } from '../kick';
import { booked, credit, felled, SRC_RELIC } from '../tally';
import { dist, dist2 } from '../math/fixed';
import { ownerOf, submerged, underground, type Ball, type Body, type Elite, type Mob, type Player, type SimState } from '../state';
import { foeHurt, guards } from './affixes';
import { hurtBoss, nightImmune, nightStruck, nightTakes, puppetsUp } from './bossHurt';
import { stat } from './build';
import { dropGem } from './drops';
import { clamShut } from './bog';
import { spill } from './market';
import { superArmor } from './elite';
import { frozen } from './frost';
import { gonged } from './demon';
import { shielded, tear } from './ghost';
import { comeBack, inView } from './horde';
import { mobStill } from './still';
import { resetMob } from './marsh';
import { split } from './snow';
import { firesBurst, guardHeal, hitPercent, thunderStun } from './synergyHits';
import { restsForSet } from '../stage';
import { SYNERGY } from '../synergy';
import { jarBreaks } from './temple';
import { bossThins, fewKind, gemShare, runMobHp, runNewcomer } from './waves';

// Hit targets and damage. Targets are numbered: the horde mobs first (by index), then the
// elites, then the boss, so a ball can remember "the one I hit last" as a plain integer.

/** Experience a mob is worth. */
export const MOB_GEM = 1;

/** The first elite's index; the elites run up to the boss's. */
export function eliteIndex(s: SimState): number {
  return s.mobs.length;
}

export function bossIndex(s: SimState): number {
  return s.mobs.length + s.elites.length;
}

/** Elite at target i, or null when i is a mob or the boss. */
export function eliteAt(s: SimState, i: number): Elite | null {
  return i >= s.mobs.length ? (s.elites[i - s.mobs.length] ?? null) : null;
}

/**
 * Target i, or null if it is not there (an emerger under the ground, an ice tomb still frozen, the boss lying
 * defeated or under water, or no boss).
 */
export function targetAt(s: SimState, i: number): Body | null {
  if (i < s.mobs.length) return underground(s.mobs[i]) || frozen(s.mobs[i]) ? null : s.mobs[i];
  if (i < bossIndex(s)) return s.elites[i - s.mobs.length];
  if (i === bossIndex(s) && s.boss && s.boss.phase !== 'down' && !submerged(s.boss)) return s.boss;
  return null;
}

/** Index of the nearest target within maxDist of (x, y), skipping `skip` (one or a list); -1 if none. */
export function nearestTarget(s: SimState, x: number, y: number, maxDist: number, skip: number | readonly number[] = -1): number {
  return nearest(s, x, y, maxDist, skip, false);
}

/**
 * nearestTarget for aiming (a cast, a seeking shot, a bounce): a shut clam, which blocks every
 * hit, is passed over, so aimed attacks go to what they can hurt. What only touches (a ball's
 * hit, a hero's contact) still meets it.
 */
export function aimTarget(s: SimState, x: number, y: number, maxDist: number, skip: number | readonly number[] = -1): number {
  return nearest(s, x, y, maxDist, skip, true);
}

function nearest(s: SimState, x: number, y: number, maxDist: number, skip: number | readonly number[], aim: boolean): number {
  let best = -1;
  let bestD = maxDist * maxDist;
  const n = bossIndex(s);
  for (let i = 0; i <= n; i++) {
    const t = (typeof skip === 'number' ? i === skip : skip.includes(i)) ? null : targetAt(s, i);
    if (!t || (aim && i < s.mobs.length && clamShut(s.mobs[i]))) continue;
    const d = dist2(t.x - x, t.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** The boss, else the nearest elite, within `range` of p and on p's screen (inView); -1 if none. */
export function bigTarget(s: SimState, p: Player, range: number): number {
  const boss = targetAt(s, bossIndex(s));
  // not the puppeteer while his puppets stand (night.ts): the relic cannot tell him from them
  if (boss && !puppetsUp(s) && dist2(boss.x - p.x, boss.y - p.y) <= range * range && inView(s, p, boss.x, boss.y)) return bossIndex(s);
  let best = -1;
  let bestD = range * range;
  for (let i = eliteIndex(s); i < bossIndex(s); i++) {
    const t = targetAt(s, i)!;
    const d = dist2(t.x - p.x, t.y - p.y);
    if (d <= bestD && inView(s, p, t.x, t.y)) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** The mark a ball locked onto target i keeps: -1 the boss, the elite's id, 0 for a mob. */
export function markOf(s: SimState, i: number): number {
  if (i === bossIndex(s)) return -1;
  return eliteAt(s, i)?.id ?? 0;
}

/** Target number of mark `mark` (markOf), or -1 if it is gone or cannot be hit now. */
function markTarget(s: SimState, mark: number): number {
  if (mark === -1) return targetAt(s, bossIndex(s)) ? bossIndex(s) : -1;
  const k = s.elites.findIndex((e) => e.id === mark);
  return k >= 0 ? eliteIndex(s) + k : -1;
}

/** The boss, else the nearest elite, when in range (the relic locks onto them first), else the nearest target. */
export function kickTarget(s: SimState, p: Player, range: number): number {
  const big = bigTarget(s, p, range);
  return big >= 0 ? big : aimTarget(s, p.x, p.y, range);
}

/**
 * Damages target i on behalf of player `by`, at `pct` percent of a base roll (the crit stat
 * raises the crit chance). Mobs lose health and at 0 go down (a gem drops, they respawn on the
 * ring with the wave's health), the elite loses health and is knocked back (the toad king
 * barely; none when `knock` is off: the staff keeps it in reach, nor while it charges), the boss
 * loses health.
 * A relic hit comes `from` a point (the ball's, else the one given): a door god's shield
 * facing it takes the hit whole, as does a fallen monk's gong. Spells give none, so they always land;
 * but a shut clam turns every hit.
 */
export function damage(
  s: SimState,
  events: SimEvent[],
  i: number,
  by: Player,
  ball: Body | null,
  pct = 100,
  knock = true,
  from: { x: number; y: number } | null = null,
): void {
  const t = targetAt(s, i);
  if (!t) return;
  const src = ball ?? from;
  const shield = src ? eliteAt(s, i) : null;
  if (shield && shielded(shield, src!.x, src!.y)) {
    events.push({ type: 'block', index: i, x: t.x, y: t.y });
    return;
  }
  // a fallen monk's gong takes a relic hit from its front, a shut clam any hit
  if (i < s.mobs.length && (clamShut(s.mobs[i]) || (src && gonged(s, s.mobs[i], src.x, src.y)))) {
    events.push({ type: 'block', index: i, x: t.x, y: t.y });
    return;
  }
  // an affix shield takes any hit whole (systems/affixes.ts), and so does the turtle's shell (night.ts)
  const foe = i < s.mobs.length ? null : (eliteAt(s, i) ?? s.boss);
  if (foe && (guards(foe) || (foe === s.boss && nightImmune(s.boss)))) {
    events.push({ type: 'block', index: i, x: t.x, y: t.y });
    return;
  }
  const crit = s.combat.chance(DAMAGE.critPercent + stat(by, 'crit'), 100);
  // One-Inch Strike adds to a crit's multiplier; Swift Wind multiplies a hit while he runs, on top of the
  // attack stat: added to it, the gear's attack would shrink each level to a few percent (monkCards.ts)
  const base = s.combat.range(DAMAGE.min, DAMAGE.max);
  const roll = crit ? Math.trunc((base * (DAMAGE.critMul * 100 + stat(by, 'critHit'))) / 100) : base;
  const elite = eliteAt(s, i);
  const kind = i < s.mobs.length ? 'mob' : elite ? 'elite' : 'boss';
  const struck = Math.trunc((roll * hitPercent(s, by, pct) * (100 + stat(by, 'attack'))) / 10000);
  const dealt = Math.max(1, by.moving ? Math.trunc((struck * (100 + stat(by, 'stride'))) / 100) : struck);
  const value = kind === 'boss' ? nightTakes(s.boss!, dealt) : dealt;
  events.push({ type: 'hit', kind, index: i, x: t.x, y: t.y, value, crit, ball: !!ball, bx: ball?.x ?? 0, by: ball?.y ?? 0 });
  if (kind === 'boss') {
    const before = s.boss!.hp;
    const down = hurtBoss(s.boss!, value);
    booked(s, by, before - s.boss!.hp);
    foeHurt(s, s.boss!, before);
    if (down) {
      felled(s, by);
      s.boss!.phase = 'down';
      s.boss!.t = 0;
      events.push({ type: 'bossDown' });
    } else nightStruck(s.boss!, events);
  } else if (elite) {
    // the sandbox keeps its elite for the readability tests; in a chapter it can fall
    const e = elite;
    const at = i - s.mobs.length;
    const before = e.hp;
    if (s.config.waves > 0) e.hp = Math.max(0, e.hp - value);
    booked(s, by, before - e.hp);
    foeHurt(s, e, before);
    if (e.hp === 0) {
      felled(s, by);
      events.push({ type: 'eliteDown', id: e.id, x: e.x, y: e.y });
      dropGem(s, e.x, e.y, ELITE.gem);
      s.elites.splice(at, 1);
      return;
    }
    if (!knock || superArmor(e)) return;
    const d = dist(t.x - by.x, t.y - by.y) || 1;
    const push = e.kind === 'toadKing'
      ? TOAD_KING.knockback
      : e.kind === 'wolfLeader'
      ? WOLF_LEADER.knockback
      : e.kind === 'doorGod'
      ? DOOR_GOD.knockback
      : e.kind === 'yaksha'
      ? YAKSHA.knockback
      : ELITE.knockback;
    t.x += Math.trunc(((t.x - by.x) * push) / d);
    t.y += Math.trunc(((t.y - by.y) * push) / d);
  } else {
    const m = s.mobs[i];
    booked(s, by, Math.min(value, m.hp));
    m.hp -= value;
    if (m.hp <= 0) downMob(s, events, i, by, true, crit);
    else {
      if (crit && inscribed(by, 'wrath')) wrathPush(m, by);
      thunderStun(s, by, m);
    }
  }
}

/** Fire IV's burst where a fire spell felled a mob; the mobs it fells do not burst again. */
let bursting = false;
function burst(s: SimState, events: SimEvent[], by: Player, x: number, y: number): void {
  bursting = true;
  events.push({ type: 'cast', kind: 'nova', x, y, radius: SYNERGY.fireBurstRadius });
  const r2 = SYNERGY.fireBurstRadius * SYNERGY.fireBurstRadius;
  for (let i = 0; i < s.mobs.length; i++) {
    const m = s.mobs[i];
    if (m.hp > 0 && !underground(m) && dist2(m.x - x, m.y - y) < r2) damage(s, events, i, by, null, SYNERGY.fireBurstPercent);
  }
  bursting = false;
}

/**
 * damage() from a relic form that also shoves (Heavy Kick, Great Bell): target i is pushed
 * `push` away from (ox, oy) unless the hit felled it (a mob that went down stands elsewhere
 * or rests; a fallen elite left the list). Mobs and elites not in super armour move; the
 * boss stands.
 */
export function shoveHit(
  s: SimState,
  events: SimEvent[],
  i: number,
  by: Player,
  ball: Body | null,
  pct: number,
  push: number,
  ox: number,
  oy: number,
  from: { x: number; y: number } | null = null,
): void {
  const t = targetAt(s, i);
  const x0 = t?.x;
  const y0 = t?.y;
  damage(s, events, i, by, ball, pct, !!ball, from);
  if (!t || targetAt(s, i) !== t || i >= bossIndex(s)) return;
  const e = eliteAt(s, i);
  if (e ? superArmor(e) : s.mobs[i].hp <= 0 || t.x !== x0 || t.y !== y0) return;
  const d = dist(t.x - ox, t.y - oy) || 1;
  t.x += Math.trunc(((t.x - ox) * push) / d);
  t.y += Math.trunc(((t.y - oy) * push) / d);
}

/**
 * Wrath's inscription: a crit's mob that stands is pushed away from the hero, unless it holds its
 * ground (a planted pillar, a staring hook: mobStill); in an arena the tick's arenaSystem puts it
 * back inside the walls, as it does after every other knockback.
 */
function wrathPush(m: Mob, by: Player): void {
  if (mobStill(m)) return;
  const d = dist(m.x - by.x, m.y - by.y) || 1;
  m.x += Math.trunc(((m.x - by.x) * INSCRIPTION.wrathPush) / d);
  m.y += Math.trunc(((m.y - by.y) * INSCRIPTION.wrathPush) / d);
}

/**
 * Mob i goes down (dropping its gem, unless swallowed; only some swarm mobs and shards leave
 * one, a tomb beast several, a clam its pearl, a hungry ghost what it ate and more) and respawns on the ring with
 * the wave's health (an emerger goes under the ground to rise again; on the first three maps as the
 * wave's newcomer of its place, so the opening's crowd takes in the new kinds as it is felled);
 * a paper effigy tears into scraps as it goes, a ghost jar breaks into wisps. A skeleton, a shard or a scrap falls
 * for good, a skeleton splitting into shards. In a boss fight with the horde thinned enough
 * (WAVES.bossHordePercent) it rests at health 0 until the next wave, and for a yard's set piece until that is over.
 * `crit`: the felling hit was a crit (what it fills of the Holy Kick's charge: kick.ts killFill).
 */
export function downMob(s: SimState, events: SimEvent[], i: number, by: Player, gem: boolean, crit = false): void {
  const m = s.mobs[i];
  events.push({ type: 'mobDown', index: i, x: m.x, y: m.y, dx: m.x - by.x, dy: m.y - by.y });
  if (m.kind === 'puppet') {
    // the puppeteer's decoy tears: no kill, no gem, no charge (it stands up again on his next play)
    m.hp = 0;
    m.stun = 0;
    return;
  }
  felled(s, by);
  fillCharge(s, events, by, killFill(by, m.x, m.y, crit));
  guardHeal(s, by);
  if (!bursting && firesBurst(s, by)) burst(s, events, by, m.x, m.y);
  const pct = gemPercent(s, m);
  leaveGems(s, m, gem);
  m.stun = 0;
  if (!fewKind(m.kind) && !tempKind(m.kind)) s.waveKills++;
  if (tempKind(m.kind)) {
    if (m.kind === 'skeleton') split(s, m.x, m.y);
    if (m.kind === 'peddler' && gem) spill(s, m.x, m.y);
    m.hp = 0;
    m.haste = 0;
    return;
  }
  if (m.kind === 'effigy') tear(s, m.x, m.y);
  if (m.kind === 'jar') jarBreaks(s, m.x, m.y);
  if (bossThins(s) || (!extraKind(m.kind) && restsForSet(s.yard))) {
    m.hp = 0;
    m.haste = 0;
    return;
  }
  // the opening's frail crowd comes back close, so the screen stays full
  riseAgain(s, i, by, pct < 100);
}

/** Mob i of the horde rises again with the wave's health, as the newcomer of its place; `close`: near the hero p, if its kind may. */
export function riseAgain(s: SimState, i: number, p: Player, close: boolean): void {
  const m = s.mobs[i];
  recast(s, m, i);
  m.hp = curseHp(s, runMobHp(s.config, s.wave, m.kind));
  resetMob(s, m);
  comeBack(s, p, m, close && !fewKind(m.kind));
}

/** How many in a hundred of mob m's kind leave a gem. */
function gemPercent(s: SimState, m: Mob): number {
  return fewKind(m.kind) ? MIX.swarmGemPercent : gemShare(s.config, s.wave);
}

/** Mob m, down, leaves its gem (`gem`: unless it was swallowed) and what it ate. */
export function leaveGems(s: SimState, m: Mob, gem: boolean): void {
  const pct = gemPercent(s, m);
  if (gem && (pct >= 100 || s.drop.chance(pct, 100))) dropGem(s, m.x, m.y, MOB_GEM * gemsOf(m));
  if (m.ate > 0) dropGem(s, m.x, m.y, Math.trunc((m.ate * (100 + TEMPLE.hungry.bonusPercent)) / 100));
  m.ate = 0;
}

/** Gems mob m drops: a tomb beast several, a clam its pearl, the rest one. */
function gemsOf(m: Mob): number {
  return m.kind === 'beast' ? TEMPLE.beast.gems : m.kind === 'clam' ? MARSH.clam.gems : 1;
}

/**
 * On the first three maps a horde mob coming back takes the kind of the wave's newcomer `n` (its
 * place in the horde), so the crowd standing since the opening takes in the kinds that start
 * joining later (maps 4 and 5 keep their mobs' kinds).
 */
export function recast(s: SimState, m: Mob, n: number): void {
  if (s.config.waves > 0 && !extraKind(m.kind) && mapOf(s.config.chapter) <= 3) m.kind = runNewcomer(s.config, s.wave, n);
}

function aim(b: Ball, tx: number, ty: number): void {
  const d = dist(tx - b.x, ty - b.y) || 1;
  b.vx = Math.trunc(((tx - b.x) * BALL.speed) / d);
  b.vy = Math.trunc(((ty - b.y) * BALL.speed) / d);
}

/**
 * A ball from (x, y) at (tx, ty) that bounces `maxHits` times at `damagePct` percent; a `split`
 * ball (the awakened Meteor Ball) sends splinters at every bounce. A `mark` (markOf) makes it
 * fly at that boss or elite through the horde.
 */
export function launchBall(
  s: SimState,
  owner: number,
  x: number,
  y: number,
  tx: number,
  ty: number,
  maxHits: number,
  damagePct: number,
  split = false,
  mark = 0,
): Ball {
  const b: Ball = {
    id: s.nextId++,
    owner,
    x,
    y,
    px: x,
    py: y,
    vx: 0,
    vy: 0,
    hits: 0,
    maxHits,
    damage: damagePct,
    last: -1,
    travel: mark !== 0 ? BALL.lockRange : BALL.maxTravel,
    split,
    mark,
  };
  aim(b, tx, ty);
  s.balls.push(b);
  return b;
}

/** Meteor Ball: splinters from b's bounce on `hit`, each at another near target (not `next`). */
function splinter(s: SimState, b: Ball, hit: number, next: number): void {
  const taken = [hit, next];
  for (let k = 0; k < EVOLVE.splinters; k++) {
    let best = -1;
    let bestD = EVOLVE.splinterRange * EVOLVE.splinterRange;
    for (let i = 0; i <= bossIndex(s); i++) {
      const t = taken.includes(i) ? null : targetAt(s, i);
      if (!t) continue;
      const d = dist2(t.x - b.x, t.y - b.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return;
    taken.push(best);
    const t = targetAt(s, best)!;
    launchBall(s, b.owner, b.x, b.y, t.x, t.y, 1, b.damage).last = hit;
  }
}

/** Flies every ball; a hit ricochets to the nearest other target until the bounces run out. */
/** `mark` if ball b is on it, else -1. */
function reached(s: SimState, b: Ball, mark: number): number {
  const t = targetAt(s, mark)!;
  return dist2(t.x - b.x, t.y - b.y) <= BALL.hitRadius * BALL.hitRadius ? mark : -1;
}

export function ballSystem(s: SimState, events: SimEvent[]): void {
  credit(s, SRC_RELIC);
  const balls = s.balls;
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    b.px = b.x;
    b.py = b.y;
    // a ball on its mark follows it through the horde; a mark gone (fallen, under water) lets go
    const mark = b.mark !== 0 ? markTarget(s, b.mark) : -1;
    if (b.mark !== 0 && mark < 0) b.mark = 0;
    if (mark >= 0) {
      const t = targetAt(s, mark)!;
      aim(b, t.x, t.y);
    }
    b.x += b.vx;
    b.y += b.vy;
    b.travel -= BALL.speed;
    let alive = b.travel > 0;
    const hit = mark >= 0 ? reached(s, b, mark) : nearestTarget(s, b.x, b.y, BALL.hitRadius, b.last);
    if (hit >= 0) {
      b.mark = 0;
      b.hits++;
      b.last = hit;
      b.travel = BALL.maxTravel;
      const next = b.hits < b.maxHits ? aimTarget(s, b.x, b.y, BALL.seekRange, hit) : -1;
      alive = next >= 0;
      if (alive) {
        const t = targetAt(s, next)!;
        aim(b, t.x, t.y);
      }
      if (b.split) splinter(s, b, hit, next);
      const by = ownerOf(s, b.owner);
      if (b.heavy) shoveHit(s, events, hit, by, b, b.damage, b.heavy, b.px, b.py);
      else damage(s, events, hit, by, b, b.damage);
    }
    if (!alive) {
      // order kept (not swap-removed), so the hash and the view see a stable sequence
      balls.splice(i--, 1);
    }
  }
}
