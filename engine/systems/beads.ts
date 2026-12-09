import { BEADS, type BeadsRing } from '../content';
import type { SimEvent } from '../events';
import { FORM } from '../forms';
import { dist, dist2 } from '../math/fixed';
import { BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import type { Bead, Player, SimState } from '../state';
import { beadsRings, relicPct } from './build';
import { aimTarget, bossIndex, damage, targetAt } from './combat';
import { credit, SRC_RELIC } from '../tally';

// The prayer beads relic (docs/content.md "Relics"): the beads circle the hero for good and
// hit each enemy they touch once per pass, the elite and the boss at full relic damage, with
// no knockback (the big ones stay on the ring). Awakened (108 Beads) a second ring circles
// further out the other way. The hero never swings: kickSystem leaves a beads player alone.
// Its forms (forms.ts): the Wide Ring circles further out with a bead fewer; the Flung Bead
// now and then throws its lead bead at a foe and back, hitting on the way.

function place(b: Bead, p: Player, orbit: number): void {
  b.x = p.x + Math.trunc((cosB(b.angle) * orbit) / TRIG_ONE);
  b.y = p.y + Math.trunc((sinB(b.angle) * orbit) / TRIG_ONE);
}

/** Lays out p's beads anew when the count changed (a level-up), keeping each ring's first angle. */
function lay(s: SimState, p: Player, rings: readonly BeadsRing[]): void {
  const mine = s.beads.filter((b) => b.owner === p.owner);
  const total = rings.reduce((n, r) => n + r.count, 0);
  if (mine.length === total && rings.every((r, k) => mine.filter((b) => b.ring === k).length === r.count)) return;
  s.beads = s.beads.filter((b) => b.owner !== p.owner);
  rings.forEach((r, k) => {
    const a0 = mine.find((b) => b.ring === k)?.angle ?? Math.trunc((k * BRAD_FULL) / (2 * r.count));
    for (let i = 0; i < r.count; i++) {
      const b: Bead = { id: s.nextId++, owner: p.owner, ring: k, angle: (a0 + Math.trunc((i * BRAD_FULL) / r.count)) % BRAD_FULL,
        touching: [], x: 0, y: 0, px: 0, py: 0 };
      place(b, p, r.orbit);
      b.px = b.x;
      b.py = b.y;
      s.beads.push(b);
    }
  });
}

/**
 * Flung Bead: when its timer runs out, the owner's lead bead (the first on the inner ring not
 * already out) flies at the nearest foe within FORM.flingRange; with none the timer waits.
 */
function fling(s: SimState, p: Player): void {
  if (p.fling! > 0) {
    p.fling!--;
    return;
  }
  if (p.dead) return;
  const t = aimTarget(s, p.x, p.y, FORM.flingRange);
  const b = s.beads.find((q) => q.owner === p.owner && q.ring === 0 && !q.fly);
  if (t < 0 || !b) return;
  const foe = targetAt(s, t)!;
  b.fly = 1;
  b.fx = foe.x;
  b.fy = foe.y;
  p.fling = FORM.flingEvery;
}

/** A flung bead one tick along: out to its mark, then back to its place on the ring (ox, oy). */
function flyBead(b: Bead, ox: number, oy: number): void {
  const tx = b.fly === 1 ? b.fx! : ox;
  const ty = b.fly === 1 ? b.fy! : oy;
  const d = dist(tx - b.x, ty - b.y);
  if (d <= FORM.flingSpeed) {
    b.x = tx;
    b.y = ty;
    b.fly = b.fly === 1 ? 2 : 0;
    return;
  }
  b.x += Math.trunc(((tx - b.x) * FORM.flingSpeed) / d);
  b.y += Math.trunc(((ty - b.y) * FORM.flingSpeed) / d);
}

/** Turns every bead one tick around its owner and hits the targets it newly touches. */
export function beadSystem(s: SimState, events: SimEvent[]): void {
  credit(s, SRC_RELIC);
  for (const p of s.players) {
    if (p.relicId !== 'beads') continue;
    lay(s, p, beadsRings(p));
    if (p.fling !== undefined) fling(s, p);
  }
  const r2 = BEADS.radius * BEADS.radius;
  for (const b of s.beads) {
    const p = s.players.find((q) => q.owner === b.owner) ?? s.players[0];
    const ring = beadsRings(p)[b.ring];
    // odd rings turn the other way
    const spin = Math.trunc(BRAD_FULL / ring.turn);
    b.angle = (b.angle + (b.ring % 2 ? BRAD_FULL - spin : spin)) % BRAD_FULL;
    b.px = b.x;
    b.py = b.y;
    if (b.fly) {
      // its place on the ring keeps turning while it is out
      const ox = p.x + Math.trunc((cosB(b.angle) * ring.orbit) / TRIG_ONE);
      const oy = p.y + Math.trunc((sinB(b.angle) * ring.orbit) / TRIG_ONE);
      flyBead(b, ox, oy);
    } else {
      place(b, p, ring.orbit);
    }
    // a downed hero's beads turn without hitting
    if (p.dead) {
      b.touching.length = 0;
      continue;
    }
    // gathered first: a mob that goes down respawns elsewhere and leaves the bead
    const now: number[] = [];
    const fresh: number[] = [];
    for (let i = 0; i <= bossIndex(s); i++) {
      const t = targetAt(s, i);
      if (!t || dist2(t.x - b.x, t.y - b.y) >= r2) continue;
      now.push(i);
      if (!b.touching.includes(i)) fresh.push(i);
    }
    b.touching = now;
    for (const i of fresh) {
      damage(s, events, i, p, null, relicPct(p, ring.damage), false, b);
      // the target went down and came back elsewhere: it no longer touches this bead
      const t = targetAt(s, i);
      if (!t || dist2(t.x - b.x, t.y - b.y) >= r2) b.touching.splice(b.touching.indexOf(i), 1);
    }
  }
}
