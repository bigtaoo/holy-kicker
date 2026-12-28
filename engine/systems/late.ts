import { HERO, LATE, lateKind, type MobKind } from '../config';
import type { SimEvent } from '../events';
import { circle, newGround } from '../hazard';
import { dist } from '../math/fixed';
import { TRIG_ONE } from '../math/trig';
import { CLEAR, clearOf } from '../obstacles';
import { lateYard, STAGE } from '../stage';
import { body, teleport, type Mob, type Player, type SimState } from '../state';
import { keepIn, sidePoint, wallLimit } from '../walls';
import { YARD, yardGates, type Yard } from '../yard';
import { standing } from './ghost';
import { blowPct, hpPct, leadHero } from './hazards';
import { nearestPlayer, spawnPoint } from './horde';
import { clearLane, LEFT, RIGHT, setOn } from './setPiece';

// The late mobs (docs/enemies.md "Late mobs"; docs/design.md "Running is not a plan"; tuning in
// LATE): from act 3 they come for a hero who keeps running (Player running, systems/running.ts)
// and leave one who fights where he stands alone. `t` is each one's clock:
// - mask dancer: above 0 resting; below 0 marking the spot (vx, vy) it strikes when it reaches 0;
// - trail serpent: above 0 resting; below 0 crossing the hero's way at (vx, vy) a tick, leaving its trail;
// - fuse ghost: below 0 lit, then dashing at (vx, vy) a tick (the last LATE.fuse.dash ticks), blowing up
//   on the hero or at the end; above 0 counting down where it stands, next to a hero who stands.
// While its clock runs (not 0, not resting) the horde step leaves it be (still.ts lateStill).
// In a stage's yards (docs/yard-late-mobs.md; STAGE.late) they come in by the horde's gates and keep inside
// the walls, and a serpent waits at its lit gate for the first STAGE.late.warn ticks of its crossing.

/** The late mobs' own step, after the horde's (from act 3, on the late ground only; in a stage while its horde is on). */
export function lateSystem(s: SimState, events: SimEvent[]): void {
  const y = s.yard;
  if (y) {
    if (!lateYard(s.config, y) || y.pause > 0 || y.stage?.entering) return;
    // a run that starts in this yard (waves.ts startAt) came through no door to it
    s.ground ??= newGround(s.config.players);
  }
  if (!s.ground || s.config.chapter < LATE.mask.from) return;
  if (s.tick % LATE.joinEvery === 0 && !setDue(s, y)) joinLate(s);
  for (const m of s.mobs) {
    if (m.hp <= 0 || !lateKind(m.kind)) continue;
    // a stun holds a late mob, except a mask dancer's mark: its strike is already on the ground, so it still lands with it
    if (m.stun > 0 && !(m.kind === 'mask' && m.t < 0)) continue;
    const p = nearestPlayer(s.players, m.x, m.y);
    if (m.kind === 'mask') mask(s, events, m, p);
    else if (m.kind === 'serpent') serpent(s, events, m, p);
    else fuse(s, events, m, p);
  }
}

/** Whether the map's set wave is still to come on this wave of the yard, or on: it has the yard to itself. */
function setDue(s: SimState, y: Yard | undefined): boolean {
  if (!y) return false;
  return y.set !== undefined || (s.waveT <= STAGE.set.at - STAGE.set.warn && setOn(s, s.wave) !== null);
}

/**
 * One of each late kind of the chapter joins on the ring (in a yard by a gate of the horde's side) while fewer
 * than its cap stand; the longer a hero keeps running, the higher the caps (the longest runner standing counts,
 * and they join round him).
 * In a yard the caps stay: there STAGE.chase is what makes running cost more and more.
 */
function joinLate(s: SimState): void {
  const c = s.config.chapter;
  let p = leadHero(s);
  for (const h of s.players) if (!h.dead && runOf(s, h).t > runOf(s, p).t) p = h;
  const more = s.yard ? 0 : Math.min(LATE.chaseMax, Math.trunc(runOf(s, p).t / LATE.chaseEvery));
  const add = (kind: MobKind, cap: number) => {
    if (standing(s, kind) >= cap + more) return;
    const at = body(0, 0);
    if (s.yard) sidePoint(s, s.yard.side, at);
    else spawnPoint(s, p.x, p.y, at);
    s.spawns.push({ kind, x: at.x, y: at.y });
  };
  add('mask', c >= LATE.mask.cap2From ? LATE.mask.cap2 : LATE.mask.cap);
  if (c >= LATE.serpent.from) add('serpent', s.yard ? STAGE.late.serpents : LATE.serpent.cap);
  if (c >= LATE.fuse.from) add('fuse', LATE.fuse.cap);
}

/** Hero p's eased step (FP a tick) and how long he has kept running. */
function runOf(s: SimState, p: Player): { x: number; y: number; t: number } {
  return p.dead ? { x: 0, y: 0, t: 0 } : s.ground!.runs[p.owner];
}

/** `pct` percent of a mob's blow, LATE.chaseHurt percent more for each LATE.chaseEvery p has kept running (not in a yard: STAGE.chase). */
function chaseHurt(s: SimState, p: Player, pct: number): number {
  if (s.yard) return blowPct(s, pct);
  return blowPct(s, pct + Math.trunc((pct * LATE.chaseHurt * Math.trunc(runOf(s, p).t / LATE.chaseEvery)) / 100));
}

function mask(s: SimState, events: SimEvent[], m: Mob, p: Player): void {
  const k = LATE.mask;
  if (m.t > 0) {
    m.t--;
    return;
  }
  if (m.t < 0) {
    if (++m.t < 0) return;
    // it strikes where it marked (the hazard goes off this tick) and rests
    teleport(m, m.vx, m.vy);
    m.vx = m.vy = 0;
    m.t = k.cooldown;
    return;
  }
  const r = runOf(s, p);
  if (r.t < k.run || dist(p.x - m.x, p.y - m.y) > k.range) return;
  const at = body(p.x + r.x * k.lead, p.y + r.y * k.lead);
  if (s.yard) {
    keepIn(s.config, at);
    clearOf(s, at, CLEAR.mob);
  }
  m.vx = at.x;
  m.vy = at.y;
  m.t = -k.warn;
  s.ground!.hazards.push(circle('mask', m.vx, m.vy, k.radius, k.warn, k.warn + 1, 1, chaseHurt(s, p, k.hurtPercent), 0));
  events.push({ type: 'maskMark', x: m.vx, y: m.vy });
}

function serpent(s: SimState, events: SimEvent[], m: Mob, p: Player): void {
  const k = LATE.serpent;
  if (m.t > 0) {
    m.t--;
    return;
  }
  if (m.t < 0) {
    if (m.t < -crossTicks(s)) {
      m.t++;
      return;
    }
    m.x += m.vx;
    m.y += m.vy;
    if (m.t % k.drop === 0)
      s.ground!.hazards.push(circle('trail', m.x, m.y, k.radius, k.warn, k.life, k.every, chaseHurt(s, p, k.hurtPercent), 0));
    if (++m.t === 0) {
      m.vx = m.vy = 0;
      m.t = k.cooldown;
    }
    return;
  }
  const r = runOf(s, p);
  const d = dist(r.x, r.y);
  if (r.t < k.run || d === 0) return;
  if (s.yard) {
    if (!setDue(s, s.yard)) atGate(s, events, m, p, r.y);
    return;
  }
  // ahead of him and off to one side, crossing back over his line
  const hx = Math.trunc((r.x * TRIG_ONE) / d);
  const hy = Math.trunc((r.y * TRIG_ONE) / d);
  const side = s.ai.int(2) === 0 ? -1 : 1;
  const px = -hy * side;
  const py = hx * side;
  teleport(m, p.x + Math.trunc((hx * k.ahead + px * k.side) / TRIG_ONE), p.y + Math.trunc((hy * k.ahead + py * k.side) / TRIG_ONE));
  m.vx = -Math.trunc((px * k.speed) / TRIG_ONE);
  m.vy = -Math.trunc((py * k.speed) / TRIG_ONE);
  m.t = -k.cross;
  events.push({ type: 'serpent', x: m.x, y: m.y });
}

/** How long a serpent's crossing takes: in a yard from the side wall to the one opposite. */
export function crossTicks(s: SimState): number {
  const { speed, cross } = LATE.serpent;
  return s.yard ? Math.ceil((2 * wallLimit(s.config).w) / speed) : cross;
}

/** Serpent m goes to the side gate away from hero p, on the clear way nearest the height he runs for (`vy` a tick), and lights it. */
function atGate(s: SimState, events: SimEvent[], m: Mob, p: Player, vy: number): void {
  const from = p.x > 0 ? LEFT : RIGHT;
  const gate = yardGates(s.config.wide === true)[from + clearLane(s, LATE.serpent.radius, [p.y + vy * STAGE.late.ahead])];
  const inward = -Math.sign(gate.x);
  teleport(m, gate.x + inward * YARD.inset, gate.y);
  m.vx = inward * LATE.serpent.speed;
  m.vy = 0;
  m.t = -(crossTicks(s) + STAGE.late.warn);
  events.push({ type: 'serpent', x: m.x, y: m.y });
}

/** The gate a serpent waits at (an index of yardGates) and the ticks until it sets off, null while none does. */
export function serpentGate(s: SimState): { gate: number; t: number } | null {
  if (!s.yard) return null;
  const cross = crossTicks(s);
  const m = s.mobs.find((o) => o.kind === 'serpent' && o.hp > 0 && o.t < -cross);
  if (!m) return null;
  const gates = yardGates(s.config.wide === true);
  const from = m.vx > 0 ? LEFT : RIGHT;
  const near = (k: number) => Math.abs(gates[from + k].y - m.y);
  return { gate: from + [0, 1, 2].reduce((best, k) => (near(k) < near(best) ? k : best)), t: -m.t - cross };
}

function fuse(s: SimState, events: SimEvent[], m: Mob, p: Player): void {
  const k = LATE.fuse;
  if (m.t > 0) {
    if (--m.t === 0) blow(s, m, k.nearPercent);
    return;
  }
  if (m.t < 0) {
    m.t++;
    if (m.t < -k.dash) return;
    if (m.t === -k.dash) aim(s, m, p);
    m.x += m.vx;
    m.y += m.vy;
    if (intoWall(s, m) || m.t === 0 || (!p.dead && dist(p.x - m.x, p.y - m.y) <= k.hit)) blow(s, m, 100, p);
    return;
  }
  if (p.dead) return;
  const r = runOf(s, p);
  const ox = m.x - p.x;
  const oy = m.y - p.y;
  const d = dist(ox, oy);
  if (r.t >= k.run && d <= k.behind && ox * r.x + oy * r.y < 0) {
    m.t = -(k.warn + k.dash);
    events.push({ type: 'fuseLit', x: m.x, y: m.y });
  } else if (r.t === 0 && d <= k.near) {
    m.t = k.mark;
    events.push({ type: 'fuseLit', x: m.x, y: m.y });
  }
}

/** Whether m has dashed into a wall of a yard, where it is then put. */
function intoWall(s: SimState, m: Mob): boolean {
  if (!s.yard) return false;
  const { x, y } = m;
  keepIn(s.config, m);
  return m.x !== x || m.y !== y;
}

/** Fuse ghost m sets off along the line to where hero p will be in LATE.fuse.lead ticks. */
function aim(s: SimState, m: Mob, p: Player): void {
  const k = LATE.fuse;
  const r = runOf(s, p);
  const to = body(p.x + r.x * k.lead, p.y + r.y * k.lead);
  if (s.yard) keepIn(s.config, to);
  const ox = to.x - m.x;
  const oy = to.y - m.y;
  const d = dist(ox, oy);
  const speed = Math.trunc((HERO.speed * k.speedPercent) / 100);
  m.vx = d === 0 ? speed : Math.trunc((ox * speed) / d);
  m.vy = d === 0 ? 0 : Math.trunc((oy * speed) / d);
}

/**
 * Fuse ghost m blows up where it is, at `pct` percent (harder the longer hero p, its mark, has kept running):
 * heroes and mobs around are hurt (the next maps step), it is gone without a gem.
 */
function blow(s: SimState, m: Mob, pct: number, p?: Player): void {
  const k = LATE.fuse;
  const hurt = Math.trunc(((p ? chaseHurt(s, p, k.hurtPercent) : blowPct(s, k.hurtPercent)) * pct) / 100);
  const mobHurt = Math.trunc((hpPct(s, k.mobPercent) * pct) / 100);
  s.ground!.hazards.push(circle('fuse', m.x, m.y, k.radius, 0, 1, 1, Math.max(1, hurt), Math.max(1, mobHurt)));
  m.hp = 0;
  m.t = 0;
  m.vx = m.vy = 0;
}
