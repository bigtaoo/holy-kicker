import { afterEach, describe, expect, it } from 'vitest';
import { t } from '../../i18n';
import { newSave, type SaveData } from '../../meta/save';
import { newStages, stageNumber, type StageTrack } from '../../meta/stages';
import { BALANCE } from '../../meta/balance';
import { setStagesLive } from '../../meta/stagesLive';
import { lobbyRig, reload, tapAt } from '../../testkit/lobbyRig';
import { clearedChapterOne, deviceWith, findTap, rawKeys, rigShell, tap, type ShellRig } from '../../testkit/testShell';
import { trialFoot } from './chapterCard';

/** The stage path on the lobby's chapter card, showing a save's stages behind the dev switch (meta/stagesLive.ts). */

afterEach(() => setStagesLive(false));

const play = (stage: string) => `${t('lobby.play')} ${stage}`;

/** A track with chapter 3's stages won with these stars, over whatever the chapter fields are worth. */
function third(...stars: number[]): StageTrack {
  const track = newStages();
  stars.forEach((s, i) => (track.stars[stageNumber(3, i + 1) - 1] = s));
  return track;
}

async function pathRig(patch: Partial<SaveData> = {}): Promise<ShellRig> {
  setStagesLive(true);
  return lobbyRig({ cleared: 2, chapter: 3, stars: [3, 3], stages: third(3, 2), ...patch });
}

/** The same on a tall phone, where the card has room for its foot's line (lobbyLayout.ts pathForm). */
async function tallRig(patch: Partial<SaveData>): Promise<ShellRig> {
  setStagesLive(true);
  const rig = await rigShell({ storage: deviceWith({ ...clearedChapterOne(), ...patch }) });
  rig.app.renderer.screen.height = Math.round(rig.app.renderer.screen.width * (20 / 9));
  await rig.shell.start();
  await rig.until(() => rig.shell.place() === 'lobby');
  await rig.tick(2);
  return rig;
}

/** Taps the stage or chest named `name` where it is drawn, so whatever covers it takes the tap instead. */
async function tapNode(rig: ShellRig, name: string): Promise<void> {
  tapAt(rig.app.stage, findTap(rig.app.stage, name)!);
  await rig.tick(3);
}

describe('the stage path card', () => {
  it('is not there without the switch', async () => {
    const rig = await lobbyRig();
    expect(findTap(rig.app.stage, 'stage_1')).toBeNull();
    expect(rig.texts()).toContain(t('lobby.play'));
  });

  it("names the season's trial on the hard track, where the star rule stood", async () => {
    const all = newStages().stars.map(() => 3);
    const best = newSave().best.map(() => BALANCE.waves);
    const save = { cleared: BALANCE.chapters, chapter: 1, best, stars: best.map(() => 3), stages: { ...newStages(), stars: all } };
    const hard = await tallRig({ ...save, hard: true });
    const line = trialFoot(hard.store.load())!;
    expect(line).not.toBeNull();
    const rule = t('lobby.starRule', { n: BALANCE.stars.lowest });
    expect(hard.texts()).toContain(line);
    expect(hard.texts()).not.toContain(rule);
    const normal = await tallRig(save);
    expect(normal.texts()).toContain(rule);
    expect(normal.texts()).not.toContain(line);
  });

  it('picks the next stage at first and another open one on a tap', async () => {
    const rig = await pathRig();
    expect(rig.texts()).toContain(play('3-3'));
    expect(rig.texts()).toContain('5 / 15');
    expect(rawKeys(rig.texts())).toEqual([]);
    await tapNode(rig, 'stage_1');
    expect(rig.texts()).toContain(play('3-1'));
    expect(rig.faults).toEqual([]);
  });

  it('says what opens a locked stage and keeps the pick', async () => {
    const rig = await pathRig();
    await tapNode(rig, 'stage_5');
    expect(rig.texts()).toContain(t('lobby.stageLocked', { stage: '3-4' }));
    expect(rig.texts()).toContain(play('3-3'));
  });

  it('opens a waiting chest by a tap of its own, once', async () => {
    const rig = await pathRig();
    const before = rig.store.load().copper;
    await tapNode(rig, 'stage_chest_2');
    expect(rig.store.load().copper).toBeGreaterThan(before);
    expect(rig.store.load().stages.claimed[2]).toBe(0b10);
    const again = await reload(rig);
    expect(findTap(again.app.stage, 'stage_chest_2')).toBeNull();
    expect(findTap(again.app.stage, 'stage_chest_1')).not.toBeNull();
    expect(again.texts()).toContain(play('3-3'));
    // a chest not earned yet takes no taps
    expect(findTap(again.app.stage, 'stage_chest_4')).toBeNull();
  });

  it('names the stages of a finished chapter and of hard mode', async () => {
    const won = { cleared: 3, stars: [3, 3, 1], stages: third(3, 1, 2, 3, 3) };
    const done = await pathRig(won);
    // the first stage with stars left to win
    expect(done.texts()).toContain(play('3-2'));
    expect(done.texts()).toContain('12 / 15');
    // twelve stars open its hard mode, whose stages are not begun
    const hard = await pathRig({ ...won, hard: true });
    expect(hard.texts()).toContain(play('H3-1'));
    expect(hard.texts()).toContain('0 / 15');
  });

  it('starts over with the chapter beside it', async () => {
    const rig = await pathRig({ stars: [3, 2] });
    await tapNode(rig, 'stage_1');
    tap(findTap(rig.app.stage, '‹')!);
    await rig.tick(3);
    expect(rig.texts()).toContain(play('2-1'));
  });
});
