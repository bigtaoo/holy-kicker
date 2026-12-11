// The game's sound cues: a small closed set of ids, each with its mix. The view turns sim
// events (and UI taps) into cues; Sound decides whether and how loud each one plays.
//
// priority: who keeps a voice when the cap is full (higher steals from lower).
// gain: the cue's level on the effects bus, before coalescing; set for the recorded samples
//   (peak-normalised by tools/audio_build.py) where a cue has one, else for its synth voice.
// gap: seconds before the same cue may sound again; anything sooner is dropped, so a horde
//   dying at once is one pop, not two hundred.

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
  'fuseLit'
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
}

export const CUES: Record<Cue, CueDef> = {
  kick: { priority: 2, gain: 0.5, gap: 0.08 },
  thump: { priority: 1, gain: 0.45, gap: 0.06 },
  swish: { priority: 2, gain: 0.7, gap: 0.1 },
  woodfish: { priority: 2, gain: 0.3, gap: 0.1 },
  // every stop enters Zen, so it stays soft and spaced out
  zen: { priority: 1, gain: 0.16, gap: 1.2 },
  hurt: { priority: 4, gain: 0.3, gap: 0.25 },
  heroDown: { priority: 5, gain: 0.7, gap: 1 },
  revive: { priority: 5, gain: 0.6, gap: 1 },
  // the low-health warning; the fastest heart beats about every 0.45 s, so it sits under a hit
  heartbeat: { priority: 3, gain: 0.25, gap: 0.35 },
  hit: { priority: 0, gain: 0.22, gap: 0.07 },
  crit: { priority: 1, gain: 0.3, gap: 0.12 },
  pop: { priority: 0, gain: 0.3, gap: 0.06 },
  eliteDown: { priority: 4, gain: 0.7, gap: 0.3 },
  clang: { priority: 2, gain: 0.4, gap: 0.15 },
  nova: { priority: 2, gain: 0.45, gap: 0.2 },
  meteor: { priority: 2, gain: 0.5, gap: 0.2 },
  field: { priority: 1, gain: 0.22, gap: 0.3 },
  zap: { priority: 1, gain: 0.19, gap: 0.12 },
  bloom: { priority: 1, gain: 0.3, gap: 0.15 },
  roar: { priority: 2, gain: 0.5, gap: 0.3 },
  bell: { priority: 2, gain: 0.4, gap: 0.5 },
  bellBreak: { priority: 3, gain: 0.5, gap: 0.3 },
  // the cluster bomb: thrown, the big blast, then its bomblets crackling (one sound for the lot)
  toss: { priority: 1, gain: 0.35, gap: 0.15 },
  boom: { priority: 2, gain: 0.55, gap: 0.18 },
  bomblet: { priority: 1, gain: 0.3, gap: 0.09 },
  // the talismans flying out, and the Heavenly Seal's bursts, which come many a second
  talisman: { priority: 2, gain: 0.4, gap: 0.2 },
  seal: { priority: 1, gain: 0.25, gap: 0.1 },
  // the Blade Circle volleying
  blades: { priority: 2, gain: 0.45, gap: 0.2 },
  // the lions pounce on every cast, so quiet and spaced; a dummy and a lantern volley come seconds apart
  pounce: { priority: 1, gain: 0.35, gap: 0.25 },
  rise: { priority: 2, gain: 0.45, gap: 0.3 },
  lantern: { priority: 2, gain: 0.35, gap: 0.3 },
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
  gem: { priority: 1, gain: 0.18, gap: 0.07 },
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
