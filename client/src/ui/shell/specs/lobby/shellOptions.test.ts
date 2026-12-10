import { afterEach, describe, expect, it } from 'vitest';
import { t } from '../../../../i18n';
import { padSnap } from '../../../../testkit/pad';
import { clearedChapterOne, deviceWith, findTap, rigShell, tap, tapNamed, tapWhenUp, type ShellRig } from '../../../../testkit/testShell';
import { reducedMotion, setMotionChoice } from '../../../layout/media';
import { setVision, vision } from '../../../layout/vision';

// The settings' pages behind the entry grid (docs/design.md "Controls", "Accessibility",
// "Credits"): the real Shell, the choices going to the save and into force, a binding taken from
// the next key or pad button, the credits turned page by page.

async function settings(): Promise<ShellRig> {
  const rig = await rigShell({ storage: deviceWith(clearedChapterOne()), device: 'desktop' });
  await rig.shell.start();
  await rig.until(() => rig.shell.place() === 'lobby');
  await tapNamed(rig, 'settings');
  await rig.until(() => rig.texts().includes(t('settings.title')));
  return rig;
}

async function press(rig: ShellRig, label: string): Promise<void> {
  const c = findTap(rig.app.stage, label);
  if (!c) throw new Error(`no "${label}" on screen: ${JSON.stringify(rig.texts())}`);
  tap(c);
  await rig.tick(3);
}

const DUALSENSE = 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
/** A PlayStation pad's frame with the `down` buttons pressed. */
const ps = (down: number[]) => ({ ...padSnap(down), id: DUALSENSE });

afterEach(() => {
  setVision('normal');
  setMotionChoice('system');
});

describe('settings pages', () => {
  it('the accessibility page keeps the colour vision and the motion in the save and puts them in force', async () => {
    const rig = await settings();
    await tapWhenUp(rig, 'options.access');
    await rig.until(() => rig.texts().includes(t('access.title')));
    // no touch screen here: no joystick or hand rows
    expect(rig.texts()).not.toContain(t('access.stick'));
    await press(rig, t('access.redGreen'));
    expect(rig.store.load().prefs.vision).toBe('redGreen');
    expect(vision()).toBe('redGreen');
    await press(rig, t('access.on'));
    expect(rig.store.load().prefs.motion).toBe('reduce');
    expect(reducedMotion()).toBe(true);
    await press(rig, t('access.off'));
    expect(reducedMotion()).toBe(false);
    expect(rig.store.load().prefs.at).toBeGreaterThan(0);
    await press(rig, 'back');
    await rig.until(() => rig.texts().includes(t('settings.title')));
    expect(rig.faults).toEqual([]);
  });

  it('a key binding comes from the next key; one taken from another action swaps, and Escape gives up', async () => {
    const rig = await settings();
    const hub = rig.platform.input;
    await tapWhenUp(rig, 'options.controls');
    await rig.until(() => rig.texts().includes(t('controls.title')));
    await press(rig, 'bind:pause:0');
    expect(rig.texts()).toContain(t('controls.pressKey', { cancel: t('common.keyEsc') }));
    hub.keyDown('KeyO', false);
    await rig.tick(2);
    expect(rig.store.load().prefs.keys.pause).toEqual(['KeyO']);
    expect(rig.texts()).toContain('O');

    // W belongs to "Move up": pause takes it, and up takes pause's O
    await press(rig, 'bind:pause:0');
    hub.keyDown('KeyW', false);
    await rig.tick(2);
    const keys = rig.store.load().prefs.keys;
    expect(keys.pause).toEqual(['KeyW']);
    expect(keys.up).toEqual(['KeyO', 'ArrowUp']);

    await press(rig, 'bind:ok:1');
    hub.keyDown('Escape', false);
    await rig.tick(2);
    expect(rig.store.load().prefs.keys.ok).toBeUndefined();
    expect(hub.waiting).toBe(false);

    await press(rig, 'reset');
    expect(rig.store.load().prefs.keys).toEqual({});
    // the binding is in force: P pauses again by its own name
    expect(hub.keyBinds.pause).toEqual(['KeyP']);
    expect(rig.faults).toEqual([]);
  });

  it('a pad binding comes from the next button, B gives up, and closing the page stops waiting', async () => {
    const rig = await settings();
    const hub = rig.platform.input;
    // a button nothing in the lobby uses marks the pad as used
    hub.padFrame(ps([3]), 1);
    hub.padFrame(ps([]), 2);
    await tapWhenUp(rig, 'options.controls');
    await rig.until(() => rig.texts().includes(t('controls.title')));
    // a pad was used: its tab is the first shown, with the PlayStation shapes
    await rig.until(() => rig.texts().includes('✕'));
    expect(findTap(rig.app.stage, 'bind:kick:0')).not.toBeNull(); // the Holy Kick has its row
    await press(rig, 'bind:pause:1');
    hub.padFrame(ps([3]), 20);
    hub.padFrame(ps([]), 40);
    await rig.tick(2);
    expect(rig.store.load().prefs.pad.pause).toEqual([9, 3]);
    expect(rig.texts()).toContain('△');

    await press(rig, 'bind:ok:0');
    hub.padFrame(ps([1]), 60);
    hub.padFrame(ps([]), 80);
    await rig.tick(2);
    expect(rig.store.load().prefs.pad.ok).toBeUndefined();

    await press(rig, 'bind:ok:0');
    expect(hub.waiting).toBe(true);
    await press(rig, 'back');
    expect(hub.waiting).toBe(false);
    expect(rig.faults).toEqual([]);
  });

  it('the credits turn page by page and come round again', async () => {
    const rig = await settings();
    await tapWhenUp(rig, 'options.credits');
    await rig.until(() => rig.texts().includes(t('credits.title')));
    expect(rig.texts()).toContain('gamestao');
    const first = rig.texts().find((s) => /^1\/\d+$/.test(s))!;
    const total = Number(first.split('/')[1]);
    expect(total).toBeGreaterThan(1);
    for (let i = 0; i < total; i++) await press(rig, 'next');
    expect(rig.texts()).toContain(first);
    await press(rig, 'prev');
    expect(rig.texts()).toContain(`${total}/${total}`);
    expect(rig.faults).toEqual([]);
  });
});
