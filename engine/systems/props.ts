import { MAP_RULES, mapOf } from '../config';
import type { SimEvent } from '../events';
import { circle, newGround, type Prop, type PropKind } from '../hazard';
import { dist2 } from '../math/fixed';
import { cosB, sinB, TRIG_ONE } from '../math/trig';
import type { Player, SimState } from '../state';
import { blowPct, groundOn, hazardSystem, hpPct, leadHero } from './hazards';
import { markStep } from './yardMark';

// Each map's own mechanic from act 2 (docs/content.md "Map mechanics"; tuning in MAP_RULES),
// and the 'maps' step that runs them with the hazards. Map 1 lights an incense altar to stand in
// for copper; map 2 floats gas bubbles to break among the horde; map 3 stands ice pillars that
// freeze the mobs around when broken (and block the way); map 4 sends the ghost soldiers marching
// through; map 5 has vents erupting on a beat. Props keep near the first hero, coming back ahead
// once left far behind.

/** The ground a new run of this state's config plays on, or none (chapters 1-5, the sandbox, the arena). */
export function setupGround(s: SimState): void {
  if (groundOn(s.config)) s.ground = newGround(s.config.players);
}

/** The 'maps' step: the map's mechanic, then the hazards. */
export function mapSystem(s: SimState, events: SimEvent[]): void {
  const g = s.ground;
  if (!g) return;
  const p = leadHero(s);
  const map = mapOf(s.config.chapter);
  if (!p.dead) {
    if (!s.yard) keepNear(s, p);
    kick(s, events);
    if (s.yard) {
      // in a yard without the mark the ground is there for the late mobs alone
      if (s.yard.stage?.sign === 'mark') {
        markStep(s, events, (pay) => burnAltar(s, events, pay));
        if (map === 5) erupt(s);
      }
    } else if (map === 1) altar(s, events, p);
    else if (map === 2) float(s, 'bubble', MAP_RULES.bubble.max, MAP_RULES.bubble.every, MAP_RULES.bubble.radius);
    else if (map === 3) float(s, 'pillar', MAP_RULES.pillar.count, MAP_RULES.pillar.every, MAP_RULES.pillar.radius);
    else if (map === 4) soldiers(s, events, p);
    else vents(s);
  }
  hazardSystem(s, events, (q) => breakProp(s, events, q));
  g.props = g.props.filter((q) => q.hp > 0);
}

/** A point `min`..`max` from p in a random way. */
function around(s: SimState, p: Player, min: number, max: number): { x: number; y: number } {
  const a = s.ai.int(65536);
  const r = s.ai.range(min, max);
  return { x: p.x + Math.trunc((cosB(a) * r) / TRIG_ONE), y: p.y + Math.trunc((sinB(a) * r) / TRIG_ONE) };
}

/** Props left `far` behind come back on the ring around p; a vent only once its last eruption has passed and died down. */
function keepNear(s: SimState, p: Player): void {
  const far = MAP_RULES.far * MAP_RULES.far;
  for (const q of s.ground!.props) {
    if (dist2(q.x - p.x, q.y - p.y) <= far || ventBusy(q)) continue;
    const at = around(s, p, MAP_RULES.ringMin, MAP_RULES.ringMax);
    q.x = at.x;
    q.y = at.y;
  }
}

/** Heroes touching a prop wear it down; at nothing it breaks. Vents cannot break. */
function kick(s: SimState, events: SimEvent[]): void {
  for (const q of s.ground!.props) {
    if (q.kind === 'vent' || q.hp <= 0) continue;
    const r = q.radius + MAP_RULES.touch;
    const touching = s.players.some((h) => !h.dead && dist2(h.x - q.x, h.y - q.y) <= r * r);
    if (touching && --q.hp === 0) breakProp(s, events, q);
  }
}

/** Prop q breaks: a bubble lets out its gas, a pillar freezes the mobs around. */
function breakProp(s: SimState, events: SimEvent[], q: Prop): void {
  q.hp = 0;
  events.push({ type: 'propBreak', kind: q.kind, x: q.x, y: q.y });
  if (q.kind === 'bubble') {
    const b = MAP_RULES.bubble;
    s.ground!.hazards.push(
      circle('gas', q.x, q.y, b.gas, b.warn, b.warn + b.life, b.pulse, blowPct(s, b.hurtPercent), hpPct(s, b.mobPercent)),
    );
  } else if (q.kind === 'pillar') {
    const k = MAP_RULES.pillar;
    for (const m of s.mobs) {
      if (m.hp > 0 && dist2(m.x - q.x, m.y - q.y) <= k.nova * k.nova) m.stun = Math.max(m.stun, k.stun);
    }
  }
}

/** One more prop of `kind` every `every` ticks while fewer than `max` stand. */
function float(s: SimState, kind: PropKind, max: number, every: number, radius: number): void {
  const g = s.ground!;
  if (g.propT > 0) g.propT--;
  if (g.propT > 0 || g.props.length >= max) return;
  const at = around(s, leadHero(s), MAP_RULES.ringMin, MAP_RULES.ringMax);
  g.props.push({ kind, x: at.x, y: at.y, radius, hp: MAP_RULES.kick, solid: kind === 'pillar', t: 0 });
  g.propT = every;
}

/** Whether this wave, `at` ticks in, is one of a mechanic's from wave `from`, every `every`. */
function due(s: SimState, from: number, every: number, at: number): boolean {
  return s.waveT === at && s.wave >= from && (s.wave - from) % every === 0;
}

/** Map 1: the incense altar lights on its waves; standing in it fills it, leaving burns it down. */
function altar(s: SimState, events: SimEvent[], p: Player): void {
  const g = s.ground!;
  const k = MAP_RULES.altar;
  if (!g.altar && due(s, k.from, k.every, k.at)) {
    const at = around(s, p, k.near, k.near);
    g.altar = { x: at.x, y: at.y, t: 0, life: k.life };
    events.push({ type: 'mapEvent', kind: 'altar', x: at.x, y: at.y });
  }
  burnAltar(s, events);
}

/** The lit altar's tick: filled, it counts toward the run's altars and does `pay`. */
function burnAltar(s: SimState, events: SimEvent[], pay?: () => void): void {
  const g = s.ground!;
  const k = MAP_RULES.altar;
  const a = g.altar;
  if (!a) return;
  const inside = s.players.some((h) => !h.dead && dist2(h.x - a.x, h.y - a.y) <= k.radius * k.radius);
  a.t = inside ? a.t + 1 : Math.max(0, a.t - 1);
  if (a.t >= k.need) {
    g.altars++;
    pay?.();
    events.push({ type: 'mapEvent', kind: 'altarDone', x: a.x, y: a.y });
    g.altar = null;
  } else if (--a.life <= 0) g.altar = null;
}

/**
 * Map 4: on their waves a column of ghost soldiers marches through the hero's spot one of four ways, its head
 * starting `back` behind him.
 */
function soldiers(s: SimState, events: SimEvent[], p: Player): void {
  const k = MAP_RULES.soldiers;
  if (!due(s, k.from, k.every, k.at)) return;
  const way = s.ai.int(4);
  const dx = way === 0 ? TRIG_ONE : way === 1 ? -TRIG_ONE : 0;
  const dy = way === 2 ? TRIG_ONE : way === 3 ? -TRIG_ONE : 0;
  const x = p.x - Math.trunc((dx * (k.back + k.len)) / TRIG_ONE);
  const y = p.y - Math.trunc((dy * (k.back + k.len)) / TRIG_ONE);
  s.ground!.hazards.push({
    kind: 'soldiers',
    x,
    y,
    radius: k.width,
    age: 0,
    warn: k.warn,
    life: k.warn + k.march,
    every: k.pulse,
    hurt: blowPct(s, k.hurtPercent),
    mobHurt: hpPct(s, k.mobPercent),
    dx,
    dy,
    speed: k.speed,
    len: k.len,
  });
  events.push({ type: 'mapEvent', kind: 'soldiers', x, y });
}

/** Whether vent q's eruption is still pending or dying down (the client's glow, groundLook.ts ventGlow): it must not move away from it. */
export function ventBusy(q: Prop): boolean {
  return q.kind === 'vent' && MAP_RULES.vent.beat - q.t < 2 * MAP_RULES.vent.warn;
}

/** Map 5: vents stand round the hero and erupt on their beats, staggered. */
function vents(s: SimState): void {
  const g = s.ground!;
  const k = MAP_RULES.vent;
  while (g.props.length < k.count) {
    const at = around(s, leadHero(s), MAP_RULES.ringMin, MAP_RULES.ringMax);
    // staggered, but each a full eruption's wind-up and glow (2 warn) away from its first, so a new vent never looks as if one were due
    g.props.push({ kind: 'vent', x: at.x, y: at.y, radius: k.size, hp: 1, solid: false, t: 1 + s.ai.int(k.beat - 2 * k.warn) });
  }
  erupt(s);
}

/** Every vent whose beat is up erupts. */
function erupt(s: SimState): void {
  const g = s.ground!;
  const k = MAP_RULES.vent;
  for (const q of g.props) {
    if (--q.t > 0) continue;
    q.t = k.beat;
    g.hazards.push(circle('vent', q.x, q.y, k.radius, k.warn, k.warn + 1, 1, blowPct(s, k.hurtPercent), hpPct(s, k.mobPercent)));
  }
}
