import { describe, expect, it } from 'vitest';
import { t } from '../../i18n';
import { installHeadless } from '../../testkit/headless';
import { textsIn } from '../../testkit/testShell';
import { keyName } from '../panels/controlNames';
import { EIGHT, KEY_HOLD, KEY_ORDER, dirKeys, eightAt, hintLine, litKey, tutorialHint, type HintStep } from './tutorialHint';

installHeadless();

describe('arrow key hint', () => {
  it('presses the keys round in turn, each for KEY_HOLD', () => {
    expect(litKey(0)).toBe('up');
    expect(litKey(KEY_HOLD * 1.5)).toBe('right');
    expect(litKey(KEY_HOLD * 3.2)).toBe('left');
    expect(litKey(KEY_HOLD * KEY_ORDER.length)).toBe('up');
    expect(litKey(-1)).toBe('up');
  });

  it('presses the key or two that walk the way the gather nudge points', () => {
    expect(dirKeys(0)).toEqual(['right']);
    expect(dirKeys(3)).toEqual(['down', 'left']);
    expect(dirKeys(6)).toEqual(['up']);
    expect(dirKeys(7)).toEqual(['up', 'right']);
  });
});

describe('touch move hint', () => {
  it('traces a sideways eight: through the middle twice a loop, out to both sides, up and down on each', () => {
    const at = (k: number) => eightAt(k * EIGHT.loop);
    expect(at(0).x).toBeCloseTo(0);
    expect(at(0.5).x).toBeCloseTo(0);
    expect(at(0.25).x).toBeCloseTo(EIGHT.w);
    expect(at(0.75).x).toBeCloseTo(-EIGHT.w);
    // each lobe goes out on one side of the middle line and back on the other
    for (const lobe of [0.125, 0.625]) {
      expect(at(lobe).y).toBeCloseTo(EIGHT.h);
      expect(at(lobe + 0.25).y).toBeCloseTo(-EIGHT.h);
    }
    expect(at(1).x).toBeCloseTo(at(0).x);
  });
});

describe('the hint while the keys cannot reach the game', () => {
  const KICK_KEY = t('tutorial.kickKey', { key: keyName('Space') });

  it.each<[HintStep, string, string]>([
    ['move', t('tutorial.hover'), t('tutorial.keys')],
    ['kick', t('tutorial.kickClick'), KICK_KEY],
  ])('asks for the mouse in the %s step and turns to the keys as they reach it, and back', (step, mouse, keys) => {
    let reach = false;
    const hint = tutorialHint(step, 2560, () => reach);
    expect(textsIn(hint.view)).toContain(mouse);
    expect(textsIn(hint.view)).not.toContain(keys);
    reach = true;
    hint.update(1);
    expect(textsIn(hint.view)).toContain(keys);
    expect(textsIn(hint.view)).not.toContain(mouse);
    reach = false;
    hint.update(2);
    expect(textsIn(hint.view)).toContain(mouse);
  });

  it('asks a touch screen for a tap, never a click', () => {
    expect(textsIn(tutorialHint('kick', 1080, null).view)).toEqual([t('tutorial.kickTap')]);
  });

  it('stays off the hero and his health bar on a wide screen', () => {
    // the hero stands at the middle of the 1440 units, his bar ends about 110 under it; the keys reach 348 over the line
    for (const step of ['move', 'gather'] as const) expect(1440 * hintLine(step, true) - 348).toBeGreaterThan(720 + 110);
  });
});
