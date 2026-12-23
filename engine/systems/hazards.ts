import { walledRun } from '../walls';
import { LATE, MAP_RULES, type RunConfig } from '../config';
import type { HurtSource, SimEvent } from '../events';
import { inHazard, type Hazard, type HazardKind, type Prop } from '../hazard';
import { TRIG_ONE } from '../math/trig';
import { underground, type Player, type SimState } from '../state';
import { booked, credit, SRC_MAP } from '../tally';
import { clamShut } from './bog';
import { downMob } from './combat';
import { frozen } from './frost';
import { hurtPlayer, mobHurt } from './players';
import { mobHp } from './waves';

// Danger on the ground (hazard.ts; tuning in maps.ts; the heroes' running in running.ts). A hazard warns,
// then strikes on its beat: heroes inside are hurt like by any blow (scaled by the chapter, once
// a hurt cooldown), the horde inside loses health booked to the map's own damage source (never
// an elite or a boss), and the first strike breaks the props it covers. Runs from act 2 only
// (SimState.ground), so earlier chapters keep their replays.

/** Whether a run of `c` has the late ground: from act 2, a chapter (not the sandbox), not the arena. */
export function groundOn(c: RunConfig): boolean {
  return c.waves > 0 && !walledRun(c) && c.chapter >= MAP_RULES.from;
}

/** How a hazard kind hurts a hero, for the death screen and the kill cam. */
function srcOf(kind: HazardKind): HurtSource {
  return kind === 'mask' ? 'mask' : kind === 'trail' ? 'serpent' : kind === 'fuse' ? 'fuse' : 'map';
}

/** A hero's hurt `pct` percent of a mob's blow this wave. */
export function blowPct(s: SimState, pct: number): number {
  return Math.max(1, Math.trunc((mobHurt(s) * pct) / 100));
}

/** `pct` percent of a mob's health this wave. */
export function hpPct(s: SimState, pct: number): number {
  return Math.max(1, Math.trunc((mobHp(s.wave, 'chaser', s.config.chapter, s.config.hard) * pct) / 100));
}

/** The hero the map's mechanics follow and book to: the first one standing, the first one when all are down. */
export function leadHero(s: SimState): Player {
  return s.players.find((p) => !p.dead) ?? s.players[0];
}

/** Map damage to horde mob `i`: no crit, no knock-back, booked to the map for the lead hero. */
export function mapHit(s: SimState, events: SimEvent[], i: number, value: number): void {
  const m = s.mobs[i];
  const by = leadHero(s);
  booked(s, by, Math.min(value, m.hp));
  events.push({ type: 'hit', kind: 'mob', index: i, x: m.x, y: m.y, value, crit: false, ball: false, bx: 0, by: 0 });
  m.hp -= value;
  if (m.hp <= 0) downMob(s, events, i, by, true);
}

/** Whether horde mob `i` can take map damage now. */
function open(s: SimState, i: number): boolean {
  const m = s.mobs[i];
  return m.hp > 0 && !underground(m) && !frozen(m) && !clamShut(m);
}

/** The hazards' tick: strike on their beat, move bands, age, drop the spent. Breaks props through `breakProp`. */
export function hazardSystem(s: SimState, events: SimEvent[], breakProp: (p: Prop) => void): void {
  const list = s.ground!.hazards;
  for (const h of list) {
    if (h.age >= h.warn && h.speed > 0) {
      h.x += Math.trunc((h.dx * h.speed) / TRIG_ONE);
      h.y += Math.trunc((h.dy * h.speed) / TRIG_ONE);
    }
    if (h.age >= h.warn && (h.age - h.warn) % h.every === 0) strike(s, events, h, breakProp);
    h.age++;
  }
  // drop the spent in place, in order: no new array every tick
  let n = 0;
  for (const h of list) if (h.age < h.life) list[n++] = h;
  list.length = n;
}

function strike(s: SimState, events: SimEvent[], h: Hazard, breakProp: (p: Prop) => void): void {
  const g = s.ground!;
  // a one-off going off (a mask's strike, a blast, gas, an eruption) shows as a burst; trails and the march just are
  if (h.age === h.warn && h.kind !== 'trail' && h.kind !== 'soldiers')
    events.push({ type: 'burst', kind: h.kind, x: h.x, y: h.y, radius: h.radius });
  for (const p of s.players) {
    if (p.dead || !inHazard(h, p.x, p.y, MAP_RULES.body)) continue;
    const was = p.hp;
    if (h.hurt > 0) hurtPlayer(s, events, p.owner, h.hurt, srcOf(h.kind), h.x, h.y);
    if (h.kind === 'mask' && p.hp < was) g.runs[p.owner].slow = LATE.mask.slow;
  }
  // every hazard's first strike breaks the props it covers, the late mobs' too (they spare the horde)
  if (h.age === h.warn) { for (const p of g.props) if (p.kind !== 'vent' && p.hp > 0 && inHazard(h, p.x, p.y, p.radius)) breakProp(p); }
  if (h.mobHurt <= 0) return;
  credit(s, SRC_MAP);
  for (let i = 0; i < s.mobs.length; i++) {
    if (open(s, i) && inHazard(h, s.mobs[i].x, s.mobs[i].y)) mapHit(s, events, i, h.mobHurt);
  }
}
