import type { SimEvent, WaysideResult } from '@hk/engine';
import type { Cue } from '../audio/cues';

// Which sound a sim event makes, if any. Another player's own actions (kicks, hurts, level-ups)
// are silent, so a future online match does not play everyone's feedback on every screen.

const SPELL_CUES = { nova: 'nova', meteor: 'meteor', field: 'field', chain: 'zap' } as const;
/**
 * A night boss's blows (engine night.ts), each with its own sound; the bell's drop also slams, so the
 * crash rings over the thud; the Stone Fiend's rocks fly with the yaksha's boulder sound.
 */
const NIGHT_CUES = {
  toll: 'nightToll',
  drop: 'nightDrop',
  spin: 'nightShell',
  breath: 'bossCast',
  ice: 'nightIce',
  gale: 'nightGale',
  play: 'nightPuppet',
  leash: 'nightLeash',
  quake: 'nightQuake',
  rocks: 'boulder',
} as const;

export function eventCue(e: SimEvent, local: number): Cue | null {
  switch (e.type) {
    case 'kick':
      return e.owner === local ? 'kick' : null;
    case 'sweep':
      return e.owner === local ? 'swish' : null;
    case 'ring':
      return e.owner === local ? 'woodfish' : null;
    case 'zen':
      return e.owner === local ? 'zen' : null;
    case 'hurt':
      return e.owner === local && e.value > 0 ? 'hurt' : null;
    case 'heroDown':
      return e.owner === local ? 'heroDown' : null;
    case 'revive':
      return e.owner === local ? 'revive' : null;
    case 'hit':
      return e.crit ? 'crit' : e.ball ? 'thump' : 'hit';
    case 'mobDown':
      return 'pop';
    case 'eliteDown':
      return 'eliteDown';
    case 'block':
      return 'clang';
    case 'emerge':
    case 'bossDive':
      return 'splash';
    case 'howl':
      return 'howl';
    // the Bone Witch's summons, or a hero's Wooden Man rising and Sky Lanterns taking off (engine 65)
    case 'summon':
      return 'spell' in e ? (e.spell === 'wooden' ? 'rise' : 'lantern') : 'summon';
    case 'pounce':
      return 'pounce';
    case 'bossCast':
      return 'bossCast';
    case 'bossWindup':
      return 'windup';
    case 'bossSlam':
      return 'slam';
    case 'bossDown':
      return 'bossDown';
    case 'night':
      return NIGHT_CUES[e.move];
    // the map bosses' act moves (engine bossMoves.ts): the abbot's leap, the carp's geysers, the witch's graves
    case 'bossMove':
      return e.move === 'leap' ? 'bossLeap' : e.move;
    // the rock yaksha's throw (engine yaksha.ts); the landing is the zone's blast
    case 'boulder':
      return 'boulder';
    case 'bossBack':
    case 'bossNext':
      return 'splash';
    case 'blast':
      return 'blast';
    case 'pickup':
      return e.owner === local ? 'gem' : null;
    case 'cast':
      return SPELL_CUES[e.kind];
    case 'bolt':
      return 'zap';
    // the palm sounds when it lands, as its 'meteor' cast; a ricochet's hit is heard already
    case 'palm':
    case 'clang':
      return null;
    case 'bloom':
      return 'bloom';
    // the bomblets are thrown with their blast, silently
    case 'bomb':
      return e.small ? null : 'toss';
    case 'boom':
      return e.small ? 'bomblet' : 'boom';
    case 'talismans':
      return 'talisman';
    case 'seal':
      return 'seal';
    case 'volley':
      return 'blades';
    case 'roar':
      return 'roar';
    case 'bellUp':
      return e.owner === local ? 'bell' : null;
    case 'bellBreak':
      return e.owner === local ? 'bellBreak' : null;
    case 'levelUp':
      return e.owner === local ? 'levelUp' : null;
    case 'pick':
      return e.owner === local ? 'pick' : null;
    case 'wave':
      return 'wave';
    // a yard (engine yard.ts) cleared: its bar drawn and its leaves thrown open; a side's turn is quiet
    case 'yardOpen':
      return 'gateOpen';
    case 'yardSide':
      return null;
    // a stage's doors (engine stage.ts) open in the tick its yard is cleared, so that one sound stands for both: a
    // second would only blur the first, and their signs come up while the cards are dealt
    case 'doorsOpen':
      return null;
    case 'doorTaken':
      return 'gateShut';
    case 'hallFoe':
      return 'hallFoe';
    // a won hall's far door opens in this same moment (wonWalk.ts), under the temple bell
    case 'cleared':
      return 'cleared';
    // the Holy Kick (engine kick.ts): a heavy kick, a thump per body sent on, a boom on a burst;
    // the fat monk's belly bump slams, the novice's flying kick swishes off and slams if a big foe stops it
    case 'kickReady':
      return e.owner === local ? 'bell' : null;
    case 'holyKick':
      return e.owner === local ? 'slam' : null;
    case 'kickChain':
      return 'thump';
    case 'kickBurst':
      return 'boom';
    case 'kickRing':
      return e.owner === local ? 'slam' : null;
    case 'kickDash':
      return e.owner === local ? 'swish' : null;
    case 'kickDashEnd':
      return e.owner === local && e.stopped ? 'slam' : null;
    case 'kickEnd':
      return null;
    // chapter 1's temple mobs: a rat tide's scurry, a hungry ghost's gulp, a night crow's dive
    case 'rats':
      return 'summon';
    case 'gulp':
      return 'thump';
    case 'dive':
      return 'swish';
    // chapter 2's mosquitoes ringing in and a leech latching on; chapter 3's snowball bursting, an ice tomb thawing
    case 'mosquitoes':
      return 'summon';
    case 'latch':
      return 'splash';
    case 'snowburst':
      return 'thump';
    case 'thaw':
      return 'clang';
    // chapter 4's Wuchang pair coming in and raging, the peddler turning up and getting away;
    // chapter 5's drumbeat, a soul hook's stare and its bite
    case 'pair':
      return 'summon';
    case 'rage':
      return 'howl';
    case 'peddler':
      return 'gem';
    case 'escape':
      return 'swish';
    case 'drum':
      return 'thump';
    case 'hookWarn':
      return 'windup';
    case 'hooked':
      return 'clang';
    // a level-up hand's actions: a reroll's new hand deals itself with its own sound, a ban stamps, a skip takes as a pick does
    case 'cards':
      return e.owner !== local ? null : e.action === 'ban' ? 'stamp' : e.action === 'skip' ? 'pick' : null;
    // the late ground (engine late.ts, props.ts): a mask's drum mark, a serpent surfacing, a fuse
    // lit, a hazard going off, a prop breaking; the altar and the soldiers have their own cues
    case 'maskMark':
      return 'maskMark';
    case 'fuseLit':
      return 'fuseLit';
    case 'serpent':
      return 'serpent';
    case 'burst':
      return e.kind === 'fuse' ? 'boom' : e.kind === 'mask' ? 'slam' : 'thump';
    case 'jarBreak':
      return 'jar';
    case 'propBreak':
      return e.kind === 'pillar' ? 'clang' : 'thump';
    case 'mapEvent':
      return e.kind === 'altarDone' ? 'bell' : e.kind === 'soldiers' ? 'howl' : 'woodfish';
    // run variety (engine 67): a site rising and its outcomes; the bell's trial rung and settled
    case 'wayside':
      return waysideCue(e.result);
    // a blink elite's mark on the ground, then its arrival
    case 'blinkMark':
      return 'windup';
    case 'blink':
      return 'swish';
  }
}

function waysideCue(result: WaysideResult): Cue | null {
  switch (result) {
    case 'up':
    case 'open':
      return 'woodfish';
    case 'trial':
    case 'won':
      return 'bell';
    case 'bought':
      return 'gem';
    case 'blood':
    case 'curse':
      return 'slam';
    case 'lost':
      return 'bellBreak';
    case 'gone':
    case 'walk':
      return null;
  }
}
