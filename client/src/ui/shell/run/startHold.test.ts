import { describe, expect, it } from 'vitest';
import { DragStick } from '../../../game/dragStick';
import { fakePlatform } from '../../../testkit/fakePlatform';
import { startReach } from './startHold';

describe('what a run waits for before it plays', () => {
  it('never waits on a phone whose host leaves the game uncovered, nor on a desktop the keys always reach', () => {
    expect(startReach(fakePlatform(), new DragStick(), false)).toBeNull();
    expect(startReach(fakePlatform({ covered: true }), new DragStick(), true)).toBeNull();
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
  });
});
