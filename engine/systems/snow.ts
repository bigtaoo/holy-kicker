import { CASTER, HURT, WITCH, WOLF_LEADER, tempKind, type MobKind } from '../config';
import { curseHp } from './curses';
import type { SimEvent } from '../events';
import { dist, dist2 } from '../math/fixed';
import { newMob, teleport, underground, type Mob, type SimState } from '../state';
import { splitInto } from './ghost';
import { nearestPlayer } from './horde';
import { mobHp } from './waves';

// Chapter 3's mob mechanics (docs/enemies.md "Enemies"): the ice wraith, a zone caster, stops
// at range and every few seconds marks a frost circle where the hero stands, which goes off
// after the usual warning; the wolf leader's howl sends the mobs around it running fast; the
// Bone Witch's skeletons split into two bone crawlers when they fall. Skeletons and shards
// fall for good: they lie under the ground (health 0) and are reused by the next summons, so
// the horde does not grow without end.

/**
 * Casters count down to their circle, but only raise their arms (the last `windup`) with their
 * hero in range; once raised they cast whatever he does. A stunned one waits.
 */
export function casterSystem(s: SimState): void {
  for (const m of s.mobs) {
    if (m.kind !== 'caster' || m.stun > 0 || underground(m)) continue;
    const p = nearestPlayer(s.players, m.x, m.y);
    if (m.t === CASTER.windup + 1 && dist(p.x - m.x, p.y - m.y) > CASTER.range) continue;
    if (--m.t > 0) continue;
    s.zones.push({ x: p.x, y: p.y, radius: CASTER.radius, age: 0, hurt: HURT.frost });
    m.t = CASTER.cooldown + s.ai.int(CASTER.spread + 1);
  }
}

/** The wolf leader (or a hasted foe, systems/affixes.ts) howls: every mob standing within reach of it runs fast for a while. */
export function howl(s: SimState, e: { x: number; y: number }, events: SimEvent[]): void {
  const r2 = WOLF_LEADER.howlRadius * WOLF_LEADER.howlRadius;
  for (const m of s.mobs) if (!underground(m) && dist2(m.x - e.x, m.y - e.y) < r2) m.haste = WOLF_LEADER.haste;
  events.push({ type: 'howl', x: e.x, y: e.y, radius: WOLF_LEADER.howlRadius });
}

/** A skeleton fell at (x, y): its shards join at the end of the tick, side by side. */
export function split(s: SimState, x: number, y: number): void {
  splitInto(s, 'shard', WITCH.shards, WITCH.shardSpread, x, y);
}

/**
 * The tick's spawns join the horde: a fallen mob of the same kind lying under the ground comes
 * back up, else a new one is added. Run last, so target numbers hold through the tick.
 */
export function spawnSystem(s: SimState): void {
  for (const sp of s.spawns) join(s, sp.kind, sp.x, sp.y);
  s.spawns.length = 0;
}

/**
 * A mob of `kind` joins at (x, y) with the wave's health: one of that kind that fell for good
 * (tempKind, lying under the ground) comes back up, else a new one is added.
 */
export function join(s: SimState, kind: MobKind, x: number, y: number): Mob {
  return s.mobs[joinIndex(s, kind, x, y)];
}

/** join, giving the mob's index in s.mobs (a pair links by index). */
export function joinIndex(s: SimState, kind: MobKind, x: number, y: number): number {
  let i = s.mobs.findIndex((q) => q.kind === kind && tempKind(q.kind) && q.hp === 0);
  if (i < 0) {
    i = s.mobs.length;
    s.mobs.push(newMob(0, 0, 1, kind));
  }
  const m = s.mobs[i];
  teleport(m, x, y);
  m.hp = curseHp(s, mobHp(s.wave, kind, s.config.chapter, s.config.hard));
  m.stun = 0;
  m.haste = 0;
  m.t = 0;
  return i;
}
