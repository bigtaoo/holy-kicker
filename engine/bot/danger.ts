import { EMERGE } from '../config';
import type { RelicId } from '../content';
import { dist, toFp } from '../math/fixed';
import { rising, underground, type Elite, type SimState } from '../state';
import { laneDistance } from '../systems/elite';
import { groundDanger } from './groundSense';
import { nightDanger } from './nightSense';

// How the bot (bot/bot.ts) judges a place to stand: every enemy in reach counts, the closer the more,
// and what marks its blow ahead (a slam circle, a charge lane, a zone) counts most.

/** The reach of each kind of danger. */
const NEAR_MOB = toFp(300);
const NEAR_ELITE = toFp(450);
const NEAR_BOSS = toFp(500);
/**
 * A close relic lets the big ones come `near`, inside its reach; being further than `chase`
 * from one counts as danger too (the bot goes after it). null: keep away (the cuju).
 */
export interface CloseIn {
  near: number;
  chase: number;
}
export const CLOSE_IN: Record<RelicId, CloseIn | null> = {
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

/** How bad standing at (x, y) is: every enemy in reach counts, the closer the more; `seek` adds a lit altar's pull. */
export function danger(s: SimState, x: number, y: number, close: CloseIn | null, seek = false): number {
  let sum = foeDanger(s, x, y, close, seek);
  for (const m of s.mobs) {
    // a water ghost's mark counts like a slam circle; one deeper under the ground not at all
    if (!underground(m)) sum += press(m.x - x, m.y - y, NEAR_MOB, 1);
    else if (rising(m, EMERGE.warn)) sum += press(m.x - x, m.y - y, EMERGE.grab * 3, 20);
  }
  return sum;
}

/** What something (dx, dy) away counts for, the closer the more. */
function press(dx: number, dy: number, reach: number, weight: number): number {
  const d = dist(dx, dy);
  return d < reach ? (reach - d) * weight : 0;
}

/** `danger` without the horde's mobs: the ground, the elites and the boss, their marks and the bullets. */
export function foeDanger(s: SimState, x: number, y: number, close: CloseIn | null, seek = false): number {
  let sum = groundDanger(s, x, y, seek);
  const add = (bx: number, by: number, reach: number, weight: number) => {
    sum += press(bx - x, by - y, reach, weight);
  };
  const chase = (bx: number, by: number) => {
    const d = dist(bx - x, by - y);
    if (close && d > close.chase) sum += d - close.chase;
  };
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
