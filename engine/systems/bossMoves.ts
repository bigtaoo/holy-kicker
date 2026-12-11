import { ABBOT_LEAP, ACTS, actRule, CARP_GEYSER, HURT, THREATS, WITCH_GRAVES } from '../config';
import type { SimEvent } from '../events';
import { BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import type { Boss, Player, SimState } from '../state';
import { ring } from './threats';

// The map bosses' act moves (engine 66, foes.ts ABBOT_LEAP, CARP_GEYSER, WITCH_GRAVES): from
// act 2 the Fallen Abbot leaps once hurt, from act 3 the Black Carp King calls up a chase of
// geysers, from act 4 the Bone Witch once hurt opens graves around the hero. Each marks its ground
// first (THREATS zones, which warn for THREATS.warn), so every one is read and dodged the same way.

/** Whether a chapter run of this chapter has learnt the move of act `act`. */
export function actMove(s: SimState, act: number): boolean {
  return s.config.waves !== 0 && actRule(s.config.chapter, act);
}

/** Whether `b` is down to `pct` percent of its health. */
function hurtTo(b: Boss, pct: number): boolean {
  return b.hp * 100 <= b.maxHp * pct;
}

/**
 * Whether the abbot, his cooldown done, leaps now instead of slamming: from act 2, below half
 * his health, every other attack and whenever the hero is beyond his slam.
 */
export function abbotLeaps(s: SimState, b: Boss, outOfReach: boolean): boolean {
  if (!actMove(s, ACTS.leap) || !hurtTo(b, ABBOT_LEAP.belowPercent)) return false;
  return outOfReach || b.shots++ % 2 === 1;
}

/** The abbot marks his landing on the hero and goes up ('act'). */
export function startLeap(s: SimState, b: Boss, target: Player, events: SimEvent[]): void {
  b.zoneX = target.x;
  b.zoneY = target.y;
  b.phase = 'act';
  b.t = 0;
  s.zones.push({ x: b.zoneX, y: b.zoneY, radius: ABBOT_LEAP.radius, age: 0, hurt: HURT.leap });
  events.push({ type: 'bossMove', move: 'leap', x: b.zoneX, y: b.zoneY });
}

/** Steps the abbot in the air: he comes down as his circle goes off, then lies winded. */
export function stepLeap(s: SimState, b: Boss, events: SimEvent[]): void {
  if (b.t <= THREATS.warn) {
    const left = THREATS.warn - b.t + 1;
    b.x += Math.trunc((b.zoneX - b.x) / left);
    b.y += Math.trunc((b.zoneY - b.y) / left);
  }
  if (b.t < THREATS.warn) return;
  ring(s, b.x, b.y, ABBOT_LEAP.radius, ABBOT_LEAP.ring, s.tick);
  events.push({ type: 'bossSlam', x: b.x, y: b.y, radius: ABBOT_LEAP.radius });
  b.phase = 'recover';
  // the recover runs from its start for BOSS.recover; the leap's longer rest counts below 0
  b.t = -ABBOT_LEAP.winded;
}

/** Whether the carp, its cooldown done, calls up geysers instead of diving: from act 3, every other attack. */
export function carpGeysers(s: SimState, b: Boss): boolean {
  return actMove(s, ACTS.geyser) && b.shots++ % 2 === 1;
}

/** Steps the carp's geyser chase ('act'): it rears, then wells a geyser up under the hero every so often. */
export function stepGeysers(s: SimState, b: Boss, target: Player, events: SimEvent[]): void {
  const k = CARP_GEYSER;
  const at = b.t - k.rear;
  if (at >= 0 && at % k.every === 0 && at / k.every < k.count) {
    s.zones.push({ x: target.x, y: target.y, radius: k.radius, age: 0, hurt: HURT.geyser });
    events.push({ type: 'bossMove', move: 'geyser', x: target.x, y: target.y });
  }
  if (at < (k.count - 1) * k.every) return;
  b.phase = 'recover';
  b.t = 0;
}

/** Whether the witch opens graves instead of calling skeletons up around her: from act 4, below half her health. */
export function witchGraves(s: SimState, b: Boss): boolean {
  return actMove(s, ACTS.graves) && hurtTo(b, WITCH_GRAVES.belowPercent);
}

/**
 * Graves open on the hero and round him; `room` of them (the ring's first) let a skeleton out when
 * they go off, the rest only hurt.
 */
export function openGraves(s: SimState, b: Boss, target: Player, room: number, events: SimEvent[]): void {
  const k = WITCH_GRAVES;
  const grave = (x: number, y: number, raise: boolean) =>
    s.zones.push(
      raise ?
        { x, y, radius: k.radius, age: 0, hurt: HURT.grave, raise: 'skeleton' } :
        { x, y, radius: k.radius, age: 0, hurt: HURT.grave },
    );
  grave(target.x, target.y, false);
  // the ring turns from one opening to the next, so the gaps are never where they were
  const turn = Math.trunc((b.shots * BRAD_FULL) / (2 * k.count));
  for (let i = 0; i < k.count; i++) {
    const a = turn + Math.trunc((i * BRAD_FULL) / k.count);
    grave(target.x + Math.trunc((cosB(a) * k.dist) / TRIG_ONE), target.y + Math.trunc((sinB(a) * k.dist) / TRIG_ONE), i < room);
  }
  events.push({ type: 'bossMove', move: 'grave', x: target.x, y: target.y });
}
