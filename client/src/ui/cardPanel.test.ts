import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Container, Graphics } from 'pixi.js';
import { LIFT_Y } from './cardFocus';
import { cardPanel } from './cardPanel';
import type { CardText } from './cardText';
import { setMotionInstant } from './motion/policy';
import { installHeadless } from '../testkit/headless';

installHeadless();

let clock = 0;

const FRAME = { scale: 1, x: 0, y: 0, w: 1080, h: 1920 };

function text(name: string): CardText {
  return { kind: 'spell', name, tag: 'New!', fresh: true, lines: ['A line'], icon: null, pairs: [] };
}

/** The panel's card bodies (the nodes that take the taps), in order. */
function bodies(view: Container): Container[] {
  const out: Container[] = [];
  const walk = (n: Container) => {
    if (n.cursor === 'pointer') out.push(n);
    else for (const c of n.children) walk(c as Container);
  };
  walk(view);
  return out;
}

/** Draws every card's lift at 60 frames a second for `s` seconds of the fake clock. */
function frames(lifts: Container[], s: number): void {
  for (let i = 0; i < Math.round(s * 60); i++) {
    clock += 1000 / 60;
    for (const l of lifts) (l.onRender as unknown as (() => void) | null)?.();
  }
}

describe('the level-up card panel', () => {
  beforeEach(() => {
    clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    setMotionInstant(false);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    setMotionInstant(null);
  });

  it('keeps the card taken where it stands when the mouse passes over another during the pick', () => {
    const keys = { focus: 0 };
    const panel = cardPanel(FRAME, 'Level up', [text('A'), text('B'), text('C')], new Map(), () => {}, keys);
    panel.update(10);
    const cards = bodies(panel.view);
    const lifts = cards.map((b) => b.parent!);
    frames(lifts, 1);
    expect(lifts[0].y).toBeCloseTo(-LIFT_Y, 1);
    panel.pick(0);
    cards[1].emit('pointerover', {} as never);
    frames(lifts, 1);
    expect(lifts[0].y).toBeCloseTo(-LIFT_Y, 1);
    expect(lifts[1].y).toBe(0);
    expect(keys.focus).toBe(1);
  });

  it('takes taps on the paper slip only, not on the shadow under it', () => {
    const panel = cardPanel(FRAME, 'Level up', [text('A')], new Map(), () => {});
    const card = bodies(panel.view)[0];
    // the shadow sits under the slip and takes no events, so the card's hit test never reaches it
    const [shadow, slip] = card.children as Graphics[];
    expect(shadow.eventMode).toBe('none');
    const foot = slip.getLocalBounds().maxY;
    expect(shadow.getLocalBounds().maxY).toBeGreaterThan(foot);
    expect(slip.containsPoint({ x: 0, y: foot + 6 })).toBe(false);
    expect(slip.containsPoint({ x: 0, y: foot - 6 })).toBe(true);
  });

  it("puts the icon's flight start where the card's pop scale draws it", () => {
    const panel = cardPanel(FRAME, 'Level up', [text('A')], new Map(), () => {});
    panel.update(10);
    const c = bodies(panel.view)[0].parent!.parent!;
    const rest = panel.iconSpot(0)!;
    c.scale.set(1.1);
    const popped = panel.iconSpot(0)!;
    expect(popped.size).toBeCloseTo(rest.size * 1.1);
    expect(popped.x - c.x).toBeCloseTo((rest.x - c.x) * 1.1);
  });
});
