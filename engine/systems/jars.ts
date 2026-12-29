import type { SimEvent } from '../events';
import { dist2, toFp } from '../math/fixed';
import { CLEAR, dryAt, type Jar } from '../obstacles';
import type { SimState } from '../state';
import { yardHalf } from '../yard';
import { MOB_GEM } from './combat';
import { curseHeal } from './curses';
import { dropGem } from './drops';
import { gemShare } from './waves';

// The breakable things of a stage's yard (docs/yard-design.md "Obstacles"): jars that stop nobody. A hero
// who stands at one a moment or a kicked body that flies into it breaks it, and it spills gems or a heal.

export const JARS = {
  /** How many of the places hold one, in percents of the yard's half width and half height. */
  count: 4,
  spots: [[-80, -70], [80, -70], [-84, 0], [84, 0], [-70, 74], [70, 74], [0, -84], [0, 30]],
  hp: 6,
  touch: toFp(110),
  /** A kicked body's path breaks it this near. */
  kick: toFp(100),
  /** One in `healIn` heals this percent; the others spill this many of a mob's gems. */
  healIn: 4,
  heal: 12,
  gems: 5,
} as const;

/** Sets the jars of a yard as it opens, clear of its stones and ponds; an open yard has none. */
export function layJars(s: SimState): void {
  const plot = s.yard?.plot;
  if (!plot) return;
  const half = yardHalf(s.config.wide === true);
  const spots = [...JARS.spots];
  for (let i = 0; i < JARS.count; i++) {
    const [[px, py]] = spots.splice(s.ai.int(spots.length), 1);
    const { x, y } = dryAt(s, Math.trunc((half.w * px) / 100), Math.trunc((half.h * py) / 100), CLEAR.gem);
    plot.jars.push({ x, y, hp: JARS.hp });
  }
}

/** A tick of the yard's jars: the heroes' touch wears them down. */
export function jarStep(s: SimState, events: SimEvent[]): void {
  const plot = s.yard?.plot;
  if (!plot || plot.jars.length === 0) return;
  const r2 = JARS.touch * JARS.touch;
  for (const j of plot.jars) {
    if (s.players.some((p) => !p.dead && dist2(p.x - j.x, p.y - j.y) <= r2) && --j.hp === 0) spill(s, events, j);
  }
  if (plot.jars.some((j) => j.hp <= 0)) plot.jars = plot.jars.filter((j) => j.hp > 0);
}

/** A kicked body at (x, y) breaks the jars it touches. */
export function kickJars(s: SimState, events: SimEvent[], x: number, y: number): void {
  for (const j of s.yard?.plot?.jars ?? []) {
    if (j.hp <= 0 || dist2(x - j.x, y - j.y) > JARS.kick * JARS.kick) continue;
    j.hp = 0;
    spill(s, events, j);
  }
}

function spill(s: SimState, events: SimEvent[], j: Jar): void {
  const heals = s.drop.int(JARS.healIn) === 0;
  events.push({ type: 'jarBreak', x: j.x, y: j.y, heals });
  if (heals) {
    for (const p of s.players) if (!p.dead) p.hp = Math.min(p.maxHp, p.hp + curseHeal(s, Math.trunc((p.maxHp * JARS.heal) / 100)));
  } else dropGem(s, j.x, j.y, Math.max(1, Math.trunc((MOB_GEM * JARS.gems * gemShare(s.config, s.wave)) / 100)));
}
