import type { BossKind, NightMove, SpellKind } from './config';
import type { CardKind } from './content';
import type { SignId } from './doors';
import type { HazardKind, PropKind } from './hazard';
import type { SiteKind } from './variety';

// One-shot things that happened during a tick, the only channel from the sim to the view
// (animations, effects, numbers, sounds). Rebuilt every tick; positions are FP. When several
// ticks run in one frame the view gets all of their events.

/**
 * What hurt a player: a mob's blow ('crowd' when other mobs pressed in on him too), an elite or
 * the boss touching him, an elite's charge, a boss's slam (or the carp surfacing), an emerger
 * rising under him, a bullet, or a ground zone going off; the night bosses' toll, drop, shell
 * spin, ice pillar rising under him, gale and a puppet's bullet (night.ts).
 */
export type HurtSource = 'mob' | 'crowd' | 'elite' | 'boss' | 'charge' | 'slam' | 'emerge' | 'bullet' | 'zone' | 'mask' | 'serpent' |
  'fuse' | 'map' | 'toll' | 'drop' | 'shell' | 'ice' | 'gale' | 'puppet';

/** What happened at a wayside site (the 'wayside' event). */
export type WaysideResult = 'up' | 'gone' | 'open' | 'walk' | 'bought' | 'blood' | 'curse' | 'trial' | 'won' | 'lost';

/** The map bosses' act moves (engine 66). */
export type BossMove = 'leap' | 'geyser' | 'grave';

/** How systems hurt a player: `value` before the chapter's scaling, from `src` standing at (x, y) (FP). */
export type HurtFn = (owner: number, value: number, src: HurtSource, x: number, y: number) => void;

/** What a hit landed on: a horde mob (by index), an elite or the boss. */
export type TargetKind = 'mob' | 'elite' | 'boss';

export type SimEvent =
  /** A player started a kick toward `dir` (-1 left, 1 right). */
  | { type: 'kick'; owner: number; dir: number }
  /**
   * A player's staff landed: centred on (x, y), a half circle around `brad` (all round if `full`; a jab
   * `half` brads either side for the Thrust form).
   */
  | { type: 'sweep'; owner: number; x: number; y: number; brad: number; reach: number; full: boolean; half?: number }
  /**
   * A player tapped the wooden fish: a ring grows from (x, y) to `reach`; `stun` for the Stunning Bell's
   * fourth, `push` for the Great Bell form.
   */
  | { type: 'ring'; owner: number; x: number; y: number; reach: number; stun: boolean; push?: boolean }
  /** A player took `value` damage (0 in the sandbox, where heroes cannot die) from `src` at (x, y). */
  | { type: 'hurt'; owner: number; value: number; src: HurtSource; x: number; y: number }
  | { type: 'heroDown'; owner: number }
  | { type: 'revive'; owner: number }
  /** A player stood still long enough to enter Zen (Stillness). */
  | { type: 'zen'; owner: number }
  /** Damage dealt. `ball` is set for a ball hit, at the ball's position. */
  | { type: 'hit'; kind: TargetKind; index: number; x: number; y: number; value: number; crit: boolean; ball: boolean; bx: number;
    by: number }
  /** A mob went down at (x, y), knocked away along (dx, dy), and respawned elsewhere. */
  | { type: 'mobDown'; index: number; x: number; y: number; dx: number; dy: number }
  | { type: 'eliteDown'; id: number; x: number; y: number }
  /** A door god's shield took a relic hit on elite target `index`, standing at (x, y). */
  | { type: 'block'; index: number; x: number; y: number }
  /** Mob `index`, an emerger, rose from its mark at (x, y). */
  | { type: 'emerge'; index: number; x: number; y: number }
  /** A wolf leader howled at (x, y): the mobs within `radius` run fast for a while. */
  | { type: 'howl'; x: number; y: number; radius: number }
  /** A rat tide comes in at (x, y), in a stage by the gate there, running along `dir` (-1 left, 1 right). */
  | { type: 'rats'; x: number; y: number; dir: number }
  /** Mosquitoes come in within `radius` of (x, y): in a ring round the hero, in a stage by the gate there. */
  | { type: 'mosquitoes'; x: number; y: number; radius: number }
  /** A Wuchang pair comes in around (x, y), in a stage by the two gates beside it. */
  | { type: 'pair'; x: number; y: number }
  /** The ghost peddler turns up at (x, y). */
  | { type: 'peddler'; x: number; y: number }
  /** The ghost peddler got away from (x, y). */
  | { type: 'escape'; x: number; y: number }
  /** A Wuchang at (x, y) lost its partner and rages. */
  | { type: 'rage'; x: number; y: number }
  /** A drum demon at (x, y) beat: the mobs within `radius` run fast. */
  | { type: 'drum'; x: number; y: number; radius: number }
  /** A soul hook at (x, y) fixed its line on the hero. */
  | { type: 'hookWarn'; x: number; y: number }
  /** A soul hook caught the hero at (x, y). */
  | { type: 'hooked'; x: number; y: number }
  /** A leech latched onto the hero at (x, y). */
  | { type: 'latch'; x: number; y: number }
  /** A snowball burst on the hero at (x, y). */
  | { type: 'snowburst'; x: number; y: number }
  /** An ice tomb burst out of its ice at (x, y). */
  | { type: 'thaw'; x: number; y: number }
  /** A hungry ghost ate a gem at (x, y). */
  | { type: 'gulp'; x: number; y: number }
  /** A night crow dives from (x, y). */
  | { type: 'dive'; x: number; y: number }
  /** The Bone Witch called a skeleton up at (x, y). */
  | { type: 'summon'; x: number; y: number }
  /** The Bone Witch brought her staff down (a summons or a bone fan), or the Judge his brush, standing at (x, y). */
  | { type: 'bossCast'; x: number; y: number }
  /** The carp dived at (x, y). */
  | { type: 'bossDive'; x: number; y: number }
  | { type: 'bossWindup' }
  | { type: 'bossSlam'; x: number; y: number; radius: number }
  /** A map boss's act move (foes.ts ABBOT_LEAP, CARP_GEYSER, WITCH_GRAVES) marked its ground at (x, y). */
  | { type: 'bossMove'; move: BossMove; x: number; y: number }
  /** A rock yaksha at (x, y) threw its boulder at (tx, ty) (it lands as a ground zone). */
  | { type: 'boulder'; x: number; y: number; tx: number; ty: number }
  | { type: 'bossDown' }
  | { type: 'bossBack' }
  /** The next boss of a boss rush (systems/waves.ts rushNext) came in. */
  | { type: 'bossNext'; kind: BossKind }
  /** A night boss's attack struck (or, for 'ice', a pillar rose; 'leash' its leash broke) at (x, y). */
  | { type: 'night'; move: NightMove; x: number; y: number }
  | { type: 'blast'; x: number; y: number; radius: number }
  /** Gems reached a player this tick; `tier` is the biggest of them. */
  | { type: 'pickup'; owner: number; tier: number }
  | { type: 'cast'; kind: SpellKind; x: number; y: number; radius: number }
  /** A palm was cast at (x, y): it lands in `fall` ticks (as a 'meteor' cast), leaving a pinning print for `print` ticks (0 for none). */
  | { type: 'palm'; owner: number; x: number; y: number; radius: number; fall: number; print: number }
  /** A player's Golden Bell came up, or broke on a blow it took for them. */
  | { type: 'bellUp'; owner: number }
  | { type: 'bellBreak'; owner: number }
  /** A lightning bolt; `gold` for the evolved Endless Chain. */
  | { type: 'bolt'; x0: number; y0: number; x1: number; y1: number; gold: boolean }
  /** A bomb (or a bomblet, `small`) was thrown from (x0, y0) to land on (x1, y1) in `flight` ticks. */
  | { type: 'bomb'; owner: number; x0: number; y0: number; x1: number; y1: number; flight: number; small: boolean }
  /** A bomb (or a bomblet) went off at (x, y). */
  | { type: 'boom'; x: number; y: number; radius: number; small: boolean }
  /** A player's talismans flew out, or their Blade Circle volleyed. */
  | { type: 'talismans'; owner: number; x: number; y: number; count: number }
  | { type: 'volley'; owner: number; x: number; y: number; count: number }
  /** A Heavenly Seal talisman struck and burst. */
  | { type: 'seal'; x: number; y: number; radius: number }
  /** A lotus seed bloomed at (x, y). */
  | { type: 'bloom'; x: number; y: number; radius: number }
  /**
   * Engine 65's spells (systems/guardians.ts): a Wooden Man rose at (x, y), or a hero's Sky Lanterns took off;
   * a Stone Lion landed a pounce.
   */
  | { type: 'summon'; owner: number; spell: 'wooden' | 'lanterns'; x: number; y: number }
  | { type: 'pounce'; owner: number; x: number; y: number; radius: number }
  /** A cymbal ricocheted off the enemy at (x, y). */
  | { type: 'clang'; x: number; y: number }
  /** A player's Lion's Roar: a cone around `brad` from (x, y) to `radius`, all round if `full`. */
  | { type: 'roar'; owner: number; x: number; y: number; brad: number; radius: number; full: boolean }
  /** A player reached `level` and has cards to pick (the sim waits for the pick). */
  | { type: 'levelUp'; owner: number; level: number }
  | { type: 'pick'; owner: number; kind: CardKind; id: string }
  /** A level-up hand rerolled (by a rewarded ad: `ad`), a card banned (`id`) or the hand skipped (systems/cardActions.ts). */
  | { type: 'cards'; owner: number; action: 'reroll' | 'ban' | 'skip'; ad?: boolean; id?: string }
  /** A wave began (not sent for wave 1, which the run starts on). */
  | { type: 'wave'; wave: number }
  /** The walled yards (yard.ts): yard `yard` is done and its doors open; the horde now comes from side `side`. */
  | { type: 'yardOpen'; yard: number }
  | { type: 'yardSide'; side: number }
  /** A stage (stage.ts): the doors of cleared yard `yard` opened; a hero walked through the one signed `sign`; the hall's foe came in. */
  | { type: 'doorsOpen'; yard: number }
  | { type: 'doorTaken'; yard: number; sign: SignId | 'hall' }
  | { type: 'hallFoe' }
  /** Holy Kick (kick.ts): a player's charge filled; they kicked body `id` toward (dx, dy); a body launched
   * the `n`th of its kick's chain at (x, y); a body burst at (x, y) on a wall (`wall`) or a big foe; the kick's last body came down. */
  | { type: 'kickReady'; owner: number }
  | { type: 'holyKick'; owner: number; id: number; x: number; y: number; dx: number; dy: number }
  | { type: 'kickChain'; owner: number; n: number; x: number; y: number }
  | { type: 'kickBurst'; owner: number; x: number; y: number; radius: number; wall: boolean }
  | { type: 'kickEnd'; owner: number; n: number }
  /** The fat monk's Belly Bump (systems/kickMoves.ts): `n` bodies flew out from (x, y), all within `radius`. */
  | { type: 'kickRing'; owner: number; x: number; y: number; radius: number; n: number }
  /**
   * The novice's Flying Kick: he set off from (x, y) at (dx, dy) a tick for `ticks`; he came down at (x, y),
   * `hits` mobs struck, `stopped` by a big foe.
   */
  | { type: 'kickDash'; owner: number; x: number; y: number; dx: number; dy: number; ticks: number }
  | { type: 'kickDashEnd'; owner: number; x: number; y: number; hits: number; stopped: boolean }
  /**
   * Late mobs (systems/late.ts): a mask dancer marked (x, y) to strike there (a 'burst' when it does); a
   * trail serpent came up at (x, y) to cross; a fuse ghost lit at (x, y).
   */
  | { type: 'maskMark'; x: number; y: number }
  | { type: 'serpent'; x: number; y: number }
  | { type: 'fuseLit'; x: number; y: number }
  /**
   * A hazard struck for the first time at (x, y): a mask dancer's strike, a fuse ghost's blast, a bubble's
   * gas, a vent's eruption (hazard.ts).
   */
  | { type: 'burst'; kind: HazardKind; x: number; y: number; radius: number }
  /** A prop broke at (x, y) (systems/props.ts). */
  | { type: 'propBreak'; kind: PropKind; x: number; y: number }
  /** A yard's jar broke at (x, y) (systems/jars.ts) and `heals`, or spilt gems. */
  | { type: 'jarBreak'; x: number; y: number; heals: boolean }
  /** A map mechanic (systems/props.ts): the incense altar was lit or paid out, the ghost soldiers set off, at (x, y). */
  | { type: 'mapEvent'; kind: 'altar' | 'altarDone' | 'soldiers'; x: number; y: number }
  /**
   * Run variety (systems/variety.ts): a site came up, went unused, was opened or walked past; a ware
   * bought, blood given, a curse taken; a bell's trial set, won or lost. At the site's spot (x, y).
   */
  | { type: 'wayside'; kind: SiteKind; result: WaysideResult; x: number; y: number }
  /** A blink elite (engine 67) marked the spot (x, y) it appears on after AFFIX.blinkWarn, then appeared there. */
  | { type: 'blinkMark'; id: number; x: number; y: number }
  | { type: 'blink'; id: number; x: number; y: number }
  /** The chapter boss fell on the last wave: the run is won. */
  | { type: 'cleared' };
