import { perTick, ticks, toFp } from './math/fixed';
import type { RelicId, RelicLevel } from './relics';

export * from './relics';

// The in-run build (docs/content.md "Build in a run"): the spells and the
// passives a level-up card can offer and the experience curve (the relics' levels: relics.ts). Table rows are levels
// (index 0 is level 1). Percentages are whole numbers; times are ticks.

export const MAX_LEVEL = 5;
export const MAX_SPELLS = 4;
export const MAX_PASSIVES = 4;
export const OFFER_SIZE = 3;
/**
 * Tickets a level-up's draw gives the passive that would evolve a spell (or the relic) the hero holds,
 * against one for every other card (outside a first run; one card never shows twice in a hand). Engine 65's
 * 25 cards dealt those passives less often than engine 64's 19 and the bot evolved 1.3 times a run, not 1.7
 * (docs/cards.md "As built").
 */
export const PAIR_DEAL = 2;

/**
 * Experience from level L to L + 1: first + step * (L - 1) + square * (L - 1)^2, and from the
 * second on at least `least`. The square keeps pace with the horde, which grows and dies faster as the build
 * grows, for about 30 level-ups in a full chapter. The first comes quick; the floor spaces the
 * next few out, so the first minute is not a card every five seconds.
 */
export const LEVELING = { first: 5, step: 0, square: 1, least: 10 };

export function xpToNext(level: number): number {
  const l = level - 1;
  const xp = LEVELING.first + LEVELING.step * l + LEVELING.square * l * l;
  return l > 0 ? Math.max(LEVELING.least, xp) : xp;
}

export type SpellId =
  | 'palm'
  | 'bolt'
  | 'incense'
  | 'bell'
  | 'cymbal'
  | 'lotus'
  | 'halo'
  | 'roar'
  | 'talisman'
  | 'bomb'
  | 'knives'
  | 'lions'
  | 'wooden'
  | 'lanterns';
export const SPELL_IDS: readonly SpellId[] = ['palm', 'bolt', 'incense', 'bell', 'cymbal', 'lotus', 'halo', 'roar', 'talisman', 'bomb',
  'knives', 'lions', 'wooden', 'lanterns'];
/** The cards engine 65 added (docs/cards.md): a first run never deals them. */
export const NEW_CARDS: readonly string[] = ['lions', 'wooden', 'lanterns', 'oil', 'quell', 'vow', 'inch', 'stomp', 'wind'];

/**
 * One spell level. `count` is palms (palm), jumps (bolt), cymbals (cymbal) or beams (halo); `radius` the
 * blast, jump range, ring, bell blast,
 * cymbal hit radius, lotus bloom, beam length or roar reach; `life` how long the incense ring
 * burns, a cymbal flies or a lotus seed waits, or the halo's time for one turn (0 for the
 * others). The bell's cooldown is its recharge after it breaks; the lotus' is the time
 * between two seeds while walking; the halo has none (it always turns).
 */
export interface SpellLevel {
  cooldown: number;
  count: number;
  radius: number;
  life: number;
  damage: number;
}

function lv(cooldown: number, count: number, radius: number, life: number, damage: number): SpellLevel {
  return { cooldown: ticks(cooldown), count, radius: toFp(radius), life: ticks(life), damage };
}

export const SPELL_LEVELS: Readonly<Record<SpellId, readonly SpellLevel[]>> = {
  // a giant palm slams the densest group in reach (cast shape 'meteor')
  palm: [lv(3, 1, 240, 0, 100), lv(3, 2, 240, 0, 100), lv(2.5, 2, 280, 0, 100), lv(2.5, 3, 280, 0, 100), lv(2, 3, 320, 0, 150)],
  // lightning from the hero through `count` targets (cast shape 'chain')
  bolt: [lv(2.4, 5, 350, 0, 100), lv(2.4, 6, 350, 0, 100), lv(2, 7, 350, 0, 100), lv(2, 8, 350, 0, 130), lv(1.6, 10, 350, 0, 130)],
  // a burning ring left at the hero's feet (cast shape 'field')
  incense: [lv(4, 0, 300, 3, 80), lv(4, 0, 340, 3, 80), lv(3.4, 0, 340, 3.5, 80), lv(3.4, 0, 380, 3.5, 80), lv(2.8, 0, 380, 4, 120)],
  // a golden dome that takes one blow for the hero, then breaks in a blast (cast shape 'nova')
  bell: [lv(8, 0, 300, 0, 150), lv(7, 0, 320, 0, 150), lv(7, 0, 360, 0, 200), lv(6, 0, 360, 0, 200), lv(5, 0, 420, 0, 250)],
  // cymbals thrown one after another at the nearest enemies, piercing, ricocheting off the one aimed at
  cymbal: [lv(2.4, 2, 70, 1.2, 80), lv(2.4, 3, 70, 1.2, 80), lv(2, 3, 85, 1.2, 80), lv(2, 4, 85, 1.2, 100), lv(1.6, 4, 100, 1.2, 100)],
  // walking drops lotus seeds that bloom when an enemy steps on one, or at their time with one near (sutra)
  lotus: [lv(0.6, 0, 180, 2.5, 220), lv(0.5, 0, 180, 2.5, 220), lv(0.5, 0, 210, 2.5, 270), lv(0.4, 0, 210, 3, 270),
    lv(0.35, 0, 240, 3, 330)],
  // a beam turning around the hero, longer while he stands still (sutra)
  halo: [lv(0, 1, 360, 1.6, 200), lv(0, 1, 400, 1.6, 200), lv(0, 1, 400, 1.4, 240), lv(0, 1, 450, 1.4, 240), lv(0, 1, 500, 1.1, 300)],
  // a cone shout at the nearest enemy, pushing the horde back (sutra)
  roar: [lv(2, 0, 380, 0, 150), lv(2, 0, 420, 0, 150), lv(1.8, 0, 420, 0, 200), lv(1.8, 0, 470, 0, 200), lv(1.5, 0, 520, 0, 250)],
  // `count` talismans fan out, then each homes on a different enemy and strikes once (radius: hit, life: flight)
  talisman: [lv(2, 3, 70, 2, 140), lv(2, 4, 70, 2, 140), lv(1.7, 5, 70, 2, 140), lv(1.7, 6, 70, 2, 180), lv(1.4, 8, 70, 2, 180)],
  // a bomb lobbed at the nearest enemy: a blast that pushes the mobs back, then `count` bomblets in a star
  bomb: [lv(1.5, 2, 220, 0, 130), lv(1.5, 3, 220, 0, 130), lv(1.3, 3, 250, 0, 130), lv(1.3, 4, 250, 0, 170), lv(1.1, 5, 280, 0, 170)],
  // a knife joins the circle around the hero every cooldown, up to `count`; the full circle volleys out (radius: hit)
  knives: [lv(0.5, 3, 55, 0, 60), lv(0.45, 4, 55, 0, 60), lv(0.4, 5, 60, 0, 70), lv(0.35, 6, 60, 0, 80), lv(0.3, 8, 65, 0, 90)],
  // `count` stone lions trot at the hero's side and pounce on what comes near; cooldown: between pounces, radius: the pounce's bite
  lions: [lv(1.6, 1, 140, 0, 90), lv(1.4, 1, 150, 0, 100), lv(1.4, 2, 160, 0, 100), lv(1.2, 2, 170, 0, 110), lv(1, 3, 180, 0, 130)],
  // wooden men planted at the crowd, solid, spinning their arms: radius the sweep, life how long they stand
  wooden: [lv(6, 1, 160, 4, 50), lv(6, 1, 170, 4.5, 50), lv(5, 1, 180, 4.5, 60), lv(5, 2, 190, 5, 60), lv(4, 2, 210, 5, 80)],
  // sky lanterns drift to `count` crowds and burn there for `life` (radius: the fire)
  lanterns: [lv(3, 1, 150, 2, 40), lv(3, 2, 150, 2, 40), lv(2.6, 2, 170, 2.5, 50), lv(2.6, 3, 170, 2.5, 50), lv(2.2, 3, 200, 3, 60)],
};

/**
 * A new player's first level-ups show something on screen: the first `deals` offers are only
 * these attack spells (the ones not yet owned), never a stat card.
 */
export const OPENING_DEAL = {
  deals: 2,
  spells: ['cymbal', 'bolt', 'palm', 'incense', 'talisman', 'bomb', 'knives', 'lions', 'lanterns'] as readonly SpellId[],
};

/**
 * A new player's first run (RunConfig.firstRun) steers to the healing incense: its first
 * level-ups each deal the card here first (level-up k the k-th), while it can still be taken.
 * The bomb opens and the knives follow, so a hero who hardly moves yet already throws and
 * circles; the incense comes level by level in between with the rice (its evolution's pair), so
 * the evolved incense, which heals the hero standing in it, is offered around wave 8-10 to a
 * player who follows the suggested cards (ui/shell/run/runWatch.ts). The talismans wait for the first card
 * the player picks by hand (FIRST_RUN_PICK): a new spell that homes in, not a passive's number.
 */
export const FIRST_RUN_DEALS: readonly Card[] = [
  { kind: 'spell', id: 'bomb' },
  { kind: 'spell', id: 'incense' },
  { kind: 'spell', id: 'knives' },
  { kind: 'spell', id: 'incense' },
  { kind: 'passive', id: 'rice' },
  { kind: 'spell', id: 'talisman' },
  { kind: 'spell', id: 'incense' },
  { kind: 'spell', id: 'knives' },
  { kind: 'spell', id: 'incense' },
  { kind: 'spell', id: 'bomb' },
  { kind: 'spell', id: 'incense' },
];

/**
 * A first run's first level-up the player picks by hand (the client picks the ones before it,
 * balance.json firstRun.autoPicks, and a test keeps the two in step): it deals `offer` cards, not
 * OFFER_SIZE, and the pick sets off a blast around the hero of `blastPct` percent of a hit
 * (systems/spells.ts pickBlast), so the first choice lands as the run's first big moment.
 */
export const FIRST_RUN_PICK = { level: 7, offer: 2, blastPct: 1000 };

/**
 * Spells and passives that start out of the level-up pool: each comes with a sutra
 * (docs/design.md "Content line"), granted by an achievement and handed to the run in
 * RunConfig.sutras.
 */
/**
 * The monk a run is played as (docs/content.md "Monks"), chosen in the lobby: his stats sit
 * with the gear's at the bottom of the stat stack, and each kicks the Holy Kick his own way
 * (kick.ts MONK_KICK, systems/kickMoves.ts).
 */
export type MonkId = 'kicker' | 'fat' | 'novice';
export const MONK_IDS: readonly MonkId[] = ['kicker', 'fat', 'novice'];

/**
 * The kicker's crit chance (engine 63) feeds his Clean Strike and his Wrath lean; without it he won
 * fewest of the three from chapter 8 on (docs/kick.md "Engine 63 changes"). Engine 64 halves it, his kick's
 * guard doing the rest, and gives him 0.5 % of his health back a second: with the least health of the three he
 * fell in chapter 20's late horde after the judge. The novice gets back the health he paid (docs/kick.md
 * "Engine 64 changes"). Engine 68 moves health from the fat monk (+50 % → +20 %) to the kicker (+15 %): with
 * their own cards the fat monk cleared the journey in 39 days and the kicker in 66 (docs/monk-personality.md).
 */
export const MONK_STATS: Readonly<Record<MonkId, StatBonus>> = {
  kicker: { crit: 10, regen: 5, maxHp: 15 },
  fat: { maxHp: 20, speed: -15 },
  novice: { speed: 20, xp: 15 },
};

/**
 * The cards each monk's kick leans on (kick.ts MONK_KICK): the kicker's crit kills (Wrath for the
 * crits, Thunder Fire and its Wisdom Eye for many kills at once, the relic), the fat monk's near-field blows
 * (the bell and the palm, the Iron Head that evolves the
 * bell, the sutras round him), the novice's running and what keeps a frail runner alive (the legs,
 * the lotus he sows as he runs, the incense ring and its rice).
 * The bot wants them a little more (bot.ts MONK_WANT), so a hesitant player's hint points at them,
 * and the monk panel shows them.
 */
export const MONK_LEAN: Readonly<Record<MonkId, readonly (SpellId | PassiveId | 'relic')[]>> = {
  kicker: ['inch', 'wrath', 'bomb', 'eye', 'relic', 'quell'],
  fat: ['stomp', 'bell', 'palm', 'iron', 'halo', 'roar', 'wooden'],
  novice: ['wind', 'legs', 'lotus', 'incense', 'rice', 'lanterns'],
};

export type SutraId = 'lotus' | 'halo' | 'roar' | 'focus';
export const SUTRA_IDS: readonly SutraId[] = ['lotus', 'halo', 'roar', 'focus'];

export const LOTUS = {
  /** A seed is armed this long after it was dropped (the mobs at the hero's heels pass first). */
  arm: ticks(0.4),
  /** An armed seed blooms when an enemy (or a petal, with an enemy in its bloom) comes this close to it. */
  trigger: toFp(130),
  /** A bloom shoots `petals` out at `petalPercent` of its damage; Lotus Path's home in on the horde. */
  petals: 5,
  petalSpeed: perTick(900),
  petalLife: ticks(0.5),
  petalRadius: toFp(45),
  petalPercent: 40,
  petalTurn: 2000,
  /** Lotus Path: a bloom sends the gems this close to it flying to the hero. */
  pull: toFp(450),
};

export const HALO = {
  /** While the hero moves the beam is this share of its length. */
  movingPercent: 70,
  /** The beam's own sweep deals this share of the spell's damage; the needles the rest. */
  beamPercent: 50,
  /**
   * A needle leaves along each beam every `needleEvery` (with several beams every other time), flying
   * `needleReach` percent of the beam's length.
   */
  needleEvery: ticks(0.12),
  needleSpeed: perTick(1500),
  needleReach: 180,
  needleRadius: toFp(40),
  needlePercent: 60,
};

export const ROAR = {
  /** Half the cone's opening, brads (60 degrees). */
  half: 10923,
  /** Mobs that survive are pushed this far away from the hero. */
  knockback: toFp(220),
};

export const SPELL_CAST = {
  /** The palm only looks for crowds this close to the hero. */
  palmReach: toFp(800),
  /** Mobs sampled as the centre of a palm; the one with most neighbours wins. */
  palmPicks: 8,
  /** A palm lands this long after it is cast (its shadow warns the crowd), each next one of a cast a little later. */
  palmFall: ticks(0.3),
  palmStagger: ticks(0.1),
  fieldTick: ticks(0.5),
  /** A spell that found nothing to hit tries again after this long. */
  retry: ticks(0.3),
  /** A newly learned spell first casts after this long. */
  first: ticks(0.5),
  /** After the bell breaks the hero is untouchable this long (the blow it took). */
  bellGuard: ticks(0.5),
  /** Cymbals are only thrown with an enemy this close to aim at. */
  cymbalReach: toFp(1100),
  cymbalSpeed: perTick(1500),
  /** A throw's cymbals leave one after another; one that strikes its target ricochets to the nearest new one this close. */
  cymbalStagger: ticks(0.12),
  cymbalBounces: 2,
  cymbalBounceReach: toFp(500),
  /** Bolts leave the caster's chest, this high above his feet, and land on the target's body, this high. */
  chest: toFp(60),
  body: toFp(50),
};

/** Demon-Binding Talismans (systems/talismans.ts). */
export const TALISMAN = {
  /** Only cast with an enemy this close; each talisman picks a different one in reach. */
  reach: toFp(1200),
  /** They fan out slowly for `spread`, then fly at `speed` turning at most `turn` brads a tick. */
  spread: ticks(0.25),
  fanSpeed: perTick(700),
  speed: perTick(1300),
  turn: 2600,
  /** A target that moved further than this in one tick respawned: the talisman looks for another. */
  jump: toFp(200),
};

/** Thunder Fire, the cluster bomb (systems/bombs.ts). */
export const BOMB = {
  reach: toFp(900),
  /** The bomb's flight, then each bomblet's. */
  flight: ticks(0.5),
  bombletFlight: ticks(0.3),
  /** Bomblets land this far from the blast, with this share of its radius and damage. */
  scatter: toFp(230),
  bombletRadiusPercent: 55,
  bombletDamagePercent: 60,
  /** Mobs that survive the big blast are pushed this far from its centre. */
  knockback: toFp(160),
};

/** Blade Circle (systems/knives.ts). */
export const KNIVES = {
  orbit: toFp(210),
  /** One turn of the circle. */
  turn: ticks(0.8),
  /** A circling knife hits a target again after this long. */
  rehit: ticks(0.4),
  /** The full circle volleys at the enemies this close, each knife piercing for `life`. */
  reach: toFp(1000),
  speed: perTick(1800),
  life: ticks(0.6),
};

export type Stat =
  | 'cooldown'
  | 'maxHp'
  | 'speed'
  | 'area'
  | 'regen'
  | 'crit'
  | 'xp'
  | 'magnet'
  | 'duration'
  | 'guard'
  | 'attack'
  | 'spell'
  | 'big'
  | 'summon'
  | 'critHit'
  | 'stomp'
  | 'stride';
/**
 * `spell` (Lamp Oil): every spell hit, percent; `big` (Demon-Quelling): points onto the elite's and boss'
 * share (synergy.ts BIG_SHARE); `summon` (Temple Vow): summon damage, percent. The monk cards (engine 68,
 * monkCards.ts): `critHit` a crit's extra, percent of a hit; `stomp` the stomp's hit, percent; `stride`
 * every hit while running, percent.
 */
export const STATS: readonly Stat[] = ['cooldown', 'maxHp', 'speed', 'area', 'regen', 'crit', 'xp', 'magnet', 'duration', 'guard', 'attack',
  'spell', 'big', 'summon', 'critHit', 'stomp', 'stride'];

/**
 * Stats the hero brings into a run from outside it (gear and training, docs/design.md "Meta
 * progression"), in the passives' units; they sit at the bottom of the stat stack. `attack`
 * only comes from here: it grows every hit by percent.
 */
export type StatBonus = Readonly<Partial<Record<Stat, number>>>;
export type PassiveId = 'calm' | 'iron' | 'legs' | 'eye' | 'rice' | 'wrath' | 'karma' | 'focus' | 'oil' | 'quell' | 'vow' | 'inch' | 'stomp'
  | 'wind';
export const PASSIVE_IDS: readonly PassiveId[] = ['calm', 'iron', 'legs', 'eye', 'rice', 'wrath', 'karma', 'focus', 'oil', 'quell', 'vow',
  'inch', 'stomp', 'wind'];

export interface PassiveDef {
  stat: Stat;
  perLevel: number;
  /** A second stat the passive raises (Karma). */
  also?: { stat: Stat; perLevel: number };
}

/**
 * Each passive adds `perLevel` to one stat per level (Karma and Focus to two). Units: percent, except
 * `regen` (per mille of max health per second).
 */
export const PASSIVES: Readonly<Record<PassiveId, PassiveDef>> = {
  calm: { stat: 'cooldown', perLevel: 8 },
  iron: { stat: 'maxHp', perLevel: 15 },
  legs: { stat: 'speed', perLevel: 8 },
  eye: { stat: 'area', perLevel: 10 },
  rice: { stat: 'regen', perLevel: 4 },
  wrath: { stat: 'crit', perLevel: 7 },
  // experience and the gem magnet's radius
  karma: { stat: 'xp', perLevel: 12, also: { stat: 'magnet', perLevel: 20 } },
  // how long spells last (seeds, rings, prints, cymbal flights) and the untouchable time after a blow
  focus: { stat: 'duration', perLevel: 10, also: { stat: 'guard', perLevel: 20 } },
  // engine 65 (docs/cards.md): Lamp Oil, Demon-Quelling (50 -> 100 at level 5), Temple Vow (summon damage, and they strike quicker)
  oil: { stat: 'spell', perLevel: 7 },
  quell: { stat: 'big', perLevel: 10 },
  vow: { stat: 'summon', perLevel: 15 },
  // engine 68 (docs/monk-personality.md): each monk's own card, dealt to him alone (monkCards.ts MONK_CARD)
  inch: { stat: 'critHit', perLevel: 30 },
  stomp: { stat: 'stomp', perLevel: 30 },
  wind: { stat: 'stride', perLevel: 8, also: { stat: 'guard', perLevel: 10 } },
};

/** Temple Vow: summons strike this much quicker per level, percent. */
export const VOW_HASTE = 8;

/**
 * Evolutions (docs/content.md): a spell at MAX_LEVEL plus its paired passive at any level
 * puts the evolved form on the next level-up as a guaranteed card; the relic awakens the same
 * way. The evolved row replaces the level-5 row. Each passive evolves two things, so none is
 * worth taking for its pairs alone (2026-10-22: the fish to Alms Rice, the beads to Calm Mind, Halo to Focus).
 */
export const EVOLVE_PAIR: Readonly<Record<SpellId | RelicId, PassiveId>> = {
  ball: 'legs',
  staff: 'iron',
  fish: 'rice',
  beads: 'calm',
  bowl: 'karma',
  palm: 'eye',
  bolt: 'wrath',
  incense: 'rice',
  bell: 'iron',
  cymbal: 'legs',
  lotus: 'karma',
  halo: 'focus',
  roar: 'focus',
  talisman: 'calm',
  bomb: 'eye',
  knives: 'wrath',
  lions: 'quell',
  wooden: 'vow',
  lanterns: 'oil',
};

/** The awakened cuju (Meteor Ball): every bounce also sends two splinters at other targets. */
export const RELIC_AWAKENED: RelicLevel = { hits: 5, damage: 180, cooldown: ticks(0.7) };

export const SPELL_EVOLVED: Readonly<Record<SpellId, SpellLevel>> = {
  // Mountain Palm: radius is the blast and the pinning print left behind
  palm: lv(2, 3, 320, 2, 150),
  // Endless Chain: every jump also forks to the nearest other enemy
  bolt: lv(1.6, 10, 350, 0, 130),
  // Healing Incense: the hero heals while standing in the ring
  incense: lv(2.8, 0, 380, 4, 120),
  // Golden Body: a bigger blast, then EVOLVE.bellGuard of immunity
  bell: lv(5, 0, 520, 0, 250),
  // Cymbal Wheel: `count` cymbals circle the hero for good, `radius` each, and fling one more every cast
  cymbal: lv(0.5, 4, 100, 0, 100),
  // Lotus Path: a seed at almost every step, and every bloom pulls the gems near it
  lotus: lv(0.2, 0, 240, 3, 330),
  // Boundless Light: three beams
  halo: lv(0, 3, 540, 1.1, 400),
  // Thunder Roar: all the way round, and it shatters the bullets it reaches
  roar: lv(1.5, 0, 560, 0, 280),
  // Heavenly Seal: every talisman that strikes bursts in a seal of EVOLVE.sealRadius
  talisman: lv(1.2, 10, 80, 2.4, 220),
  // Thunder Rain: EVOLVE.bombVolley bombs a throw, each at a different enemy
  bomb: lv(1.1, 5, 280, 0, 170),
  // Thousand Blades: volleyed knives fly back to the circle, cutting both ways
  knives: lv(0.22, 10, 70, 0, 110),
  // Golden Lions: a pounce that fells chains to up to LIONS.chain more within reach
  lions: lv(1, 4, 200, 0, 150),
  // Wooden Lane: three in a row, pulling the mobs near, bursting as they sink (WOODEN)
  wooden: lv(4, 3, 230, 5, 90),
  // Lantern Festival: each lantern lands with a blast (LANTERNS.landPercent)
  lanterns: lv(2.2, 5, 240, 3, 60),
};

export const EVOLVE = {
  /** Mountain Palm: the print pins mobs inside and burns at this share of the blast. */
  palmBurnPercent: 30,
  /** Endless Chain: a fork reaches this share of the jump range. */
  forkRangePercent: 80,
  /** Healing Incense: per mille of max health healed per field tick while inside. */
  incenseHeal: 12,
  bellGuard: ticks(2),
  /** Cymbal Wheel: orbit radius, one turn per `turn`, a target is hit again after `rehit`. */
  wheelOrbit: toFp(260),
  wheelTurn: ticks(1.4),
  wheelRehit: ticks(0.5),
  /** Meteor Ball: splinters per bounce and how far they look for a target. */
  splinters: 2,
  splinterRange: toFp(450),
  /** Heavenly Seal: the burst's radius and its share of the talisman's damage. */
  sealRadius: toFp(150),
  sealPercent: 60,
  /** Thunder Rain: bombs a throw. */
  bombVolley: 3,
};

/** 'wayside' and 'curse' are engine 67's site hands (systems/variety.ts): a merchant's wares, the blood altar, a stele's curses. */
export type CardKind = 'relic' | 'spell' | 'passive' | 'shrine' | 'evolve' | 'wayside' | 'curse';

/** A hand of fixed cards (a shrine's or a site's): no reroll, ban or skip, never picked for the player. */
export function fixedHand(kind: CardKind): boolean {
  return kind === 'shrine' || kind === 'wayside' || kind === 'curse';
}

export type ShrineId = 'heal' | 'insight' | 'offering';
/** A shrine offers all three, always in this order. */
export const SHRINE_IDS: readonly ShrineId[] = ['heal', 'insight', 'offering'];

/**
 * A level-up card (the relic, a spell or a passive, new or one level up), an evolution (id:
 * the spell or the relic) or a shrine card.
 */
export interface Card {
  kind: CardKind;
  id: string;
}
