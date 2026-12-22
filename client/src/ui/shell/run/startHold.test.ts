import { describe, expect, it } from 'vitest';
import { DragStick } from '../../../game/dragStick';
import { HoverPointer } from '../../../game/hoverSteer';
import { fakePlatform } from '../../../testkit/fakePlatform';
import { startReach } from './startHold';

describe('what a run waits for before it plays', () => {
  it('never waits on a phone whose host leaves the game uncovered, nor on a desktop the keys always reach', () => {
    expect(startReach(fakePlatform(), new DragStick(), false)).toBeNull();
    expect(startReach(fakePlatform(), new DragStick(), true)).toBeNull();
  });

  it('counts only a finger put down since the run began, on the loading screen before it not', () => {
    const stick = new DragStick();
    stick.down(1, 10, 10);
    stick.up(1);
    const reach = startReach(fakePlatform({ covered: true }), stick, false)!;
    expect(reach()).toBe(false);
    stick.down(2, 10, 10);
    expect(reach()).toBe(true);
  });

  it("takes a tap on the kick's ring, a key or a pad for the player too", () => {
    const stick = new DragStick();
    stick.kickAt = () => ({ x: 10, y: 10, r: 20 });
    const tapped = startReach(fakePlatform({ covered: true }), stick, false)!;
    stick.down(1, 10, 10);
    expect(stick.presses).toBe(0);
    expect(tapped()).toBe(true);
    const platform = fakePlatform({ covered: true });
    const keyed = startReach(platform, new DragStick(), false)!;
    expect(keyed()).toBe(false);
    platform.press('KeyD');
    expect(keyed()).toBe(true);
    // one pressed before the run began does not count, a pad's stick does
    const padded = startReach(platform, new DragStick(), false)!;
    expect(padded()).toBe(false);
    platform.input.padFrame({ id: 'pad', axes: [1, 0], buttons: [] }, 0);
    expect(padded()).toBe(true);
  });

  it('takes the focus alone for the player on a desktop, but not under a portal that covers the game', () => {
    const keysReach = () => true;
    expect(startReach(fakePlatform({ keysReach }), new DragStick(), true)!()).toBe(true);
    const hover = new HoverPointer();
    // over the loading screen, before the portal's page went up
    hover.move(5, 5);
    const platform = fakePlatform({ keysReach, covered: true, hover });
    const byMouse = startReach(platform, new DragStick(), true)!;
    expect(byMouse()).toBe(false);
    hover.move(6, 5);
    expect(byMouse()).toBe(true);
    const stick = new DragStick();
    const byClick = startReach(platform, stick, true)!;
    const byKey = startReach(platform, new DragStick(), true)!;
    expect(byClick() || byKey()).toBe(false);
    stick.down(1, 10, 10);
    expect([byClick(), byKey()]).toEqual([true, false]);
    platform.press('KeyD');
    expect(byKey()).toBe(true);
  });

  it("asks a covered desktop again after a revive's ad took the keys, until they or the mouse are back", () => {
    let focus = true;
    const hover = new HoverPointer();
    const reach = startReach(fakePlatform({ keysReach: () => focus, covered: true, hover }), new DragStick(), true)!;
    hover.move(5, 5);
    expect(reach()).toBe(true);
    focus = false;
    hover.leave();
    expect(reach()).toBe(false);
    hover.move(6, 5);
    expect(reach()).toBe(true);
  });
});
