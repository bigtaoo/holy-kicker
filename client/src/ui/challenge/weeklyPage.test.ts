import { describe, expect, it } from 'vitest';
import { STAGES, STAGE_WEEKLIES, WEEKLY_STAGE, type Challenge } from '@hk/protocol';
import { weeklyOf } from '../../../../server/src/challenge';
import { ENGINE_VERSION } from '../../engineVersion';
import { t } from '../../i18n';
import { inviteCode } from '../../meta/invite';
import { clockTenths } from '../hud/clearTime';
import { chapterName } from '../../i18n/chapterName';
import { weeklyLink } from '../shell/run/runShare';
import { inviteLine, placeLine, stageRule, sutraLine } from './weeklyPage';

// The weekly as a stage in words (docs/yard-design.md section 9): what it plays, and a friend's dare, which
// races the clock once the friend cleared it.

const NOW = Date.parse('2026-12-26T09:30:00Z');
const staged = weeklyOf(NOW, ENGINE_VERSION, true);
const open = weeklyOf(NOW, ENGINE_VERSION, false);
const { waves } = STAGES;
const friend = (cleared: number, time: number | null) => ({ week: staged.id, waves: cleared, time });
const mine = (best: number, time: number | null, challenge: Challenge = staged) => ({ best, time, challenge });

describe('the weekly as a stage', () => {
  it('says its stage, yards and waves; an open field says none', () => {
    const chapter = staged.loadout!.chapter;
    expect(stageRule(staged, chapter)).toEqual([
      t('challenge.stageRule', { stage: `${chapter}-${WEEKLY_STAGE}`, yards: STAGES.yards, waves }),
    ]);
    expect(stageRule(open, chapter)).toEqual([]);
  });

  it('names every spell and passive a week starts with', () => {
    for (const loadout of STAGE_WEEKLIES) {
      const line = sutraLine({ ...staged, loadout });
      expect(line.split(' · ')).toHaveLength(loadout.sutras.length);
      expect(line).not.toMatch(/\.name/); // t() hands an unknown key back as it is
      expect(line).toContain(t('passive.focus.name'));
    }
  });

  it("heads its board with the stage; an open field's with the chapter", () => {
    const chapter = staged.loadout!.chapter;
    const name = chapterName(chapter);
    expect(placeLine(staged, chapter)).toBe(`${t('results.stage', { n: `${chapter}-${WEEKLY_STAGE}` })} · ${name}`);
    expect(placeLine(open, chapter)).toBe(t('lobby.chapterTitle', { n: chapter, name }));
  });

  it("races a friend's clear against the clock", () => {
    const [f, slow, fast] = [3000, 3100, 2900].map(clockTenths);
    expect(inviteLine(friend(waves, 3000), mine(0, null))).toBe(t('weekly.friendTime', { time: f }));
    expect(inviteLine(friend(waves, 3000), mine(9, null))).toBe(t('weekly.friendVs', { friend: f, you: t('board.wave', { wave: 10 }) }));
    expect(inviteLine(friend(waves, 3000), mine(waves, 3100))).toBe(t('weekly.friendVs', { friend: f, you: slow }));
    expect(inviteLine(friend(waves, 3000), mine(waves, 2900))).toBe(t('weekly.friendBeaten', { friend: f, you: fast }));
    // a friend who fell, and any on an open field, is still raced by waves
    expect(inviteLine(friend(8, null), mine(0, null))).toBe(inviteLine(friend(8, null), mine(0, null, open)));
  });

  it("dares a friend with the week's fastest clear, or the wave before there is one", () => {
    const platform = { inviteLink: (code: string) => `https://game.test/?w=${code}` };
    const run = (best: number, now: number, beforeTime: number | null) => ({ weekly: { before: best, id: staged.id, beforeTime },
      waves: now, last: waves, stage: { name: '2-5', cleared: 4, yards: 5 } });
    const code = (cleared: number, time: number | null) => platform.inviteLink(inviteCode(friend(cleared, time)));
    expect(weeklyLink(platform, run(0, 6, null), false, 900)).toEqual({ url: code(6, null), wave: 7 });
    expect(weeklyLink(platform, run(6, waves, null), true, 3000)).toMatchObject({ url: code(waves, 3000), time: 3000 });
    expect(weeklyLink(platform, run(waves, waves, 2800), true, 3000)).toMatchObject({ url: code(waves, 2800), time: 2800 });
    expect(weeklyLink(platform, run(waves, 5, 2800), false, 900)).toMatchObject({ url: code(waves, 2800), time: 2800 });
  });
});
