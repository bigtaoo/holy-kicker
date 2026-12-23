import { keepIn, walledRun } from '../walls';
import { THREATS } from '../config';
import type { SimEvent } from '../events';
import { dist } from '../math/fixed';
import { BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import { PUPPETEER } from '../night';
import type { Boss, Mob, Player, SimState } from '../state';
import { approach, recover, resting, slowFan, unit, windUp } from './nightBoss';
import { pushOut } from './running';
import { join } from './snow';

// The Shadow Puppeteer (night.ts PUPPETEER): keeps his distance, stepping sideways, and in turn
// plays (puppets of himself stand up around him, all of them trade places, then each throws a
// fan, his own the bigger) or leashes the hero (no hero gets further than PUPPETEER.leashDist from
// him until enough hits cut it, bossHurt.ts). A puppet is a mob ('puppet') that keeps its place
// beside him: (vx, vy) is its offset from him.

export function stepPuppeteer(s: SimState, b: Boss, target: Player, events: SimEvent[]): void {
  const n = b.night!;
  const shuffling = b.phase === 'act' && n.move === 'play';
  if (!shuffling) follow(s, b);
  if (resting(b, PUPPETEER.recover)) return;
  if (b.phase === 'walk') {
    b.cooldown--;
    keep(b, target);
    if (b.cooldown > 0 || dist(target.x - b.x, target.y - b.y) > PUPPETEER.range) return;
    windUp(b, b.shots++ % 2 === 1 ? 'leash' : 'play', events);
    return;
  }
  if (b.phase === 'windup') {
    if (b.t < (n.move === 'play' ? PUPPETEER.play : PUPPETEER.leashWindup)) return;
    b.phase = 'act';
    b.t = 0;
    n.cuts = 0;
    n.cutAt = -1;
    if (n.move === 'play') shuffle(s, b);
    events.push({ type: 'night', move: n.move, x: b.x, y: b.y });
    return;
  }
  if (n.move === 'leash') {
    for (const p of s.players) tether(s, b, p);
    if (b.t >= PUPPETEER.leash) recover(b, 0);
    return;
  }
  // the shuffle: everyone glides to their new place, then throws
  const left = PUPPETEER.shuffle - b.t + 1;
  if (left > 0) {
    b.x += Math.trunc((b.zoneX - b.x) / left);
    b.y += Math.trunc((b.zoneY - b.y) / left);
    for (const m of puppets(s)) {
      m.x += Math.trunc((b.zoneX + m.vx - m.x) / left);
      m.y += Math.trunc((b.zoneY + m.vy - m.y) / left);
    }
  }
  if (b.t < PUPPETEER.shuffle) return;
  slowFan(s, b.x, b.y, target.x, target.y, PUPPETEER.fan, THREATS.fanStep, THREATS.bulletSpeed);
  for (const m of puppets(s)) slowFan(s, m.x, m.y, target.x, target.y, PUPPETEER.puppetFan, THREATS.fanStep, THREATS.bulletSpeed, true);
  recover(b, 0);
}

/** The puppets standing now. */
export function puppets(s: SimState): Mob[] {
  return s.mobs.filter((m) => m.kind === 'puppet' && m.hp > 0);
}

/** Keeps PUPPETEER.keep (give or take the slack) from the hero, stepping sideways, the side turning each attack. */
function keep(b: Boss, target: Player): void {
  const d = dist(target.x - b.x, target.y - b.y);
  if (d > PUPPETEER.keep + PUPPETEER.slack) approach(b, target.x, target.y, PUPPETEER.speed, PUPPETEER.keep);
  const u = unit(b.x, b.y, target.x, target.y);
  if (d < PUPPETEER.keep - PUPPETEER.slack) {
    const back = Math.min(PUPPETEER.speed, PUPPETEER.keep - d);
    b.x -= Math.trunc((u.dx * back) / TRIG_ONE);
    b.y -= Math.trunc((u.dy * back) / TRIG_ONE);
  }
  const side = (b.shots & 2) === 0 ? PUPPETEER.side : -PUPPETEER.side;
  b.x += Math.trunc((-u.dy * side) / TRIG_ONE);
  b.y += Math.trunc((u.dx * side) / TRIG_ONE);
}

/** Puppets keep their places beside him. */
function follow(s: SimState, b: Boss): void {
  const speed = PUPPETEER.speed + PUPPETEER.side;
  for (const m of puppets(s)) approach(m, b.x + m.vx, b.y + m.vy, speed, 0);
}

/**
 * The puppets stand up (up to PUPPETEER.puppets) and everyone draws a place: the puppeteer's
 * middle or one of the ring around it. (zoneX, zoneY) is where he goes; a puppet's offset is from there.
 */
function shuffle(s: SimState, b: Boss): void {
  const cx = b.x;
  const cy = b.y;
  const places: { x: number; y: number }[] = [{ x: 0, y: 0 }];
  const base = s.ai.int(BRAD_FULL);
  for (let k = 0; k < PUPPETEER.puppets; k++) {
    const a = base + Math.trunc((k * BRAD_FULL) / PUPPETEER.puppets);
    places.push({ x: Math.trunc((cosB(a) * PUPPETEER.spread) / TRIG_ONE), y: Math.trunc((sinB(a) * PUPPETEER.spread) / TRIG_ONE) });
  }
  // fill up: each missing puppet stands up on a free place of the ring
  const standing = puppets(s);
  for (let k = standing.length; k < PUPPETEER.puppets; k++) standing.push(join(s, 'puppet', cx + places[k + 1].x, cy + places[k + 1].y));
  // draw: a shuffle of the places (Fisher-Yates); the puppeteer takes the first
  for (let i = places.length - 1; i > 0; i--) {
    const j = s.ai.int(i + 1);
    [places[i], places[j]] = [places[j], places[i]];
  }
  b.zoneX = cx + places[0].x;
  b.zoneY = cy + places[0].y;
  standing.forEach((m, k) => {
    m.vx = places[k + 1].x - places[0].x;
    m.vy = places[k + 1].y - places[0].y;
  });
}

/**
 * The leash: a hero further than PUPPETEER.leashDist from him is pulled back to it, but never into a solid
 * prop or past the arena's walls.
 */
function tether(s: SimState, b: Boss, p: Player): void {
  const dx = p.x - b.x;
  const dy = p.y - b.y;
  const d = dist(dx, dy);
  if (d <= PUPPETEER.leashDist) return;
  p.x = b.x + Math.trunc((dx * PUPPETEER.leashDist) / d);
  p.y = b.y + Math.trunc((dy * PUPPETEER.leashDist) / d);
  if (s.ground) pushOut(s.ground.props, p);
  if (walledRun(s.config)) keepIn(s.config, p);
}
