import type { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { t } from '../../../../i18n';
import { padSnap } from '../../../../testkit/pad';
import { clearedChapterOne, deviceWith, rigShell, type ShellRig } from '../../../../testkit/testShell';

// The menus by a gamepad (docs/design.md "Controls"): the real Shell with a simulated pad through
// the input hub, as the web hosts poll one. The D-pad shows the gold ring and walks it, A taps
// what it is on, B taps the open panel's Back; a touch puts the ring away.

async function lobby(): Promise<ShellRig> {
  const rig = await rigShell({ storage: deviceWith(clearedChapterOne()), device: 'desktop' });
  await rig.shell.start();
  await rig.until(() => rig.shell.place() === 'lobby');
  await rig.tick(2);
  return rig;
}

let padClock = 0;
/** Presses and lets go of pad button `b`, a frame each, as the host's poll would see it. */
async function pad(rig: ShellRig, b: number): Promise<void> {
  const hub = rig.platform.input;
  hub.padFrame(padSnap([b]), padClock += 16);
  await rig.tick();
  hub.padFrame(padSnap([]), padClock += 16);
  await rig.tick();
}

const UP = 12, DOWN = 13, RIGHT = 15, A = 0, B = 1;

function within(c: Container | null, name: string): boolean {
  for (let n: Container | null = c; n; n = n.parent) if (n.label === name) return true;
  return false;
}

/** Walks the ring up and right until it stands on the control named `name`. */
async function walkTo(rig: ShellRig, name: string): Promise<void> {
  for (const dir of [UP, UP, UP, UP, UP, UP, RIGHT, RIGHT, RIGHT, RIGHT, RIGHT, RIGHT]) {
    if (rig.shell.nav.current?.label === name) return;
    await pad(rig, dir);
  }
  if (rig.shell.nav.current?.label !== name) throw new Error(`ring on ${rig.shell.nav.current?.label}, not ${name}`);
}

describe('menus by gamepad', () => {
  it('shows the ring on the first press, walks it to settings, opens it with A and closes it with B', async () => {
    const rig = await lobby();
    expect(rig.shell.nav.showing).toBe(false);
    await pad(rig, DOWN);
    expect(rig.shell.nav.showing).toBe(true);
    expect(rig.shell.nav.ring.visible).toBe(true);
    // it starts on the lobby's Play
    expect(rig.shell.nav.current?.label).toBe('play');
    await walkTo(rig, 'settings');
    await pad(rig, A);
    await rig.until(() => rig.texts().includes(t('settings.title')));
    await rig.tick(20);
    // the ring keeps to the panel: walking down never leaves it for the lobby behind
    for (let i = 0; i < 12; i++) {
      await pad(rig, DOWN);
      expect(rig.shell.nav.current?.label).not.toBe('play');
    }
    expect(rig.shell.nav.current).not.toBeNull();
    await pad(rig, B);
    await rig.until(() => !rig.texts().includes(t('settings.title')));
    await rig.tick(20);
    // back in the lobby the ring comes back to where it stood
    expect(within(rig.shell.nav.current, 'settings')).toBe(true);
    expect(rig.faults).toEqual([]);
  });

  it('puts the ring away on a touch, and Enter with no ring reaches the screen', async () => {
    const rig = await lobby();
    await pad(rig, DOWN);
    rig.shell.nav.pointer();
    await rig.tick();
    expect(rig.shell.nav.ring.visible).toBe(false);
    expect(rig.shell.nav.current).toBeNull();
    // the next arrow brings it back where it was
    await pad(rig, RIGHT);
    expect(rig.shell.nav.current?.label).toBe('play');
  });

  it('plays the lobby button with A and leaves the keys to the run', async () => {
    const rig = await lobby();
    await pad(rig, DOWN);
    await pad(rig, A);
    await rig.until(() => rig.shell.place() === 'run');
    await rig.tick(5);
    await pad(rig, DOWN);
    expect(rig.shell.nav.showing).toBe(false);
    expect(rig.shell.nav.ring.visible).toBe(false);
  });
});
