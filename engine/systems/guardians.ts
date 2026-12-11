import { SPELL_CAST } from '../content';
import type { SimEvent } from '../events';
import { dist, dist2 } from '../math/fixed';
import { atan2B, BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import { ownerOf, underground, type Player, type SimState, type SpellSlot } from '../state';
import { LANTERNS, LIONS, WOODEN, type Lion } from '../summons';
import { credit, spellSource } from '../tally';
import { lasting, slotStats, stat } from './build';
import { aimTarget, targetAt } from './combat';
import { area, crowd, placeField } from './spellArea';
import { vowHaste } from './synergyHits';

// Engine 65's three spells (docs/cards.md "The new spells"; their numbers in summons.ts). Stone Lions
// trot at the hero's side and pounce on each cast (the spell's cooldown is the pounce's); Wooden Men are
// planted toward the crowd, keep the mobs off their post and sweep with their arms; Sky Lanterns drift
// to the crowds and leave fire where they come down. None of them can be hit or aimed at.

/** A spell radius grown by the area stat. */
function scaled(p: Player, radius: number): number {
  return Math.trunc((radius * (100 + stat(p, 'area'))) / 100);
}

/** p's lions, in the order they joined. */
function lionsOf(s: SimState, p: Player): Lion[] {
  return s.lions.filter((l) => l.owner === p.owner);
}

/** Brings p's lions up to the count of their level (a new lion appears at his side). */
function muster(s: SimState, p: Player, slot: SpellSlot): void {
  const want = slotStats(slot).count;
  for (let n = lionsOf(s, p).length; n < want; n++) {
    s.lions.push({ id: s.nextId++, owner: p.owner, x: p.x, y: p.y, leap: 0, x0: 0, y0: 0, tx: 0, ty: 0, radius: 0, damage: 0, chain: 0 });
  }
}

/** Sets lion l leaping at the enemy nearest to it within reach; false when there is none. */
function pounce(s: SimState, l: Lion): boolean {
  const i = aimTarget(s, l.x, l.y, LIONS.reach);
  const t = i >= 0 ? targetAt(s, i) : null;
  if (!t) return false;
  l.x0 = l.x;
  l.y0 = l.y;
  l.tx = t.x;
  l.ty = t.y;
  l.leap = LIONS.leap;
  return true;
}

/** The lions' cast: every lion on the ground pounces. False when none found an enemy. */
export function castLions(s: SimState, p: Player, slot: SpellSlot): boolean {
  muster(s, p, slot);
  const l = slotStats(slot);
  let any = false;
  for (const lion of lionsOf(s, p)) {
    if (lion.leap > 0 || !pounce(s, lion)) continue;
    lion.radius = scaled(p, l.radius);
    lion.damage = l.damage;
    lion.chain = slot.evolved ? LIONS.chain : 0;
    any = true;
  }
  return any;
}

/**
 * Wooden Men planted toward the densest crowd within reach (else ahead of p): side by side round him,
 * or with `lane` three in a row across the crowd's way. False never: a post stands even with no one near.
 */
export function castWooden(s: SimState, events: SimEvent[], p: Player, slot: SpellSlot): boolean {
  const l = slotStats(slot);
  const r = scaled(p, l.radius);
  const at = crowd(s, p, r, [], WOODEN.reach);
  const brad = at ? atan2B(at[1] - p.y, at[0] - p.x) : p.facing < 0 ? BRAD_FULL / 2 : 0;
  const lane = slot.evolved;
  for (let k = 0; k < l.count; k++) {
    const off = k * 2 - (l.count - 1);
    let x: number;
    let y: number;
    if (lane) {
      // a row across the way: along the perpendicular of the hero's line to the crowd
      x = p.x + Math.trunc((cosB(brad) * WOODEN.plant) / TRIG_ONE) - Math.trunc((sinB(brad) * WOODEN.gap * off) / (2 * TRIG_ONE));
      y = p.y + Math.trunc((sinB(brad) * WOODEN.plant) / TRIG_ONE) + Math.trunc((cosB(brad) * WOODEN.gap * off) / (2 * TRIG_ONE));
    } else {
      const b = brad + Math.trunc((off * WOODEN.spread) / 2);
      x = p.x + Math.trunc((cosB(b) * WOODEN.plant) / TRIG_ONE);
      y = p.y + Math.trunc((sinB(b) * WOODEN.plant) / TRIG_ONE);
    }
    s.dummies.push({ id: s.nextId++, owner: p.owner, x, y, age: 0, life: lasting(p, l.life), radius: r, damage: l.damage, next: WOODEN.spin,
      lane });
    events.push({ type: 'summon', owner: p.owner, spell: 'wooden', x, y });
  }
  return true;
}

/** Sky Lanterns rising from p, each toward a different crowd within reach. False when no crowd is near. */
export function castLanterns(s: SimState, events: SimEvent[], p: Player, slot: SpellSlot): boolean {
  const l = slotStats(slot);
  const r = scaled(p, l.radius);
  const taken: { x: number; y: number }[] = [];
  for (let k = 0; k < l.count; k++) {
    const at = crowd(s, p, r, taken, LANTERNS.reach);
    if (!at) break;
    taken.push({ x: at[0], y: at[1] });
    s.lanterns.push({ id: s.nextId++, owner: p.owner, x0: p.x, y0: p.y - SPELL_CAST.chest, tx: at[0], ty: at[1], t: 0, radius: r,
      life: lasting(p, l.life), damage: l.damage, blast: slot.evolved ? LANTERNS.landPercent : 0 });
  }
  if (taken.length > 0) events.push({ type: 'summon', owner: p.owner, spell: 'lanterns', x: p.x, y: p.y });
  return taken.length > 0;
}

/** Where lion l stands in its leap: the straight line from its take-off to its landing. */
function leapAt(l: Lion): [number, number] {
  const done = LIONS.leap - l.leap;
  return [l.x0 + Math.trunc(((l.tx - l.x0) * done) / LIONS.leap), l.y0 + Math.trunc(((l.ty - l.y0) * done) / LIONS.leap)];
}

function lionSystem(s: SimState, events: SimEvent[]): void {
  if (s.lions.length === 0) return;
  credit(s, spellSource('lions'));
  const ranks = new Map<number, number>();
  const counts = new Map<number, number>();
  for (const l of s.lions) counts.set(l.owner, (counts.get(l.owner) ?? 0) + 1);
  for (const l of s.lions) {
    const p = ownerOf(s, l.owner);
    const k = ranks.get(l.owner) ?? 0;
    ranks.set(l.owner, k + 1);
    if (l.leap > 0) {
      l.leap--;
      [l.x, l.y] = leapAt(l);
      if (l.leap > 0) continue;
      const before = p.kills[spellSource('lions')];
      events.push({ type: 'pounce', owner: l.owner, x: l.x, y: l.y, radius: l.radius });
      area(s, events, p, l.x, l.y, l.radius, l.damage);
      // Golden Lions: a pounce that fells leaps again at once
      if (l.chain > 0 && p.kills[spellSource('lions')] > before && pounce(s, l)) l.chain--;
      continue;
    }
    // on the ground: trot to its place round the hero, spread evenly; one left far behind comes back at once
    const b = Math.trunc((BRAD_FULL * k) / (counts.get(l.owner) ?? 1)) + BRAD_FULL / 4;
    const hx = p.x + Math.trunc((cosB(b) * LIONS.ring) / TRIG_ONE);
    const hy = p.y + Math.trunc((sinB(b) * LIONS.ring) / TRIG_ONE);
    const d = dist(hx - l.x, hy - l.y);
    if (d > LIONS.leash || d <= LIONS.trot) {
      l.x = hx;
      l.y = hy;
    } else {
      l.x += Math.trunc(((hx - l.x) * LIONS.trot) / d);
      l.y += Math.trunc(((hy - l.y) * LIONS.trot) / d);
    }
  }
}

function dummySystem(s: SimState, events: SimEvent[]): void {
  if (s.dummies.length === 0) return;
  credit(s, spellSource('wooden'));
  const body2 = WOODEN.body * WOODEN.body;
  const pull2 = WOODEN.pull * WOODEN.pull;
  let w = 0;
  for (const d of s.dummies) {
    const p = ownerOf(s, d.owner);
    // solid: the mobs walk round the post; Wooden Lane draws the near ones in
    for (const m of s.mobs) {
      if (underground(m)) continue;
      // a mob right on the post steps off to the right
      const dx = m.x === d.x && m.y === d.y ? 1 : m.x - d.x;
      const dy = m.y - d.y;
      const d2 = dist2(dx, dy);
      if (d2 >= (d.lane ? pull2 : body2)) continue;
      const r = dist(dx, dy) || 1;
      if (d2 < body2) {
        m.x = d.x + Math.trunc((dx * WOODEN.body) / r);
        m.y = d.y + Math.trunc((dy * WOODEN.body) / r);
      } else {
        m.x -= Math.trunc((dx * WOODEN.pullSpeed) / r);
        m.y -= Math.trunc((dy * WOODEN.pullSpeed) / r);
      }
    }
    if (--d.next <= 0) {
      d.next = Math.max(1, Math.trunc((WOODEN.spin * (100 - vowHaste(p))) / 100));
      area(s, events, p, d.x, d.y, d.radius, d.damage);
    }
    if (++d.age < d.life) {
      s.dummies[w++] = d;
      continue;
    }
    if (d.lane) {
      const r = scaled(p, WOODEN.sinkRadius);
      events.push({ type: 'cast', kind: 'nova', x: d.x, y: d.y, radius: r });
      area(s, events, p, d.x, d.y, r, WOODEN.sinkPercent);
    }
  }
  s.dummies.length = w;
}

function lanternSystem(s: SimState, events: SimEvent[]): void {
  if (s.lanterns.length === 0) return;
  credit(s, spellSource('lanterns'));
  let w = 0;
  for (const q of s.lanterns) {
    if (++q.t < LANTERNS.drift) {
      s.lanterns[w++] = q;
      continue;
    }
    const p = ownerOf(s, q.owner);
    if (q.blast > 0) {
      events.push({ type: 'cast', kind: 'meteor', x: q.tx, y: q.ty, radius: q.radius });
      area(s, events, p, q.tx, q.ty, q.radius, q.blast);
    }
    placeField(s, events, p, q.tx, q.ty, q.radius, q.life, q.damage, { spell: 'lanterns' });
  }
  s.lanterns.length = w;
}

/** The summons' tick: lions trot and land, wooden men push and sweep, lanterns drift and drop. */
export function guardianSystem(s: SimState, events: SimEvent[]): void {
  lionSystem(s, events);
  dummySystem(s, events);
  lanternSystem(s, events);
}
