import type { SimState } from '@hk/engine';
import { FP } from '@hk/engine/math/fixed';
import { litTags } from '@hk/engine/synergy';
import { SOURCES } from '@hk/engine/tally';
import type { PropValue } from '@hk/protocol';
import type { Attention } from '../platform/types';
import type { TutorialStep } from '../ui/hud/tutorial';
import { stageProps } from './stageProps';

// What a `leave` in a run carries beyond the place (server/src/eventWire.ts): how far into the
// run the player got, so a quit in the first minute says whether it came after a few card
// choices, on one left open, or before the player ever moved; on the first run in a browser also
// whether the game ever had the keys and saw any key or click, which tells a player who could not
// steer (a portal's iframe keeps the keys until a click) from one who did not want to. Pure: the
// shell passes the state. runBuild is what a `run_end` adds: the final build and how the run was
// moved through (RUN_BUILD in the protocol).

/**
 * The run's part of a `leave`: chapter, wave, (a stage run) the stage, hero level, kills, an open card
 * choice and (first run) the tutorial step and attention.
 */
export function runLeave(s: SimState, chapter: number, kills: number, tutorial: TutorialStep | null,
  seen?: Attention): Record<string, PropValue> {
  const p = s.players[0];
  const run = { chapter, wave: Math.max(1, s.wave), level: p.level, kills, card: p.offer.length > 0, ...stageProps(s) };
  if (!tutorial) return run;
  return seen ? { ...run, tutorial, focus: seen.focus, input: seen.input, hover: seen.hover } : { ...run, tutorial };
}

/**
 * The run's final build and its kiting signal, for `run_end`: spells and passives as RUN_BUILD writes them,
 * the relic's level, moving share and travel per kill.
 */
export function runBuild(s: SimState, kills: number): Record<string, PropValue> {
  const p = s.players[0];
  return {
    spells: p.spells.map((sp) => `${sp.id}${sp.level}${sp.evolved ? '+' : ''}`).join(','),
    passives: p.passives.map((ps) => `${ps.id}${ps.level}`).join(','),
    // the synergy tags lit, `<tag><count>` most first (docs/cards.md)
    tags: litTags(p),
    relicLv: p.relic,
    awakened: p.awakened,
    moving: p.live > 0 ? Math.round((100 * p.moved) / p.live) : 0,
    ...(kills > 0 && { travel: Math.round(p.travel / FP / kills) }),
    // the build tally (docs/content.md "Build tally"): damage share and kills per source, and the card actions used
    dealt: tallyLine(p.dealt, true),
    felled: tallyLine(p.kills, false),
    rerolls: p.rerolls,
    adRerolls: p.adRerolls,
    bans: p.bans,
    skips: p.skips,
    // run variety (engine 67, docs/run-variety.md): sites met and opened, curses taken, affixed elites met
    ...(s.variety && { sites: s.variety.met, opened: s.variety.opened, curses: s.variety.curses.length, affixes: s.variety.affixes }),
  };
}

/**
 * A tally as RUN_BUILD's `dealt` and `felled` write it: the sources with any, most first, each
 * with its share in percent (`share`) or its count, as many as fit the protocol's 64 characters.
 */
export function tallyLine(tally: readonly number[], share: boolean): string {
  const total = tally.reduce((a, b) => a + b, 0);
  const parts = SOURCES.map((src, i) => ({ src, v: tally[i] ?? 0 }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v)
    .map((x) => `${x.src}${share ? Math.round((100 * x.v) / total) : x.v}`);
  let line = '';
  for (const part of parts) {
    const next = line ? `${line},${part}` : part;
    if (next.length > TALLY_MAX) break;
    line = next;
  }
  return line;
}

/** The longest a tally line may be (the protocol's LIMITS.propString). */
const TALLY_MAX = 64;
