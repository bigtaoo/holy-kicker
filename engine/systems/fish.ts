import { FISH } from '../content';
import type { SimEvent } from '../events';
import { dist2 } from '../math/fixed';
import type { Player, SimState } from '../state';
import { FORM } from '../forms';
import { fishLevel, flagOf, relicPct } from './build';
import { bossIndex, damage, eliteAt, shoveHit, targetAt } from './combat';
import { superArmor } from './elite';
import { credit, SRC_RELIC } from '../tally';

// The wooden fish relic (docs/content.md "Relics"): every tap sends a sound ring out from the
// hero; it grows to its reach and hits each enemy it passes once, the elite and the boss at
// full relic damage. Awakened (Stunning Bell) the ring reaches further and every fourth one
// stuns the mobs and the elite it passes (systems/horde.ts holds them). Its forms (forms.ts):
// Quick Taps rings often and short, the Great Bell seldom and wide, pushing the mobs back.

/** How close a target has to be for the hero to tap. */
export function fishStart(p: Player): number {
  return Math.trunc((fishLevel(p).reach * FISH.startPercent) / 100);
}

/** The mallet lands: a ring starts at the hero's feet. */
export function tap(s: SimState, events: SimEvent[], p: Player): void {
  const lv = fishLevel(p);
  p.taps++;
  const stun = p.awakened && p.taps % FISH.stunEvery === 0 ? FISH.stun : 0;
  const bell = flagOf(p) === 'push';
  s.rings.push({
    id: s.nextId++,
    owner: p.owner,
    x: p.x,
    y: p.y,
    radius: 0,
    reach: lv.reach,
    damage: relicPct(p, lv.damage),
    stun,
    hit: [],
    ...(bell ? { push: FORM.bellPush } : {}),
  });
  events.push({ type: 'ring', owner: p.owner, x: p.x, y: p.y, reach: lv.reach, stun: stun > 0, ...(bell ? { push: true } : {}) });
}

/** Grows every ring one tick and hits what it reached; a ring at its reach is gone. */
export function ringSystem(s: SimState, events: SimEvent[]): void {
  credit(s, SRC_RELIC);
  let w = 0;
  for (const r of s.rings) {
    const by = s.players.find((q) => q.owner === r.owner) ?? s.players[0];
    r.radius = Math.min(r.reach, r.radius + FISH.ringSpeed);
    const r2 = r.radius * r.radius;
    // gathered first: a mob that goes down respawns elsewhere and must not be hit twice
    const hits: number[] = [];
    for (let i = 0; i <= bossIndex(s); i++) {
      const t = targetAt(s, i);
      if (!t || dist2(t.x - r.x, t.y - r.y) > r2 || r.hit.includes(i)) continue;
      r.hit.push(i);
      hits.push(i);
    }
    for (const i of hits) {
      const e = eliteAt(s, i);
      if (r.stun > 0 && i < s.mobs.length) s.mobs[i].stun = r.stun;
      else if (r.stun > 0 && e && !superArmor(e)) e.stun = r.stun;
      // the Great Bell's ring pushes the mobs it does not fell (the elite and boss stand)
      if (r.push && i < s.mobs.length) shoveHit(s, events, i, by, null, r.damage, r.push, r.x, r.y, r);
      else damage(s, events, i, by, null, r.damage, false, r);
    }
    if (r.radius < r.reach) s.rings[w++] = r;
  }
  s.rings.length = w;
}
