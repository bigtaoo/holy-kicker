// The game's sound cues: a small closed set of ids, each with its mix. The view turns sim
// events (and UI taps) into cues; Sound decides whether and how loud each one plays.
//
// priority: who keeps a voice when the cap is full (higher steals from lower).
// gain: the cue's level on the effects bus, before coalescing; set for the recorded samples
//   (peak-normalised by tools/audio_build.py) where a cue has one, else for its synth voice.
// gap: seconds before the same cue may sound again; anything sooner is dropped, so a horde
//   dying at once is one pop, not two hundred.
// group: cues that also share one beat (GROUPS): within the group's gap only one of them sounds,
//   the first in its order, so hits, crits and kills are one patter, and six spells one rhythm, rather than
//   a dozen sounds on top of each other.

export type Cue =
  // the hero and his relics
  | 'kick' |
  'thump' |
  'swish' |
  'woodfish' |
  'zen' |
  'hurt' |
  'heroDown' |
  'revive' |
  'heartbeat'
  // hits and kills
  | 'hit' |
  'crit' |
  'pop' |
  'eliteDown' |
  'clang'
  // spells and sutras
  | 'nova' |
  'meteor' |
  'field' |
  'zap' |
  'bloom' |
  'roar' |
  'bell' |
  'bellBreak'
  | 'toss' |
  'boom' |
  'bomblet' |
  'talisman' |
  'seal' |
  'blades' |
  // engine 65's summons: a stone lion's pounce, a wooden man rising, sky lanterns taking off
  'pounce' |
  'rise' |
  'lantern'
  // enemies and bosses
  | 'splash' |
  'howl' |
  'summon' |
  'bossCast' |
  'windup' |
  'slam' |
  'bossDown' |
  'blast' |
  // boss moves: a heavy leap, a geyser bursting up, a grave cracking open, a boulder shattering
  'bossLeap' |
  'geyser' |
  'grave' |
  'boulder' |
  // the night bosses' blows (engine night.ts)
  'nightToll' |
  'nightDrop' |
  'nightShell' |
  'nightIce' |
  'nightGale' |
  'nightPuppet' |
  'nightLeash' |
  'nightQuake' |
  // the late ground: a mask's mark, a serpent surfacing, a fuse lit
  'maskMark' |
  'serpent' |
  'fuseLit' |
  // a stage's yards: the doors unbarred, the gate falling shut behind him, the hall's foe drummed in, a jar cracking
  'gateOpen' |
  'gateShut' |
  'hallFoe' |
  'jar'
  // the run
  | 'gem' |
  'levelUp' |
  'pick' |
  'wave' |
  'cleared'
  // screens: a click, panels opening and closing, tabs, cards dealt, a stamp, coins counted, a chest
  | 'tap' |
  'uiOpen' |
  'uiClose' |
  'uiTab' |
  'deal' |
  'stamp' |
  'coin' |
  'chest';

export interface CueDef {
  priority: number;
  gain: number;
  gap: number;
  group?: CueGroup;
}

export type CueGroup = 'impact' | 'spell';

/**
 * The shared beats. Runs asked for 40 (the first run) to 170 (a full build in chapter 5) sounds a
 * second and played 21 to 28 of them, each inside its own gap but all on top of each other, 7 to 9 at
 * once. Hits, crits, kills and kicked bodies were most of it: one impact every 0.15 s is a patter the
 * ear can follow. A full build's spells were the rest: one cast every 0.2 s is a rhythm. The order is
 * who wins a beat: a crit over a kill over a kicked body over a plain hit, a rare big cast over a
 * steady small one. Kicks, the hero's hurts, bosses, the night and the UI stay out of every group.
 */
export const GROUPS: Record<CueGroup, { gap: number; order: readonly Cue[] }> = {
  impact: { gap: 0.15, order: ['crit', 'pop', 'thump', 'hit'] },
  spell: {
    gap: 0.2,
    order: ['roar', 'nova', 'meteor', 'boom', 'blades', 'talisman', 'rise', 'lantern', 'field', 'zap', 'bloom', 'pounce', 'seal', 'bomblet',
      'toss'],
  },
};

export const CUES: Record<Cue, CueDef> = {
  kick: { priority: 2, gain: 0.5, gap: 0.08 },
  thump: { priority: 1, gain: 0.45, gap: 0.06, group: 'impact' },
  swish: { priority: 2, gain: 0.7, gap: 0.1 },
  woodfish: { priority: 2, gain: 0.3, gap: 0.1 },
  // every stop enters Zen, so it stays soft and spaced out
  zen: { priority: 1, gain: 0.16, gap: 1.2 },
  hurt: { priority: 4, gain: 0.3, gap: 0.25 },
  heroDown: { priority: 5, gain: 0.7, gap: 1 },
  revive: { priority: 5, gain: 0.6, gap: 1 },
  // the low-health warning; the fastest heart beats about every 0.45 s, so it sits under a hit
  heartbeat: { priority: 3, gain: 0.25, gap: 0.35 },
  hit: { priority: 0, gain: 0.22, gap: 0.07, group: 'impact' },
  // a crit's ring is long, so even in the impact beat it comes at most two or three times a second
  crit: { priority: 1, gain: 0.3, gap: 0.4, group: 'impact' },
  pop: { priority: 0, gain: 0.3, gap: 0.06, group: 'impact' },
  eliteDown: { priority: 4, gain: 0.7, gap: 0.3 },
  clang: { priority: 2, gain: 0.4, gap: 0.15 },
  nova: { priority: 2, gain: 0.45, gap: 0.2, group: 'spell' },
  meteor: { priority: 2, gain: 0.5, gap: 0.2, group: 'spell' },
  field: { priority: 1, gain: 0.22, gap: 0.3, group: 'spell' },
  zap: { priority: 1, gain: 0.19, gap: 0.12, group: 'spell' },
  bloom: { priority: 1, gain: 0.3, gap: 0.15, group: 'spell' },
  roar: { priority: 2, gain: 0.5, gap: 0.3, group: 'spell' },
  bell: { priority: 2, gain: 0.4, gap: 0.5 },
  bellBreak: { priority: 3, gain: 0.5, gap: 0.3 },
  // the cluster bomb: thrown (a soft whoosh), a dry thump, then its bomblets' knocks (one sound for the lot);
  // it goes off every second or so, so the blast is under the kicks and has no tail: noise that lingers there is heard as hiss
  toss: { priority: 1, gain: 0.15, gap: 0.15, group: 'spell' },
  boom: { priority: 2, gain: 0.4, gap: 0.18, group: 'spell' },
  bomblet: { priority: 1, gain: 0.3, gap: 0.09, group: 'spell' },
  // the talismans flying out, and the Heavenly Seal's bursts, which come many a second
  talisman: { priority: 2, gain: 0.4, gap: 0.2, group: 'spell' },
  seal: { priority: 1, gain: 0.25, gap: 0.1, group: 'spell' },
  // the Blade Circle volleying
  blades: { priority: 2, gain: 0.45, gap: 0.2, group: 'spell' },
  // the lions pounce on every cast, so quiet and spaced; a dummy and a lantern volley come seconds apart
  pounce: { priority: 1, gain: 0.35, gap: 0.25, group: 'spell' },
  rise: { priority: 2, gain: 0.45, gap: 0.3, group: 'spell' },
  lantern: { priority: 2, gain: 0.35, gap: 0.3, group: 'spell' },
  splash: { priority: 1, gain: 0.9, gap: 0.2 },
  howl: { priority: 3, gain: 0.68, gap: 0.8 },
  summon: { priority: 2, gain: 0.26, gap: 0.3 },
  bossCast: { priority: 3, gain: 0.6, gap: 0.3 },
  windup: { priority: 3, gain: 0.55, gap: 0.3 },
  slam: { priority: 4, gain: 0.42, gap: 0.3 },
  bossDown: { priority: 5, gain: 0.8, gap: 1 },
  blast: { priority: 1, gain: 0.35, gap: 0.12 },
  // a boss's own moves sit with its other blows, over the horde; a falling boulder is one of several
  bossLeap: { priority: 3, gain: 0.55, gap: 0.4 },
  geyser: { priority: 3, gain: 0.6, gap: 0.5 },
  grave: { priority: 3, gain: 0.6, gap: 0.5 },
  boulder: { priority: 3, gain: 0.5, gap: 0.25 },
  // a night boss strikes every few seconds; its blows outrank the horde and stay apart
  nightToll: { priority: 4, gain: 0.6, gap: 0.8 },
  nightDrop: { priority: 4, gain: 0.7, gap: 0.8 },
  nightShell: { priority: 3, gain: 0.6, gap: 0.6 },
  nightIce: { priority: 4, gain: 0.6, gap: 0.5 },
  nightGale: { priority: 3, gain: 0.55, gap: 1 },
  nightPuppet: { priority: 3, gain: 0.55, gap: 0.8 },
  nightLeash: { priority: 4, gain: 0.5, gap: 0.5 },
  nightQuake: { priority: 4, gain: 0.65, gap: 0.6 },
  // the late ground's marks, serpents and fuses come in numbers, so they are quiet and spaced
  maskMark: { priority: 2, gain: 0.45, gap: 0.35 },
  serpent: { priority: 2, gain: 0.45, gap: 0.4 },
  fuseLit: { priority: 2, gain: 0.35, gap: 0.4 },
  // a yard's doors open and shut once: over the horde, and no louder than the kicks; a jar is one of several
  gateOpen: { priority: 4, gain: 0.5, gap: 1 },
  gateShut: { priority: 3, gain: 0.5, gap: 1 },
  hallFoe: { priority: 4, gain: 0.5, gap: 1 },
  jar: { priority: 2, gain: 0.35, gap: 0.1 },
  // a gem's tick is short; a hoovered field of them is a rattle at most eight a second
  gem: { priority: 1, gain: 0.18, gap: 0.12 },
  levelUp: { priority: 5, gain: 0.55, gap: 0.5 },
  pick: { priority: 5, gain: 0.45, gap: 0.2 },
  wave: { priority: 3, gain: 0.54, gap: 1 },
  cleared: { priority: 6, gain: 0.7, gap: 2 },
  tap: { priority: 6, gain: 0.35, gap: 0.05 },
  // the screen cues stay under the click, which a tap that opens a panel also plays
  uiOpen: { priority: 5, gain: 0.22, gap: 0.1 },
  uiClose: { priority: 5, gain: 0.1, gap: 0.1 },
  uiTab: { priority: 5, gain: 0.2, gap: 0.06 },
  // three cards dealt one after another are three deals, so the gap is shorter than the stagger
  deal: { priority: 5, gain: 0.3, gap: 0.05 },
  stamp: { priority: 5, gain: 0.5, gap: 0.12 },
  // a counter rolling up ticks many times a second; the gap keeps it a patter, not a buzz
  coin: { priority: 4, gain: 0.1, gap: 0.06 },
  // the lid is soft against the coins that follow it
  chest: { priority: 6, gain: 0.9, gap: 0.5 },
};
