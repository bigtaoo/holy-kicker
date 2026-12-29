import { perTick, ticks, toFp } from './math/fixed';

// The late game's tuning (docs/enemies.md "Late mobs", "Map mechanics"; docs/design.md "Running
// is not a plan"): the three mobs that come for a hero who keeps running, and each map's own
// mechanic from act 2. Re-exported by config.ts.

/**
 * A hero runs (Player.runT counts up) while the average of his own steps (Player.runX, runY: each
 * tick's move, eased by 1/32) keeps at least `runPercent` of his top speed. Counts the
 * normal play of a balance bot about 4% of the time past 2 s, a kiting one 97%.
 */
export const RUN = { runPercent: 60, ease: 5 };

/**
 * The late mobs (from chapter `from` of each, not in the arena; checked every `joinEvery` ticks,
 * one joining on the ring while fewer than `cap` stand; each `chaseEvery` ticks a hero has kept
 * running raises every cap by one, up to `chaseMax` more, and their blows on him `chaseHurt`
 * percent, without end). A mask dancer (`cap2` from chapter `cap2From`) seeing a hero run for
 * `run` ticks within `range` marks where he will be in `lead` ticks (a ring of `radius`) and strikes there
 * after `warn`: `hurtPercent` of a mob's blow and a
 * slow of `slowPercent` for `slow` ticks; it rests `cooldown`. A trail serpent, with a hero running
 * `run` ticks, comes up `ahead` of him and `side` off his line and
 * crosses it at `speed` for `cross` ticks, a trail circle every `drop` ticks behind it (`radius`,
 * `warn`, `life`, striking every `every` for `hurtPercent`); it rests `cooldown`. A fuse ghost
 * `behind` a hero running `run` ticks lights (`warn` ticks), then dashes at `speedPercent` of the
 * hero's speed along the line to where he will be in `lead` ticks, for up to `dash` ticks, and
 * blows up on him (within `hit`) or at the end: `radius`, `hurtPercent` of a mob's blow, and the
 * mobs around lose `mobPercent` of a mob's health; with a hero standing within `near` it marks
 * him `mark` ticks and blows up where it stands for `nearPercent` of that.
 */
export const LATE = {
  joinEvery: ticks(1),
  chaseEvery: ticks(20),
  chaseMax: 3,
  chaseHurt: 25,
  mask: { from: 11, cap: 1, cap2From: 14, cap2: 2, run: ticks(2), range: toFp(1200), lead: 24, radius: toFp(140), warn: 24,
    hurtPercent: 150, slow: ticks(0.3), slowPercent: 40, cooldown: ticks(4) },
  serpent: {
    from: 13,
    cap: 2,
    run: ticks(2),
    ahead: toFp(700),
    side: toFp(400),
    speed: perTick(600),
    cross: 40,
    drop: 2,
    radius: toFp(60),
    warn: 8,
    life: ticks(3),
    every: 10,
    hurtPercent: 100,
    cooldown: ticks(6),
  },
  fuse: {
    from: 16,
    cap: 3,
    run: ticks(3),
    behind: toFp(400),
    warn: 30,
    speedPercent: 250,
    lead: 8,
    dash: 45,
    hit: toFp(90),
    radius: toFp(200),
    hurtPercent: 250,
    mobPercent: 60,
    near: toFp(260),
    mark: ticks(1.2),
    nearPercent: 50,
  },
};

/**
 * Each map's mechanic, from chapter `from` (act 2) and never in the arena. Props stand `ringMin`
 * to `ringMax` from the hero and come back there once `far` behind; a hero within `touch` of one
 * for `kick` ticks breaks it. Map 1, the incense altar: on wave `from` and every `every` after, `at`
 * ticks in, it stands `near` from the hero, a ring of `radius`; standing in it `need` ticks (it
 * burns down again outside) before `life` runs out pays copper (balance.json altarWaves). Map 2,
 * marsh gas: a bubble every `every` while fewer than `max`; broken, gas of `gas` round for `life`
 * ticks after `warn`, every `pulse` ticks `hurtPercent` of a mob's blow, `mobPercent` of a mob's
 * health. Map 3, ice pillars: `count` solid pillars (one more every `every`); broken, every mob
 * within `nova` freezes `stun` ticks. Map 4, the ghost soldiers: on wave `from` and every `every`
 * after, `at` ticks in, a column `width` either side of its lane through the hero and `len` each way
 * along it, its head `back` behind him, warns `warn`, then marches `march` ticks at `speed`, every `pulse` ticks hurting a hero
 * `hurtPercent` of a blow and mobs `mobPercent` of their health. Map 5, vents: `count` vents
 * erupting every `beat` ticks (staggered), each a circle of `radius` after `warn`.
 */
export const MAP_RULES = {
  from: 6,
  ringMin: toFp(450),
  ringMax: toFp(1000),
  far: toFp(1600),
  touch: toFp(70),
  kick: 6,
  /** How near a solid prop lets a hero or a mob come, beyond its radius. */
  body: toFp(45),
  altar: { from: 3, every: 5, at: ticks(1), near: toFp(500), radius: toFp(260), need: ticks(8), life: ticks(30) },
  bubble: { every: ticks(6), max: 4, radius: toFp(50), gas: toFp(220), warn: 15, life: ticks(3), pulse: 10, hurtPercent: 30,
    mobPercent: 15 },
  pillar: { count: 5, every: ticks(6), radius: toFp(60), nova: toFp(250), stun: ticks(2) },
  soldiers: {
    from: 2,
    every: 5,
    at: ticks(3),
    width: toFp(120),
    len: toFp(1300),
    back: toFp(1100),
    warn: ticks(1.5),
    march: 132,
    speed: perTick(500),
    pulse: 5,
    hurtPercent: 200,
    mobPercent: 1000,
  },
  vent: { count: 5, beat: ticks(4), radius: toFp(150), warn: ticks(1), hurtPercent: 150, mobPercent: 50, size: toFp(60) },
};

/**
 * The same mechanics in the yard behind a door with the map's mark (docs/yard-design.md "Yard kinds";
 * systems/yardMark.ts): where they stand and when they come, in place of MAP_RULES' rings round the hero.
 * Places are percents of the yard's half width and half height; those of a stone or a pond move beside it.
 */
export const MARK = {
  /** Each wave's altar burns in one of the corners; filled, it pays this percent of a yard's copper. */
  altar: { at: ticks(1), life: ticks(16), copper: 50, corners: [[-60, -60], [60, -60], [-60, 60], [60, 60]] },
  /** The bubbles come in by the gates and drift inward at `drift` a tick, no nearer the middle than `stop`. */
  bubble: { every: ticks(3), max: 5, drift: perTick(60), stop: toFp(260) },
  pillar: { every: ticks(6), spots: [[-55, -30], [55, -30], [0, 5], [-55, 45], [55, 45]] },
  soldiers: { at: ticks(3), len: toFp(800) },
  vent: { spots: [[-50, -45], [50, -45], [0, 0], [-50, 45], [50, 45]] },
  /** A pillar never stands up again this near a hero. */
  clear: toFp(200),
} as const;
