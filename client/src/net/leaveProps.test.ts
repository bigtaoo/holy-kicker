import { createState, DEFAULT_RUN, newPlayer, newVariety, SOURCES, type Source } from '@hk/engine';
import { RUN_BUILD } from '@hk/protocol';
import { describe, expect, it } from 'vitest';
import { runBuild, runLeave, tallyLine } from './leaveProps';

describe('runLeave', () => {
  it('says how far into the run the player got, with the tutorial step on a first run', () => {
    const s = createState({ ...DEFAULT_RUN, waves: 50 });
    s.players.push(newPlayer(0, 0, 0));
    s.wave = 3;
    s.players[0].level = 4;
    expect(runLeave(s, 1, 120, null)).toEqual({ chapter: 1, wave: 3, level: 4, kills: 120, card: false });
    expect(runLeave(s, 1, 0, 'move')).toMatchObject({ tutorial: 'move' });
  });

  it('adds whether the game had the keys, saw any input and a hovering mouse, on the first run only', () => {
    const s = createState({ ...DEFAULT_RUN, waves: 50 });
    s.players.push(newPlayer(0, 0, 0));
    const seen = { focus: false, input: true, hover: true };
    expect(runLeave(s, 1, 9, 'move', seen)).toMatchObject({ tutorial: 'move', focus: false, input: true, hover: true });
    expect(runLeave(s, 1, 9, null, seen)).not.toHaveProperty('focus');
    expect(runLeave(s, 1, 9, 'move')).not.toHaveProperty('input');
  });

  it('writes the final build and the kiting signal for run_end', () => {
    const s = createState({ ...DEFAULT_RUN, waves: 50 });
    s.players.push(newPlayer(0, 0, 0));
    const p = s.players[0];
    p.spells.push({ id: 'palm', level: 5, cd: 0, evolved: true }, { id: 'bolt', level: 2, cd: 0, evolved: false });
    p.passives.push({ id: 'eye', level: 3 });
    Object.assign(p, { relic: 4, live: 300, moved: 240, travel: 90_000_000 });
    const props = runBuild(s, 300);
    expect(props).toEqual({
      spells: 'palm5+,bolt2',
      passives: 'eye3',
      // palm and eye are both light: its first tier; bolt's thunder alone lights nothing
      tags: 'light2',
      relicLv: 4,
      awakened: false,
      moving: 80,
      travel: 300,
      dealt: '',
      felled: '',
      rerolls: 0,
      adRerolls: 0,
      bans: 0,
      skips: 0,
    });
    expect(
      RUN_BUILD.spells.test(props.spells as string) && RUN_BUILD.passives.test(props.passives as string) &&
        RUN_BUILD.tags.test(props.tags as string),
    ).toBe(true);
    expect(runBuild(s, 0)).not.toHaveProperty('travel');
  });

  it('adds the wayside sites, curses and affixed elites of a run with variety', () => {
    const s = createState({ ...DEFAULT_RUN, waves: 50 });
    s.players.push(newPlayer(0, 0, 0));
    expect(runBuild(s, 0)).not.toHaveProperty('sites');
    s.variety = { ...newVariety(), met: 3, opened: 2, affixes: 4, curses: [{ id: 'iron', wave: 12 }] };
    expect(runBuild(s, 0)).toMatchObject({ sites: 3, opened: 2, curses: 1, affixes: 4 });
  });
});

describe('tallyLine', () => {
  const at = (src: string) => SOURCES.indexOf(src as Source);

  it('writes the sources with any, most first, as shares or counts', () => {
    const t = SOURCES.map(() => 0);
    t[at('relic')] = 300;
    t[at('palm')] = 600;
    t[at('bolt')] = 100;
    expect(tallyLine(t, true)).toBe('palm60,relic30,bolt10');
    expect(tallyLine(t, false)).toBe('palm600,relic300,bolt100');
    expect(RUN_BUILD.tally.test(tallyLine(t, true))).toBe(true);
    expect(tallyLine(SOURCES.map(() => 0), true)).toBe('');
  });

  it('stops before the protocol limit', () => {
    const line = tallyLine(SOURCES.map((_, i) => 1_000_000 + i), false);
    expect(line.length).toBeLessThanOrEqual(64);
    expect(RUN_BUILD.tally.test(line)).toBe(true);
  });
});
