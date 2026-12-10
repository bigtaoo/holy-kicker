import { perTick, ticks, toFp } from './math/fixed';
import { degToBrad } from './math/trig';

// The horde's mobs (docs/enemies.md "Enemies"): how they walk, their kinds and who joins on
// each map, the packs, and the tuning of chapter 1's temple mobs. Split out of config.ts,
// which re-exports all of it.

export const HORDE = {
  speed: perTick(125),
  stopDist: toFp(70),
  respawnDist: toFp(2200),
  ringMin: toFp(900),
  ringMax: toFp(1400),
  /** While the hero runs, mobs come back on the ring within this angle either side of his heading (systems/horde.ts respawnPoint). */
  aheadArc: degToBrad(75),
  /**
   * Mob health on wave w: hp + (hpStep * n + hpSquare * n^2) / 1000 with n = w - 1, steeper
   * late so a finished build still meets a threat (the sandbox horde dies in one hit).
   */
  hp: 10,
  hpStep: 300,
  hpSquare: 85,
};

export type MobKind = 'chaser' | 'runner' | 'swarm' | 'emerger' | 'shooter' | 'wolf' | 'caster' | 'skeleton' | 'shard' | 'effigy' |
  'scrap' | 'monk' | 'jar' | 'rat' | 'hungry' | 'crow' | 'beast' | 'clam' | 'leech' | 'mosquito' | 'snowball' | 'frostchild' | 'icetomb'
  | 'wuchang' | 'umbrella' | 'peddler' | 'drum' | 'eyepillar' | 'hook' | 'mask' | 'serpent' | 'fuse' | 'puppet';

/**
 * Kinds of horde mob (docs/enemies.md "Enemies"): how fast each walks and its share of the
 * wave's mob health. A swarm mob falls to any hit whatever the wave.
 */
export const MOB_KINDS: Record<MobKind, { speed: number; hpPercent: number }> = {
  chaser: { speed: HORDE.speed, hpPercent: 100 },
  runner: { speed: perTick(185), hpPercent: 60 },
  swarm: { speed: perTick(150), hpPercent: 0 },
  emerger: { speed: HORDE.speed, hpPercent: 100 },
  shooter: { speed: perTick(95), hpPercent: 80 },
  wolf: { speed: perTick(215), hpPercent: 70 },
  caster: { speed: perTick(90), hpPercent: 90 },
  skeleton: { speed: perTick(120), hpPercent: 100 },
  shard: { speed: perTick(160), hpPercent: 35 },
  effigy: { speed: perTick(115), hpPercent: 90 },
  scrap: { speed: perTick(170), hpPercent: 30 },
  monk: { speed: perTick(100), hpPercent: 120 },
  jar: { speed: perTick(115), hpPercent: 90 },
  rat: { speed: perTick(330), hpPercent: 0 },
  hungry: { speed: perTick(105), hpPercent: 110 },
  crow: { speed: perTick(170), hpPercent: 50 },
  beast: { speed: perTick(80), hpPercent: 300 },
  clam: { speed: perTick(95), hpPercent: 110 },
  leech: { speed: perTick(150), hpPercent: 70 },
  mosquito: { speed: perTick(270), hpPercent: 0 },
  snowball: { speed: perTick(110), hpPercent: 110 },
  frostchild: { speed: perTick(105), hpPercent: 90 },
  icetomb: { speed: perTick(130), hpPercent: 160 },
  wuchang: { speed: perTick(115), hpPercent: 250 },
  umbrella: { speed: perTick(240), hpPercent: 60 },
  peddler: { speed: perTick(260), hpPercent: 150 },
  drum: { speed: perTick(90), hpPercent: 140 },
  eyepillar: { speed: perTick(125), hpPercent: 400 },
  hook: { speed: perTick(100), hpPercent: 90 },
  mask: { speed: HORDE.speed, hpPercent: 150 },
  serpent: { speed: perTick(230), hpPercent: 50 },
  fuse: { speed: perTick(150), hpPercent: 80 },
  /** The Shadow Puppeteer's decoys (systems/puppeteer.ts): he moves them, a hit or two tears them. */
  puppet: { speed: perTick(170), hpPercent: 40 },
};

/**
 * Mobs that come and go outside the horde's count: swarm and wolf packs (they still come back
 * on the ring when they fall), and the Bone Witch's skeletons and their shards and the paper
 * effigies' scraps, which do not: fallen, they lie under the ground (health 0) until called
 * up again, like rats, mosquitoes, the Wuchang pairs, the ghost peddler, the late mobs (systems/late.ts)
 * and the puppeteer's puppets.
 */
export function extraKind(kind: MobKind): boolean {
  return kind === 'swarm' || kind === 'wolf' || tempKind(kind);
}

/** Mobs that fall for good (lying under the ground until called up again), see extraKind. */
export function tempKind(kind: MobKind): boolean {
  return kind === 'skeleton' || kind === 'shard' || kind === 'scrap' || kind === 'rat' || kind === 'mosquito' || kind === 'wuchang' ||
    kind === 'peddler' || kind === 'puppet' || lateKind(kind);
}

/** The late mobs that come for a hero who keeps running (LATE, systems/late.ts). */
export function lateKind(kind: MobKind): boolean {
  return kind === 'mask' || kind === 'serpent' || kind === 'fuse';
}

/**
 * Who joins the horde on each map (docs/content.md "Maps"; chapter c plays map mapOf(c)): from wave `from`, newcomer n
 * with n % every === every - 1 is of `kind` (the first rule that matches wins), the rest are
 * chasers. Chapter 1 has fox runners, then ghost jars, hungry ghosts, night crows and tomb beasts
 * (TEMPLE, with its rat tides); chapter 2 water ghosts that rise next to the hero and
 * toads that shoot, then leeches, clams (and mosquito rings, MARSH); chapter 3 ice wraiths that
 * mark frost circles (its wolves come in packs, CHAPTER_PACKS), then frost children, snowballs
 * and ice tombs (FROST); chapter 4 lantern ghosts that shoot, long-tongue ghosts that rise next to the
 * hero and paper effigies that tear into scraps, then paper umbrellas (and Wuchang pairs and the ghost
 * peddler, MARKET); chapter 5 fallen monks behind their gongs (shielders) and shadows (runners) among
 * every earlier kind, then drum demons, soul hooks and eye pillars (PEAK). Chapters 6–20 play these
 * again (CHAPTERS).
 */
export const CHAPTER_MOBS: readonly (readonly { kind: MobKind; from: number; every: number }[])[] = [
  [
    { kind: 'hungry', from: 9, every: 45 },
    { kind: 'beast', from: 13, every: 24 },
    { kind: 'crow', from: 11, every: 11 },
    { kind: 'jar', from: 7, every: 7 },
    { kind: 'runner', from: 3, every: 4 },
  ],
  [
    { kind: 'clam', from: 9, every: 13 },
    { kind: 'leech', from: 5, every: 8 },
    { kind: 'shooter', from: 3, every: 10 },
    { kind: 'emerger', from: 2, every: 5 },
  ],
  [
    { kind: 'icetomb', from: 12, every: 14 },
    { kind: 'snowball', from: 8, every: 9 },
    { kind: 'frostchild', from: 5, every: 7 },
    { kind: 'caster', from: 3, every: 6 },
  ],
  [
    { kind: 'umbrella', from: 7, every: 8 },
    { kind: 'shooter', from: 3, every: 9 },
    { kind: 'emerger', from: 2, every: 6 },
    { kind: 'effigy', from: 2, every: 3 },
  ],
  [
    { kind: 'eyepillar', from: 12, every: 41 },
    { kind: 'hook', from: 9, every: 13 },
    { kind: 'drum', from: 6, every: 10 },
    { kind: 'monk', from: 2, every: 5 },
    { kind: 'runner', from: 2, every: 4 },
    { kind: 'shooter', from: 4, every: 11 },
    { kind: 'caster', from: 5, every: 9 },
    { kind: 'effigy', from: 3, every: 7 },
    { kind: 'emerger', from: 2, every: 6 },
  ],
];

/**
 * Pack waves (from, then every `every`) bring a bunched pack of `size` mobs of `kind` on top of
 * the horde, up to `max` of that kind in all: ghost wisps in chapters 1, 2 and 4, snow wolves in 3 and 5.
 */
export interface Pack {
  kind: MobKind;
  from: number;
  every: number;
  size: number;
  max: number;
  spread: number;
}

const WISPS: Pack = { kind: 'swarm', from: 6, every: 4, size: 10, max: 40, spread: toFp(110) };

/** Each map's packs. */
export const CHAPTER_PACKS: readonly Pack[] = [
  WISPS,
  WISPS,
  { kind: 'wolf', from: 3, every: 3, size: 6, max: 36, spread: toFp(160) },
  WISPS,
  { kind: 'wolf', from: 4, every: 3, size: 6, max: 30, spread: toFp(160) },
];

export const MIX = {
  /** Share of fallen swarm mobs, shards and scraps that leave a gem, so they do not flood the run with levels. */
  swarmGemPercent: 25,
};

/**
 * Chapter 1's temple mobs (docs/enemies.md "Enemies"; systems/temple.ts). A ghost jar breaks
 * into `wisps` wisps (swarm mobs) as it falls, while fewer than `maxWisps` stand. A rat tide
 * (from wave `from`, then every `every` waves but the boss waves) runs `count` rats in a line
 * across the screen, `gap` apart, at `speed`; they fall to any hit and go when they are past.
 * A hungry ghost walks to the nearest gem within `sight` and eats it within `reach`; it drops
 * what it ate, `bonusPercent` more, when it falls. A night crow hovers `stopDist` from the hero,
 * and every `cooldown` (+ up to `spread`) ticks with him in range stares `warn` ticks along its
 * line, then dives along it at `diveSpeed` for `diveTicks`. A tomb beast shoves through the
 * crowd, hits `hurtPercent` of a mob's blow and drops `gems` gems.
 */
export const TEMPLE = {
  jar: { wisps: 3, spread: toFp(50), maxWisps: 40 },
  rats: { from: 4, every: 3, count: 10, gap: toFp(60), speed: perTick(330), margin: toFp(80), lane: toFp(220), jitter: toFp(24) },
  hungry: { sight: toFp(700), reach: toFp(40), seekSpeed: perTick(140), bonusPercent: 50 },
  crow: {
    stopDist: toFp(420),
    range: toFp(700),
    cooldown: ticks(4),
    spread: ticks(2),
    warn: ticks(0.6),
    diveSpeed: perTick(900),
    diveTicks: ticks(0.75),
  },
  beast: { hurtPercent: 150, gems: 3 },
};

/**
 * Chapter 2's marsh mobs (docs/enemies.md "Enemies"; systems/bog.ts). A clam crawls shut, when
 * every hit glances off it, for `shut` (+ up to `spread`) ticks, then sits open for `open` ticks;
 * it drops a pearl worth `gems` gems. A leech latches on within `reach` of the hero, `hold` from
 * his middle, and rides along until it falls (at most `max` on him; one knocked further than
 * `slip` lets go). A mosquito ring (from wave `from`, then every `every` waves but the boss waves)
 * puts `count` mosquitoes around the hero at `radius`, hovering `hover` ticks before they close in,
 * while fewer than `maxStanding` fly.
 */
export const MARSH = {
  clam: { shut: ticks(1.6), spread: ticks(0.8), open: ticks(2.2), gems: 3 },
  leech: { reach: toFp(70), hold: toFp(46), max: 2, slip: toFp(200) },
  mosquito: { from: 8, every: 5, count: 10, radius: toFp(520), hover: ticks(1.2), maxStanding: 36 },
};

/**
 * Chapter 3's snow mobs (docs/enemies.md "Enemies"; systems/frost.ts). A snowball rolls faster
 * and bigger for `grow` ticks, up to `topPercent` of its speed, and bursts on the hero for up to
 * `blowPercent` of a mob's blow, rolling in again from the ring. A frost child's breath slows a
 * hero within `radius` by `slowPercent`. An ice tomb stands frozen (it cannot be hit) up to `wait`
 * ticks, bursts out when the hero comes within `wake` and runs fast (the howl's haste) for `burst` ticks.
 */
export const FROST = {
  snowball: { grow: ticks(5), topPercent: 200, blowPercent: 150 },
  frostchild: { radius: toFp(230), slowPercent: 20 },
  icetomb: { wait: ticks(14), wake: toFp(340), burst: ticks(1.5) },
};

/**
 * Chapter 4's ghost-market mobs (docs/enemies.md "Enemies"; systems/market.ts). A Wuchang pair
 * (from wave `from`, then every `every` waves but the boss waves, while fewer than `maxStanding`
 * stand) comes in `gap` apart, chained: the chain hurts a hero within `width` of it, and stretched
 * past `reach` it pulls the two together (at most `tug` a tick); one felled, the other rages (the
 * howl's haste) until it falls. A paper umbrella flies straight on, turning back at the edge of the
 * hero's screen, and drifts within `jitter` of the way to him when it starts. The ghost peddler
 * (its own waves) turns up `near` the hero and flees him; felled within `escape` ticks it spills
 * `gems` gems `spill` around, else it is gone.
 */
export const MARKET = {
  pair: { from: 6, every: 4, maxStanding: 4, gap: toFp(360), reach: toFp(480), tug: perTick(200), width: toFp(34) },
  umbrella: { jitter: degToBrad(30) },
  peddler: { from: 5, every: 6, near: toFp(380), escape: ticks(10), gems: 8, value: 2, spill: toFp(130) },
};

/**
 * Chapter 5's Demon Peak mobs (docs/enemies.md "Enemies"; systems/peak.ts). A drum demon beats
 * every `beat` (+ up to `spread`) ticks with a hero within `range`: the mobs within `radius` run
 * fast (the howl's haste) for `haste` ticks. An eye pillar walks in until a hero is within `plant`,
 * then stands for good, sweeping a beam `length` long and `width` wide one turn every `turn`
 * ticks; the beam hurts for `hurtPercent` of a mob's blow. A soul hook stops at `stopDist`; every
 * `cooldown` (+ up to `spread`) ticks with a hero within `range` it fixes its line on him for
 * `warn` ticks, then throws: a hero within `width` of the line (and open to a blow) is hurt and
 * pulled `pull` a tick for `pullTicks` ticks toward it, never nearer than `near`. One hook pulls at a time.
 */
export const PEAK = {
  drum: { beat: ticks(4), spread: ticks(1.5), range: toFp(700), radius: toFp(320), haste: ticks(1.5) },
  eyepillar: { plant: toFp(480), length: toFp(600), width: toFp(40), turn: ticks(10), hurtPercent: 150 },
  hook: {
    stopDist: toFp(360),
    range: toFp(560),
    cooldown: ticks(5),
    spread: ticks(2),
    warn: ticks(0.8),
    width: toFp(55),
    pull: perTick(780),
    pullTicks: ticks(0.33),
    near: toFp(110),
  },
};
