import { afterEach, describe, expect, it } from 'vitest';
import { t } from '../../i18n';
import type { SaveData } from '../../meta/save';
import { lobbyRig, tapAt } from '../../testkit/lobbyRig';
import { findTap, rawKeys, tap, type ShellRig } from '../../testkit/testShell';
import { setPathDemo } from './pathDemo';

/** The stage path on the lobby's chapter card, driven through the dev switch that shows it (pathDemo.ts). */

afterEach(() => setPathDemo(null));

const play = (stage: string) => `${t('lobby.play')} ${stage}`;

async function pathRig(kind: string, patch: Partial<SaveData> = {}): Promise<ShellRig> {
  setPathDemo(kind);
  return lobbyRig({ cleared: 3, chapter: 3, stars: [3, 3, 1], ...patch });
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

  it('picks the next stage at first and another open one on a tap', async () => {
    const rig = await pathRig('half');
    expect(rig.texts()).toContain(play('3-3'));
    expect(rig.texts()).toContain('5 / 15');
    expect(rawKeys(rig.texts())).toEqual([]);
    await tapNode(rig, 'stage_1');
    expect(rig.texts()).toContain(play('3-1'));
    expect(rig.faults).toEqual([]);
  });

  it('says what opens a locked stage and keeps the pick', async () => {
    const rig = await pathRig('half');
    await tapNode(rig, 'stage_5');
    expect(rig.texts()).toContain(t('lobby.stageLocked', { stage: '3-4' }));
    expect(rig.texts()).toContain(play('3-3'));
  });

  it('opens a waiting chest by a tap of its own', async () => {
    const rig = await pathRig('half');
    await tapNode(rig, 'stage_chest_2');
    expect(findTap(rig.app.stage, 'stage_chest_2')).toBeNull();
    expect(rig.texts()).toContain(play('3-3'));
    // a chest not earned yet takes no taps
    expect(findTap(rig.app.stage, 'stage_chest_4')).toBeNull();
  });

  it('names the stages of a finished chapter and of hard mode', async () => {
    const done = await pathRig('done');
    // the first stage with stars left to win
    expect(done.texts()).toContain(play('3-2'));
    expect(done.texts()).toContain('11 / 15');
    const hard = await pathRig('hard');
    expect(hard.texts()).toContain(play('H3-5'));
  });

  it('starts over with the chapter beside it', async () => {
    const rig = await pathRig('new');
    expect(rig.texts()).toContain(play('3-1'));
    tap(findTap(rig.app.stage, '‹')!);
    await rig.tick(3);
    expect(rig.texts()).toContain(play('2-1'));
  });
});
