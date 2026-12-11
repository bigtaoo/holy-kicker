import { BOSS, CARP, DEMON, EMPOWERED, HURT, isNight, JUDGE, WITCH, type BossKind } from '../config';
import type { HurtFn, SimEvent } from '../events';
import { dist, dist2 } from '../math/fixed';
import { cosB, sinB, TRIG_ONE } from '../math/trig';
import { body, teleport, type Boss, type SimState } from '../state';
import { stepBell } from './bell';
import { abbotLeaps, startLeap, stepLeap } from './bossMoves';
import { stepCarp } from './carp';
import { stepDemon } from './demon';
import { nearestPlayer } from './horde';
import { newNight, nightCooldown, nightDown } from './nightBoss';
import { stepGolem } from './golem';
import { stepOgre } from './ogre';
import { stepPuppeteer } from './puppeteer';
import { ring } from './threats';
import { stepJudge } from './judge';
import { stepTurtle } from './turtle';
import { stepWitch } from './witch';

// The boss lumbers after the nearest player and, once close, winds up a two-fisted slam on a
// marked circle in front of it. The circle shows for the whole wind-up so the player can step
// out; after the slam it stands winded for a moment. Defeated, it lies down; in a chapter it
// is then gone (systems/waves.ts), in the sandbox it comes back later from a random side.
// Empowered (the later chapters' mid-boss), it rests less and every slam also sends a bullet
// ring out from the rim of its circle, to slip through between the bullets. The Black Carp
// King (chapter 2's boss), the Bone Witch (chapter 3's), the Underworld Judge (chapter 4's) and
// the Inner Demon (chapter 5's) share the fall and the return, and move and attack their own
// ways (systems/carp.ts, systems/witch.ts, systems/judge.ts, systems/demon.ts), as do the night
// bosses of the later mid-boss waves (night.ts; systems/bell.ts, turtle.ts, ogre.ts, puppeteer.ts, golem.ts).
// From act 2 the abbot, hurt, also leaps (systems/bossMoves.ts).

export function newBoss(x: number, y: number, hp = BOSS.hp, empowered = false, kind: BossKind = 'abbot'): Boss {
  if (isNight(kind)) {
    return { ...body(x, y), kind, phase: 'walk', t: 0, cooldown: nightCooldown(kind), zoneX: x, zoneY: y, hp, maxHp: hp, empowered,
      shots: 0, affixes: 0, guard: 0, guardT: 0, night: newNight() };
  }
  const cooldown = kind === 'carp'
    ? CARP.cooldown
    : kind === 'witch'
    ? WITCH.cooldown
    : kind === 'judge'
    ? JUDGE.cooldown
    : kind === 'demon'
    ? DEMON.cooldown
    : BOSS.cooldown;
  return { ...body(x, y), kind, phase: 'walk', t: 0, cooldown, zoneX: x, zoneY: y, hp, maxHp: hp, empowered, shots: 0, affixes: 0, guard: 0,
    guardT: 0 };
}

/** Steps the boss; calls `hurt` for every player the slam lands on. */
export function bossSystem(s: SimState, events: SimEvent[], hurt: HurtFn): void {
  const b = s.boss;
  if (!b) return;
  b.px = b.x;
  b.py = b.y;
  b.t++;
  const target = nearestPlayer(s.players, b.x, b.y);
  if (b.phase === 'down') {
    if (b.night && b.t === 1) nightDown(s, b);
    if (b.t < BOSS.respawnAfter) return;
    if (s.config.waves > 0) {
      s.boss = null;
      return;
    }
    const a = s.ai.int(65536);
    const back = newBoss(
      target.x + Math.trunc((cosB(a) * BOSS.respawnDist) / TRIG_ONE),
      target.y + Math.trunc((sinB(a) * BOSS.respawnDist) / TRIG_ONE),
      b.maxHp,
      b.empowered,
      b.kind,
    );
    Object.assign(b, back);
    teleport(b, back.x, back.y);
    events.push({ type: 'bossBack' });
    return;
  }
  if (b.kind === 'carp') return stepCarp(s, b, target, events, hurt);
  if (b.kind === 'witch') return stepWitch(s, b, target, events);
  if (b.kind === 'judge') return stepJudge(s, b, target, events);
  if (b.kind === 'demon') return stepDemon(s, b, target, events);
  if (b.kind === 'bell') return stepBell(s, b, target, events, hurt);
  if (b.kind === 'turtle') return stepTurtle(s, b, target, events, hurt);
  if (b.kind === 'ogre') return stepOgre(s, b, target, events, hurt);
  if (b.kind === 'puppeteer') return stepPuppeteer(s, b, target, events);
  if (b.kind === 'golem') return stepGolem(s, b, target, events);
  const dx = target.x - b.x;
  const dy = target.y - b.y;
  const d = dist(dx, dy);
  if (b.phase === 'walk') {
    b.cooldown--;
    if (d > BOSS.stopDist) {
      const step = Math.min(BOSS.speed, d - BOSS.stopDist);
      b.x += Math.trunc((dx * step) / d);
      b.y += Math.trunc((dy * step) / d);
    }
    if (b.cooldown <= 0 && abbotLeaps(s, b, d > BOSS.slamRange)) return startLeap(s, b, target, events);
    if (b.cooldown <= 0 && d <= BOSS.slamRange) {
      // aim at the player, but never further out than the arms reach
      const reach = Math.min(d, BOSS.slamReach);
      b.zoneX = b.x + (d > 0 ? Math.trunc((dx * reach) / d) : 0);
      b.zoneY = b.y + (d > 0 ? Math.trunc((dy * reach) / d) : 0);
      b.phase = 'windup';
      b.t = 0;
      events.push({ type: 'bossWindup' });
    }
    return;
  }
  if (b.phase === 'act') return stepLeap(s, b, events);
  if (b.phase === 'windup') {
    if (b.t < BOSS.windup) return;
    b.phase = 'recover';
    b.t = 0;
    events.push({ type: 'bossSlam', x: b.zoneX, y: b.zoneY, radius: BOSS.slamRadius });
    const r2 = BOSS.slamRadius * BOSS.slamRadius;
    for (const p of s.players) if (dist2(p.x - b.zoneX, p.y - b.zoneY) <= r2) hurt(p.owner, HURT.slam, 'slam', b.zoneX, b.zoneY);
    if (b.empowered) ring(s, b.zoneX, b.zoneY, BOSS.slamRadius, EMPOWERED.ring, s.tick);
    return;
  }
  if (b.t >= BOSS.recover) {
    b.phase = 'walk';
    b.t = 0;
    b.cooldown = b.empowered ? EMPOWERED.cooldown : BOSS.cooldown;
  }
}
