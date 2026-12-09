import { BOWL } from '../content';
import type { SimEvent } from '../events';
import { dist, dist2 } from '../math/fixed';
import type { Bowl, Player, SimState } from '../state';
import { FORM, type FormFlag } from '../forms';
import { cosB, sinB, TRIG_ONE } from '../math/trig';
import { bowlLevel, flagOf, gainXp, relicPct } from './build';
import { aimTarget, bossIndex, damage, downMob, kickTarget, MOB_GEM, targetAt } from './combat';
import { clamShut } from './bog';
import { credit, SRC_RELIC } from '../tally';

// The alms bowl relic (docs/content.md "Relics"): thrown at a target in reach, it flies its
// reach and comes back to the hero, hitting each enemy it passes once each way, the elite and
// the boss at full relic damage. On the way out it drags mobs it hit along and leaves them at
// the far end, clearing room around the hero. Awakened (Bottomless Bowl) it swallows them
// instead: they go down without a gem and their experience goes straight to the thrower.
// One bowl per hero is in the air; the next throw waits for the catch. Its forms (forms.ts):
// Twin Bowls throws two weaker ones at two targets (the next throw waits for both), the
// Spinning Bowl stops on its target (at least FORM.spinNear % of its reach out, at most its far
// end) and spins there, hitting all around it and drawing the mobs nearby in, dragging none.

export function bowlInAir(s: SimState, p: Player): boolean {
  return s.bowls.some((b) => b.owner === p.owner);
}

/** The throw leaves the hero's hand at the target (the boss and the elite first), or straight ahead. */
export function throwBowl(s: SimState, p: Player): void {
  const lv = bowlLevel(p);
  const flag = flagOf(p);
  const t = kickTarget(s, p, lv.reach);
  const target = t >= 0 ? targetAt(s, t)! : null;
  const dx = target ? target.x - p.x : p.facing;
  const dy = target ? target.y - p.y : 0;
  launch(s, p, dx, dy, flag, target !== null);
  if (flag !== 'twin') return;
  // Twin Bowls: the second at the nearest other foe in reach, else turned off the first
  const t2 = t >= 0 ? aimTarget(s, p.x, p.y, lv.reach, t) : -1;
  const second = t2 >= 0 ? targetAt(s, t2)! : null;
  if (second) return launch(s, p, second.x - p.x, second.y - p.y, flag);
  const c = cosB(FORM.twinTurn);
  const sn = sinB(FORM.twinTurn);
  launch(s, p, Math.trunc((dx * c - dy * sn) / TRIG_ONE), Math.trunc((dx * sn + dy * c) / TRIG_ONE), flag);
}

function launch(s: SimState, p: Player, dx: number, dy: number, flag: FormFlag | null, aimed = false): void {
  const lv = bowlLevel(p);
  const d = dist(dx, dy) || 1;
  // the Spinning Bowl stops on its target, not past it, but never close in: there it would draw the crowd onto the hero
  const near = Math.trunc((lv.reach * FORM.spinNear) / 100);
  const travel = flag === 'spin' && aimed ? Math.min(lv.reach, Math.max(BOWL.speed, near, d)) : lv.reach;
  s.bowls.push({
    id: s.nextId++,
    owner: p.owner,
    x: p.x,
    y: p.y,
    px: p.x,
    py: p.y,
    vx: Math.trunc((dx * BOWL.speed) / d),
    vy: Math.trunc((dy * BOWL.speed) / d),
    travel,
    back: false,
    damage: relicPct(p, lv.damage),
    carry: lv.carry,
    swallow: p.awakened,
    swallowed: 0,
    hit: [],
    carried: [],
    ...(flag === 'spin' ? { spin: FORM.spinTicks } : {}),
  });
}

/** Flies every bowl one tick, drags its catch and hits what it reached; a caught bowl is gone. */
export function bowlSystem(s: SimState, events: SimEvent[]): void {
  credit(s, SRC_RELIC);
  let w = 0;
  for (const b of s.bowls) {
    const by = s.players.find((q) => q.owner === b.owner) ?? s.players[0];
    b.px = b.x;
    b.py = b.y;
    if (b.back) {
      const dx = by.x - b.x;
      const dy = by.y - b.y;
      const d = dist(dx, dy);
      if (d <= BOWL.speed + BOWL.catch) continue;
      b.vx = Math.trunc((dx * BOWL.speed) / d);
      b.vy = Math.trunc((dy * BOWL.speed) / d);
    }
    b.x += b.vx;
    b.y += b.vy;
    if (!b.back) drag(s, b);
    hit(s, events, b, by);
    if (!b.back) {
      b.travel -= BOWL.speed;
      // the Spinning Bowl stands at its far end, pulsing, before it turns
      if (b.travel <= 0 && b.spin) {
        b.vx = b.vy = 0;
        if (--b.spin % FORM.spinEvery === 0) pulse(s, events, b, by);
      }
      if (b.travel <= 0 && !b.spin) {
        // the catch stays at the far end and is not hit again on the way back
        b.back = true;
        b.hit = b.carried;
        b.carried = [];
      }
    }
    s.bowls[w++] = b;
  }
  s.bowls.length = w;
}

/** Carried mobs move with the bowl; one that went down (and respawned far away) is let go. */
function drag(s: SimState, b: Bowl): void {
  const hold2 = BOWL.hold * BOWL.hold;
  b.carried = b.carried.filter((i) => {
    const m = s.mobs[i];
    if (!m || dist2(m.x - b.px, m.y - b.py) > hold2) return false;
    m.x += b.vx;
    m.y += b.vy;
    return true;
  });
}

function hit(s: SimState, events: SimEvent[], b: Bowl, by: Player): void {
  const r2 = BOWL.radius * BOWL.radius;
  // gathered first: a mob that goes down respawns elsewhere and must not be hit twice
  const hits: number[] = [];
  for (let i = 0; i <= bossIndex(s); i++) {
    const t = targetAt(s, i);
    if (!t || dist2(t.x - b.x, t.y - b.y) > r2 || b.hit.includes(i)) continue;
    b.hit.push(i);
    hits.push(i);
  }
  for (const i of hits) {
    const mob = i < s.mobs.length;
    // a shut clam is not swallowed: it takes the bowl's hit, and blocks it (damage)
    if (mob && b.swallow && b.swallowed < b.carry && !clamShut(s.mobs[i])) {
      b.swallowed++;
      downMob(s, events, i, by, false);
      gainXp(by, MOB_GEM);
      continue;
    }
    damage(s, events, i, by, null, b.damage, false, b);
    // still in reach: it took the blow without going down, so it comes along (not with the Spinning Bowl)
    const m = s.mobs[i];
    if (mob && !b.back && !b.swallow && b.spin === undefined && b.carried.length < b.carry && dist2(m.x - b.x, m.y - b.y) <= r2)
      b.carried.push(i);
  }
}

/**
 * A Spinning Bowl's pulse: the standing mobs within FORM.spinPull are drawn FORM.spinDraw towards
 * it, then everything within FORM.spinRadius is hit at FORM.spinDamage % (or, awakened, swallowed).
 */
function pulse(s: SimState, events: SimEvent[], b: Bowl, by: Player): void {
  const p2 = FORM.spinPull * FORM.spinPull;
  for (const m of s.mobs) {
    const dx = b.x - m.x;
    const dy = b.y - m.y;
    const d2 = dist2(dx, dy);
    if (m.hp <= 0 || d2 === 0 || d2 > p2) continue;
    const d = dist(dx, dy) || 1;
    const k = Math.min(d, FORM.spinDraw);
    m.x += Math.trunc((dx * k) / d);
    m.y += Math.trunc((dy * k) / d);
  }
  const r2 = FORM.spinRadius * FORM.spinRadius;
  // gathered first: a mob that goes down respawns elsewhere and must not be hit twice
  const hits: number[] = [];
  for (let i = 0; i <= bossIndex(s); i++) {
    const t = targetAt(s, i);
    if (t && dist2(t.x - b.x, t.y - b.y) <= r2) hits.push(i);
  }
  for (const i of hits) {
    if (i < s.mobs.length && b.swallow && b.swallowed < b.carry && !clamShut(s.mobs[i])) {
      b.swallowed++;
      downMob(s, events, i, by, false);
      gainXp(by, MOB_GEM);
    } else {
      damage(s, events, i, by, null, Math.trunc((b.damage * FORM.spinDamage) / 100), false, b);
    }
  }
}
