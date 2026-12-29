// Run variety (engine 67, docs/run-variety.md): wayside sites, curse steles and the elites' affix
// chances of a chapter run past the first (RunConfig.variety). The rules live in systems/variety.ts.
import type { RunConfig } from './config';
import { ticks, toFp } from './math/fixed';

/** The wayside sites, and the curse stele that rises like one. */
export type SiteKind = 'merchant' | 'blood' | 'bell' | 'stele';
/** The kinds a site wave draws from, a bag of them so a run sees each before one repeats. */
export const SITE_KINDS: readonly SiteKind[] = ['merchant', 'blood', 'bell'];

/** The merchant's wares: tea (health), kick wine (a full charge), a spare reroll. None is a free pick (docs/run-variety.md). */
export type WareId = 'tea' | 'wine' | 'reroll';
export const WARE_IDS: readonly WareId[] = ['tea', 'wine', 'reroll'];

/** The curses a stele offers (VARIETY.curse has their rules). */
export type CurseId = 'iron' | 'fangs' | 'swarm' | 'restless' | 'wither' | 'marked';
export const CURSE_IDS: readonly CurseId[] = ['iron', 'fangs', 'swarm', 'restless', 'wither', 'marked'];

/** The trials a bell sets: fell `kills` foes in time, or take no blow until the time is up. */
export type TrialKind = 'fell' | 'unhit';

/** A site on the field: standing in its ring for VARIETY.site.need opens it; it goes after `life`. */
export interface Site {
  kind: SiteKind;
  x: number;
  y: number;
  /** Ticks stood in its ring. */
  t: number;
  /** Ticks left. */
  life: number;
  /** The wares it sells (a merchant) or the curses it offers (a stele), as indexes into WARE_IDS or CURSE_IDS. */
  goods: number[];
}

/** A running trial: ticks left, foes felled, and the heroes' health last tick (an 'unhit' trial). */
export interface Trial {
  kind: TrialKind;
  left: number;
  felled: number;
  hp: number;
}

/** A curse held: which, and the wave it was taken on. */
export interface CurseHeld {
  id: CurseId;
  wave: number;
}

/**
 * A variety run's own state (SimState.variety, only with RunConfig.variety): the site standing,
 * the kinds drawn from the bag so far (a bit mask of SITE_KINDS), the curses held, the running
 * trial, waves of copper won or spent at sites (the results pay them), and for the results'
 * analytics the sites met and opened and the affixes met (a mask in AFFIXES order).
 */
export interface Variety {
  wave: number;
  site: Site | null;
  bag: number;
  curses: CurseHeld[];
  trial: Trial | null;
  copper: number;
  met: number;
  opened: number;
  affixes: number;
}

export const VARIETY = {
  /**
   * The waves a wayside site appears on, and the stele's (from chapter `steleFrom`); a wave past the run's last is skipped.
   * Two sites, so a run meets two of the three kinds: three lifted the bot's wins 3.3 % over engine 66 (docs/run-variety.md).
   */
  siteWaves: [23, 38] as readonly number[],
  steleWaves: [12, 32] as readonly number[],
  steleFrom: 2,
  site: {
    /** Where it appears from the hero, the ring a hero opens it from, stand time, and how long it waits. */
    near: toFp(650),
    radius: toFp(170),
    need: ticks(0.8),
    life: ticks(35),
    /** Left this far behind it comes back ahead, `near` from the hero. */
    far: toFp(1600),
  },
  merchant: {
    /** Wares on offer, health the tea gives (percent of max), and each ware's price in waves of copper. */
    wares: 2,
    teaPercent: 50,
    price: { tea: 2, wine: 3, reroll: 3 } as Readonly<Record<WareId, number>>,
  },
  /** The blood altar takes this percent of the current health, never below 1. */
  bloodPercent: 50,
  trial: {
    kills: 40,
    fellTicks: ticks(20),
    unhitTicks: ticks(15),
    /** Waves of copper a won trial pays (only copper: a pick on top lifted the bot's wins). */
    prize: 3,
  },
  curse: {
    /** Curses a stele offers. */
    offer: 2,
    ironPercent: 130,
    fangsPercent: 125,
    swarmPercent: 125,
    restlessPercent: 115,
    witherPercent: 50,
  },
  /**
   * Elite affix chances by chapter: none before `from`, `early` percent of one up to act 2, `act2`
   * percent in act 2; from act 3 the act's own one of the old four as without variety, and `second`
   * percent of one more of all seven (systems/affixes.ts).
   */
  affix: { from: 3, early: 60, act2: 100, second: 50 },
};

/** Whether a run of this config plays the variety: never a first run, the arena, a yard or the sandbox, whatever the flag says. */
export function varietyOn(c: RunConfig): boolean {
  return !!c.variety && !c.firstRun && !c.arena && !c.yard && c.waves > 0;
}

export function newVariety(): Variety {
  return { wave: 0, site: null, bag: 0, curses: [], trial: null, copper: 0, met: 0, opened: 0, affixes: 0 };
}
