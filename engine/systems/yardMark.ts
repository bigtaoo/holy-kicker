import { MAP_RULES, MARK, mapOf } from '../config';
import type { SimEvent } from '../events';
import { newGround, type Prop, type PropKind } from '../hazard';
import { dist2 } from '../math/fixed';
import { TRIG_ONE } from '../math/trig';
import { dryAt } from '../obstacles';
import { lateYard, type StageRun } from '../stage';
import type { SimState } from '../state';
import { yardGates, yardHalf } from '../yard';
import { blowPct, hpPct } from './hazards';
import { yardCopper } from './variety';

// The yard behind a door with the map's mark (docs/yard-design.md "Yard kinds"; tuning: maps.ts MARK):
// the map's own mechanic is at work in it, at places of the yard instead of round the hero. Map 1's
// altar lights in another corner each wave, map 2's gas drifts in from the gates, map 3's pillars and
// map 5's vents stand at fixed places, and map 4's soldiers march in by one gate and out by the one
// opposite. The mechanics' own rules (props.ts, hazards.ts) are the open field's.

/** The ground of the yard the heroes enter: the map's under its mark, one the late mobs strike on where they come, none in any other. */
export function markYard(s: SimState, st: StageRun): void {
  if (st.sign === 'mark' || (s.yard && lateYard(s.config, s.yard))) s.ground = newGround(s.config.players);
  else delete s.ground;
}

/** The percent place (x, y) of the yard, or the nearest one clear of its stones and ponds by `r`. */
function place(s: SimState, [x, y]: readonly [number, number], r: number): { x: number; y: number } {
  const half = yardHalf(s.config.wide === true);
  return dryAt(s, Math.trunc((half.w * x) / 100), Math.trunc((half.h * y) / 100), r);
}

/** The mechanic's tick; `burn` is the lit altar's own (props.ts). */
export function markStep(s: SimState, events: SimEvent[], burn: (pay: () => void) => void): void {
  const map = mapOf(s.config.chapter);
  if (map === 1) {
    if (s.waveT === MARK.altar.at) lightAltar(s, events);
    burn(() => yardCopper(s, MARK.altar.copper));
  } else if (map === 2) bubbles(s);
  else if (map === 3) stand(s, 'pillar', MARK.pillar.every, MAP_RULES.pillar.radius, MARK.pillar.spots);
  else if (map === 4) {
    if (s.waveT === MARK.soldiers.at) soldiers(s, events);
  } else vents(s);
}

/** The altar lights in a corner, never the one it burnt in last. */
function lightAltar(s: SimState, events: SimEvent[]): void {
  const g = s.ground!;
  const { corners, life } = MARK.altar;
  const old = g.altar;
  const free = corners.map((c) => place(s, c, MAP_RULES.body)).filter((c) => !old || c.x !== old.x || c.y !== old.y);
  const at = free[s.ai.int(free.length)];
  g.altar = { x: at.x, y: at.y, t: 0, life };
  events.push({ type: 'mapEvent', kind: 'altar', x: at.x, y: at.y });
}

/** Gas bubbles come in by a gate and drift to the middle, stopping short of it. */
function bubbles(s: SimState): void {
  const g = s.ground!;
  const k = MARK.bubble;
  for (const q of g.props) {
    const d2 = dist2(q.x, q.y);
    if (d2 <= k.stop * k.stop) continue;
    // toward the middle along both axes at once: the nearer one is there first
    q.x -= Math.sign(q.x) * Math.min(k.drift, Math.abs(q.x));
    q.y -= Math.sign(q.y) * Math.min(k.drift, Math.abs(q.y));
  }
  if (g.propT > 0) g.propT--;
  if (g.propT > 0 || g.props.length >= k.max) return;
  const gates = yardGates(s.config.wide === true);
  const at = gates[s.ai.int(gates.length)];
  g.props.push(prop('bubble', at.x, at.y, MAP_RULES.bubble.radius));
  g.propT = k.every;
}

const prop = (kind: PropKind, x: number, y: number, radius: number, t = 0): Prop => ({
  kind,
  x,
  y,
  radius,
  hp: kind === 'vent' ? 1 : MAP_RULES.kick,
  solid: kind === 'pillar',
  t,
});

/** Every place of `spots` holds a prop: all of them from the start, a broken one's again after `every` ticks. */
function stand(s: SimState, kind: PropKind, every: number, radius: number, spots: readonly (readonly [number, number])[]): void {
  const g = s.ground!;
  if (g.props.length >= spots.length) {
    g.propT = every;
    return;
  }
  // the first tick finds none: they stand there as the heroes come in
  const first = g.propT === 0 && g.props.length === 0;
  if (!first && --g.propT > 0) return;
  for (const spot of spots) {
    const at = place(s, spot, radius + MAP_RULES.body);
    const taken = g.props.some((q) => q.x === at.x && q.y === at.y);
    // never up under a hero's feet
    if (taken || s.players.some((p) => !p.dead && dist2(p.x - at.x, p.y - at.y) < MARK.clear * MARK.clear)) continue;
    g.props.push(prop(kind, at.x, at.y, radius));
    if (!first) break;
  }
  g.propT = every;
}

/** The vents stand from the first tick, their beats (props.ts) one after another. */
function vents(s: SimState): void {
  const g = s.ground!;
  const { spots } = MARK.vent;
  if (g.props.length > 0) return;
  const { beat, size } = MAP_RULES.vent;
  spots.forEach((spot, i) => {
    const at = place(s, spot, MAP_RULES.body);
    g.props.push(prop('vent', at.x, at.y, size, 1 + Math.trunc((beat * (i + 1)) / spots.length)));
  });
}

/** The soldiers' column comes in by a gate and leaves by the one opposite. */
function soldiers(s: SimState, events: SimEvent[]): void {
  const k = MAP_RULES.soldiers;
  const { len } = MARK.soldiers;
  const wide = s.config.wide === true;
  const half = yardHalf(wide);
  const gates = yardGates(wide);
  const from = gates[s.ai.int(gates.length)];
  const upright = Math.abs(from.y) === half.h;
  const dx = upright ? 0 : -Math.sign(from.x) * TRIG_ONE;
  const dy = upright ? -Math.sign(from.y) * TRIG_ONE : 0;
  const x = from.x - Math.trunc((dx * len) / TRIG_ONE);
  const y = from.y - Math.trunc((dy * len) / TRIG_ONE);
  const march = Math.trunc(((upright ? half.h : half.w) * 2 + len) / k.speed);
  s.ground!.hazards.push({ kind: 'soldiers', x, y, radius: k.width, age: 0, warn: k.warn, life: k.warn + march, every: k.pulse,
    hurt: blowPct(s, k.hurtPercent), mobHurt: hpPct(s, k.mobPercent), dx, dy, speed: k.speed, len });
  events.push({ type: 'mapEvent', kind: 'soldiers', x: from.x, y: from.y });
}
