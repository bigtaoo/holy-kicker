import { describe, expect, it } from 'vitest';
import { eventCue } from './soundCues';

describe('eventCue', () => {
  it("plays the local hero's own actions and silences another player's", () => {
    expect(eventCue({ type: 'kick', owner: 0, dir: 1 }, 0)).toBe('kick');
    expect(eventCue({ type: 'kick', owner: 1, dir: 1 }, 0)).toBeNull();
    expect(eventCue({ type: 'levelUp', owner: 1, level: 3 }, 0)).toBeNull();
    expect(eventCue({ type: 'zen', owner: 0 }, 0)).toBe('zen');
    expect(eventCue({ type: 'zen', owner: 1 }, 0)).toBeNull();
  });

  it('stamps a ban, takes a skip as a pick and leaves a reroll to its new hand', () => {
    expect(eventCue({ type: 'cards', owner: 0, action: 'ban', id: 'palm' }, 0)).toBe('stamp');
    expect(eventCue({ type: 'cards', owner: 0, action: 'skip' }, 0)).toBe('pick');
    expect(eventCue({ type: 'cards', owner: 0, action: 'reroll' }, 0)).toBeNull();
    expect(eventCue({ type: 'cards', owner: 1, action: 'ban' }, 0)).toBeNull();
  });

  it("keeps the sandbox's harmless hurts quiet", () => {
    expect(eventCue({ type: 'hurt', owner: 0, value: 0, src: 'mob', x: 0, y: 0 }, 0)).toBeNull();
    expect(eventCue({ type: 'hurt', owner: 0, value: 5, src: 'mob', x: 0, y: 0 }, 0)).toBe('hurt');
  });

  it('tells crits and ball hits from plain hits', () => {
    const hit = { type: 'hit', kind: 'mob', index: 0, x: 0, y: 0, value: 1, crit: false, ball: false, bx: 0, by: 0 } as const;
    expect(eventCue(hit, 0)).toBe('hit');
    expect(eventCue({ ...hit, ball: true }, 0)).toBe('thump');
    expect(eventCue({ ...hit, ball: true, crit: true }, 0)).toBe('crit');
  });

  it('gives a yard sounds of its own, one for each moment', () => {
    // the doors open in the tick their yard is cleared: one sound for both, and not the ready kick's bell
    expect(eventCue({ type: 'yardOpen', yard: 1 }, 0)).toBe('gateOpen');
    expect(eventCue({ type: 'doorsOpen', yard: 1 }, 0)).toBeNull();
    expect(eventCue({ type: 'kickReady', owner: 0 }, 0)).toBe('bell');
    expect(eventCue({ type: 'yardSide', side: 1 }, 0)).toBeNull();
    expect(eventCue({ type: 'doorTaken', yard: 1, sign: 'sutra' }, 0)).toBe('gateShut');
    expect(eventCue({ type: 'hallFoe' }, 0)).toBe('hallFoe');
    expect(eventCue({ type: 'jarBreak', x: 0, y: 0, heals: false }, 0)).toBe('jar');
  });

  it('gives every spell a voice', () => {
    for (const kind of ['nova', 'meteor', 'field', 'chain'] as const) {
      expect(eventCue({ type: 'cast', kind, x: 0, y: 0, radius: 1 }, 0)).not.toBeNull();
    }
  });

  it('gives the bomb, talismans and Blade Circle their own sounds, the bomblets one for the lot', () => {
    const bomb = { type: 'bomb', owner: 0, x0: 0, y0: 0, x1: 0, y1: 0, flight: 9 } as const;
    expect(eventCue({ ...bomb, small: false }, 0)).toBe('toss');
    expect(eventCue({ ...bomb, small: true }, 0)).toBeNull();
    expect(eventCue({ type: 'boom', x: 0, y: 0, radius: 1, small: false }, 0)).toBe('boom');
    expect(eventCue({ type: 'boom', x: 0, y: 0, radius: 1, small: true }, 0)).toBe('bomblet');
    expect(eventCue({ type: 'talismans', owner: 0, x: 0, y: 0, count: 3 }, 0)).toBe('talisman');
    expect(eventCue({ type: 'seal', x: 0, y: 0, radius: 1 }, 0)).toBe('seal');
    expect(eventCue({ type: 'volley', owner: 0, x: 0, y: 0, count: 3 }, 0)).toBe('blades');
  });

  it("tells a hero's summons from the witch's", () => {
    expect(eventCue({ type: 'summon', owner: 0, spell: 'wooden', x: 0, y: 0 }, 0)).toBe('rise');
    expect(eventCue({ type: 'summon', owner: 0, spell: 'lanterns', x: 0, y: 0 }, 0)).toBe('lantern');
    expect(eventCue({ type: 'pounce', owner: 0, x: 0, y: 0, radius: 1 }, 0)).toBe('pounce');
    expect(eventCue({ type: 'summon', x: 0, y: 0 }, 0)).toBe('summon');
  });

  it("plays the world's sounds whoever caused them, and mutes another player's pickups", () => {
    expect(eventCue({ type: 'mobDown', index: 0, x: 0, y: 0, dx: 0, dy: 0 }, 1)).toBe('pop');
    expect(eventCue({ type: 'bossWindup' }, 1)).toBe('windup');
    expect(eventCue({ type: 'bossDown' }, 1)).toBe('bossDown');
    expect(eventCue({ type: 'emerge', index: 0, x: 0, y: 0 }, 1)).toBe('splash');
    expect(eventCue({ type: 'bossBack' }, 1)).toBe('splash');
    expect(eventCue({ type: 'wave', wave: 2 }, 1)).toBe('wave');
    expect(eventCue({ type: 'cleared' }, 1)).toBe('cleared');
    expect(eventCue({ type: 'pickup', owner: 0, tier: 1 }, 0)).toBe('gem');
    expect(eventCue({ type: 'pickup', owner: 0, tier: 1 }, 1)).toBeNull();
    expect(eventCue({ type: 'kickDash', owner: 0, x: 0, y: 0, dx: 1, dy: 0, ticks: 12 }, 1)).toBeNull();
    expect(eventCue({ type: 'kickDash', owner: 0, x: 0, y: 0, dx: 1, dy: 0, ticks: 12 }, 0)).toBe('swish');
    expect(eventCue({ type: 'kickDashEnd', owner: 0, x: 0, y: 0, hits: 3, stopped: true }, 0)).toBe('slam');
    expect(eventCue({ type: 'kickDashEnd', owner: 0, x: 0, y: 0, hits: 3, stopped: false }, 0)).toBeNull();
    expect(eventCue({ type: 'kickRing', owner: 0, x: 0, y: 0, radius: 1, n: 4 }, 0)).toBe('slam');
    expect(eventCue({ type: 'bellUp', owner: 1 }, 1)).toBe('bell');
  });
  it('sounds the late ground: marks, serpents, fuses, bursts by kind, breaking props, map mechanics', () => {
    expect(eventCue({ type: 'maskMark', x: 0, y: 0 }, 0)).toBe('maskMark');
    expect(eventCue({ type: 'fuseLit', x: 0, y: 0 }, 0)).toBe('fuseLit');
    expect(eventCue({ type: 'serpent', x: 0, y: 0 }, 0)).toBe('serpent');
    expect(eventCue({ type: 'burst', kind: 'fuse', x: 0, y: 0, radius: 1 }, 0)).toBe('boom');
    expect(eventCue({ type: 'burst', kind: 'mask', x: 0, y: 0, radius: 1 }, 0)).toBe('slam');
    expect(eventCue({ type: 'burst', kind: 'gas', x: 0, y: 0, radius: 1 }, 0)).toBe('thump');
    expect(eventCue({ type: 'propBreak', kind: 'pillar', x: 0, y: 0 }, 0)).toBe('clang');
    expect(eventCue({ type: 'propBreak', kind: 'bubble', x: 0, y: 0 }, 0)).toBe('thump');
    expect(eventCue({ type: 'mapEvent', kind: 'altarDone', x: 0, y: 0 }, 0)).toBe('bell');
    expect(eventCue({ type: 'mapEvent', kind: 'soldiers', x: 0, y: 0 }, 0)).toBe('howl');
    expect(eventCue({ type: 'mapEvent', kind: 'altar', x: 0, y: 0 }, 0)).toBe('woodfish');
  });
  it("sounds each of the night bosses' blows", () => {
    expect(eventCue({ type: 'night', move: 'toll', x: 0, y: 0 }, 0)).toBe('nightToll');
    expect(eventCue({ type: 'night', move: 'drop', x: 0, y: 0 }, 0)).toBe('nightDrop');
    expect(eventCue({ type: 'night', move: 'spin', x: 0, y: 0 }, 0)).toBe('nightShell');
    expect(eventCue({ type: 'night', move: 'breath', x: 0, y: 0 }, 0)).toBe('bossCast');
    expect(eventCue({ type: 'night', move: 'ice', x: 0, y: 0 }, 0)).toBe('nightIce');
    expect(eventCue({ type: 'night', move: 'gale', x: 0, y: 0 }, 0)).toBe('nightGale');
    expect(eventCue({ type: 'night', move: 'play', x: 0, y: 0 }, 0)).toBe('nightPuppet');
    expect(eventCue({ type: 'night', move: 'leash', x: 0, y: 0 }, 0)).toBe('nightLeash');
    expect(eventCue({ type: 'night', move: 'quake', x: 0, y: 0 }, 0)).toBe('nightQuake');
    expect(eventCue({ type: 'night', move: 'rocks', x: 0, y: 0 }, 0)).toBe('boulder');
  });
  it("sounds the map bosses' act moves and the rock yaksha's throw", () => {
    expect(eventCue({ type: 'bossMove', move: 'leap', x: 0, y: 0 }, 0)).toBe('bossLeap');
    expect(eventCue({ type: 'bossMove', move: 'geyser', x: 0, y: 0 }, 0)).toBe('geyser');
    expect(eventCue({ type: 'bossMove', move: 'grave', x: 0, y: 0 }, 0)).toBe('grave');
    expect(eventCue({ type: 'boulder', x: 0, y: 0, tx: 1, ty: 1 }, 0)).toBe('boulder');
  });
});
