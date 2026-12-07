import type { HurtFn, SimEvent } from '../events';
import { dist, dist2 } from '../math/fixed';
import { BRAD_FULL, cosB, sinB, TRIG_ONE } from '../math/trig';
import { inGale, inLee, NIGHT_HURT, OGRE } from '../night';
import type { Prop } from '../hazard';
import type { Boss, Player, SimState } from '../state';
import { approach, recover, resting, strikeMobs, unit, windUp } from './nightBoss';
import { pushOut } from './running';
import { mobStill } from './still';

// The Snow Ogre (night.ts OGRE): keeps its distance and, in turn, raises ice pillars around the
// hero (marked first, then solid; one coming up under a hero hurts) or blows a gale down a band
// toward the hero that only the lee of a pillar (its own or the map's) is safe from; then it
// stands winded, open to blows. Its pillars are its own (Night.pillars), not the map's props.

export function stepOgre(s: SimState, b: Boss, target: Player, events: SimEvent[], hurt: HurtFn): void {
  pillars(s, b, hurt);
  if (resting(b, OGRE.recover)) return;
  const n = b.night!;
  if (b.phase === 'walk') {
    b.cooldown--;
    approach(b, target.x, target.y, OGRE.speed, OGRE.stopDist);
    if (b.cooldown > 0 || dist(target.x - b.x, target.y - b.y) > OGRE.range) return;
    const gale = b.shots++ % 2 === 1;
    windUp(b, gale ? 'gale' : 'ice', events);
    if (gale) {
      const u = unit(b.x, b.y, target.x, target.y);
      n.dx = u.dx;
      n.dy = u.dy;
      b.zoneX = b.x + Math.trunc((u.dx * OGRE.length) / TRIG_ONE);
      b.zoneY = b.y + Math.trunc((u.dy * OGRE.length) / TRIG_ONE);
    }
    return;
  }
  if (n.move === 'ice') {
    if (b.t < OGRE.iceWindup) return;
    raise(s, b, target);
    events.push({ type: 'night', move: 'ice', x: target.x, y: target.y });
    recover(b, 0);
    return;
  }
  if (b.t < OGRE.gale) return;
  for (const p of s.players) {
    if (inGale(b.x, b.y, n.dx, n.dy, p.x, p.y) && !sheltered(s, b, p.x, p.y)) hurt(p.owner, NIGHT_HURT.gale, 'gale', b.x, b.y);
  }
  strikeMobs(
    s,
    events,
    OGRE.mobPercent,
    (m) => inGale(b.x, b.y, n.dx, n.dy, m.x, m.y),
    (m) => {
      if (mobStill(m)) return;
      m.x += Math.trunc((n.dx * OGRE.push) / TRIG_ONE);
      m.y += Math.trunc((n.dy * OGRE.push) / TRIG_ONE);
    },
  );
  events.push({ type: 'night', move: 'gale', x: b.x, y: b.y });
  recover(b, OGRE.winded);
}

/** OGRE.pillars new pillars, spread around the hero; the oldest break past OGRE.maxPillars. */
function raise(s: SimState, b: Boss, target: Player): void {
  const list = b.night!.pillars;
  const base = s.ai.int(BRAD_FULL);
  for (let k = 0; k < OGRE.pillars; k++) {
    const a = base + Math.trunc((k * BRAD_FULL) / OGRE.pillars);
    const r = s.ai.range(OGRE.near, OGRE.far);
    const x = target.x + Math.trunc((cosB(a) * r) / TRIG_ONE);
    const y = target.y + Math.trunc((sinB(a) * r) / TRIG_ONE);
    list.push({ kind: 'pillar', x, y, radius: OGRE.radius, hp: 1, solid: false, t: 0 });
  }
  while (list.length > OGRE.maxPillars) list.shift();
}

/** Ages the ogre's pillars: one rising hurts a hero under it, solid ones keep heroes out, old ones break. */
function pillars(s: SimState, b: Boss, hurt: HurtFn): void {
  const list = b.night!.pillars;
  if (list.length === 0) return;
  const r2 = OGRE.radius * OGRE.radius;
  for (const q of list) {
    q.t++;
    if (q.t !== OGRE.warn) continue;
    q.solid = true;
    for (const p of s.players) if (dist2(p.x - q.x, p.y - q.y) <= r2) hurt(p.owner, NIGHT_HURT.ice, 'zone', q.x, q.y);
  }
  b.night!.pillars = list.filter((q) => q.t < OGRE.warn + OGRE.life);
  for (const p of s.players) pushOut(b.night!.pillars, p);
}

/** Whether (x, y) is in the lee of a standing pillar, the ogre's own or the map's, from its gale. */
export function sheltered(s: SimState, b: Boss, x: number, y: number): boolean {
  const n = b.night!;
  const lee = (q: Prop) => q.kind === 'pillar' && q.solid && q.hp > 0 && inLee(q.x, q.y, q.radius, n.dx, n.dy, x, y);
  return n.pillars.some(lee) || (s.ground?.props.some(lee) ?? false);
}
