import { Container, Text } from 'pixi.js';
import { afterEach, describe, expect, it } from 'vitest';
import { setMotionInstant } from '../motion/policy';
import { countAt, riseAt, STEP, stepAt, StepReveal } from './stepReveal';
import { onUiSound, type UiCue } from '../widgets/uiSound';

afterEach(() => {
  setMotionInstant(true);
  onUiSound(() => {});
});

describe('step timing', () => {
  it('starts the lines one after another, all within the cap', () => {
    expect(stepAt(0)).toBe(0);
    expect(stepAt(2)).toBeCloseTo(2 * STEP.gap);
    expect(stepAt(40)).toBe(STEP.cap);
  });

  it('rises a line in from 0 to 1 and counts a total up to it', () => {
    expect(riseAt(0, 0.1)).toBe(0);
    expect(riseAt(0.1 + STEP.fade / 2, 0.1)).toBeGreaterThan(0.5);
    expect(riseAt(5, 0.1)).toBe(1);
    expect(countAt(0, 0.2, 300)).toBe(0);
    expect(countAt(0.2 + STEP.count / 2, 0.2, 300)).toBeGreaterThan(150);
    expect(countAt(5, 0.2, 300)).toBe(300);
  });
});

describe('StepReveal', () => {
  const build = () => {
    const r = new StepReveal();
    const a = new Container();
    a.y = 100;
    const badge = new Container();
    const text = new Text({ text: '+90' });
    r.rise(a, 0);
    const at = r.rise(badge, 3);
    r.stamp(badge, at + 0.2);
    r.count(text, 90, at);
    return { r, a, badge, text };
  };

  it('plays it out over time with its sounds, and ends where a skip lands', () => {
    setMotionInstant(false);
    const cues: UiCue[] = [];
    onUiSound((c) => cues.push(c));
    const { r, a, badge, text } = build();
    r.show();
    expect(a.alpha).toBe(0);
    expect(a.y).toBe(100 + STEP.rise);
    expect(badge.alpha).toBe(0);
    for (let i = 0; i < 90; i++) r.update(1 / 60);
    expect(a.alpha).toBe(1);
    expect(a.y).toBe(100);
    expect(badge.scale.x).toBe(1);
    expect(text.text).toBe('+90');
    expect(cues.sort()).toEqual(['coin', 'stamp']);
    expect(r.end).toBeLessThan(1.5);
  });

  it('a skip shows the end at once and in silence; ?still never moves', () => {
    setMotionInstant(false);
    const cues: UiCue[] = [];
    onUiSound((c) => cues.push(c));
    const { r, a, text } = build();
    r.skip();
    r.update(1 / 60);
    expect(a.alpha).toBe(1);
    expect(text.text).toBe('+90');
    expect(cues).toEqual([]);
    setMotionInstant(true);
    const still = build();
    still.r.show();
    expect(still.a.alpha).toBe(1);
    expect(still.text.text).toBe('+90');
  });

  it('a line still faint takes no taps, the count waits unseen, and a key knows when it is done', () => {
    setMotionInstant(false);
    const { r, text } = build();
    const button = new Container();
    button.eventMode = 'static';
    const off = new Container();
    off.eventMode = 'none';
    r.rise(button, 1);
    r.rise(off, 1);
    r.show();
    expect(button.eventMode).toBe('none');
    expect(text.visible).toBe(false);
    expect(r.done).toBe(false);
    r.update(stepAt(1) + STEP.fade);
    expect(button.eventMode).toBe('static');
    expect(off.eventMode).toBe('none');
    r.skip();
    expect(text.visible).toBe(true);
    expect(r.done).toBe(true);
    setMotionInstant(true);
    expect(build().r.done).toBe(true);
  });

  it('a relayout keeps the age: the rebuilt views show the same moment', () => {
    setMotionInstant(false);
    const { r } = build();
    r.update(0.1);
    r.reset();
    const again = new Container();
    r.rise(again, 0);
    r.show();
    expect(again.alpha).toBeCloseTo(riseAt(0.1, 0));
  });
});
