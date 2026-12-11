import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Container, Graphics } from 'pixi.js';
import { setMotionInstant } from './policy';
import { PANEL_CLOSE, PANEL_FROM } from '../lobby/lobbyMotionTiming';
import { fadeAway, popIn } from './panelMotion';
import { onUiSound, type UiCue } from '../widgets/uiSound';
import { renderOnce } from '../../testkit/double';

// A panel that is not rebuilt (the language picker) opens and closes timed by its own node.

let clock = 0;
let cues: UiCue[] = [];

function frame(root: Container, s: number): void {
  clock += s * 1000;
  renderOnce(root);
}

function picker(): Container {
  const root = new Container();
  root.addChild(new Graphics().rect(0, 0, 1080, 1920).fill(0));
  root.addChild(new Container()).position.set(540, 960);
  return root;
}

describe('panel motion', () => {
  beforeEach(() => {
    clock = 0;
    cues = [];
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    setMotionInstant(false);
    onUiSound((c) => cues.push(c));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    setMotionInstant(null);
    onUiSound(() => {});
  });

  it('pops a panel in over a fading backdrop and fades it away before destroying it', () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const root = popIn(picker(), 1080, 1920);
    const [back, box] = root.children;
    expect(cues).toEqual(['uiOpen']);
    expect(back.alpha).toBe(0);
    expect(box.scale.x).toBeCloseTo(PANEL_FROM);
    for (let i = 0; i < 10; i++) frame(root, 0.05);
    expect(back.alpha).toBe(1);
    expect(box.scale.x).toBeCloseTo(1);
    expect(box.position.x).toBeCloseTo(540);

    fadeAway(root);
    expect(cues).toEqual(['uiOpen', 'uiClose']);
    expect(root.eventMode).toBe('none');
    frame(root, PANEL_CLOSE / 2);
    expect(root.alpha).toBeGreaterThan(0);
    expect(root.alpha).toBeLessThan(1);
    frame(root, PANEL_CLOSE);
    vi.runAllTimers();
    expect(root.destroyed).toBe(true);
  });

  it('opens and closes at once when motion is off', () => {
    setMotionInstant(true);
    const root = popIn(picker(), 1080, 1920);
    expect(root.children[0].alpha).toBe(1);
    expect(root.children[1].scale.x).toBe(1);
    fadeAway(root);
    expect(root.destroyed).toBe(true);
    expect(cues).toEqual(['uiOpen', 'uiClose']);
  });
});
