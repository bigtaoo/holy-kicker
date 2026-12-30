import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Container, Graphics, Text } from 'pixi.js';
import { LIFT_Y } from './cardFocus';
import { cardPanel } from './cardPanel';
import type { CardText } from './cardText';
import { setMotionInstant } from '../motion/policy';
import { installHeadless } from '../../testkit/headless';
import { renderOnce } from '../../testkit/double';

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
    else for (const c of n.children) walk(c);
  };
  walk(view);
  return out;
}

/** Draws every card's lift at 60 frames a second for `s` seconds of the fake clock. */
function frames(lifts: Container[], s: number): void {
  for (let i = 0; i < Math.round(s * 60); i++) {
    clock += 1000 / 60;
    for (const l of lifts) renderOnce(l);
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

  it("drops every tag in a row under its name when one card's name is too long for its tag beside it", () => {
    const wide = { scale: 1, x: 0, y: 0, w: 2560, h: 1440 };
    const tagsOf = (names: string[]) => {
      const panel = cardPanel(wide, 'Level up', names.map(text), new Map(), () => {});
      return bodies(panel.view).map((b) => (b.children as Text[]).find((c) => c.text === 'New!')!);
    };
    const short = tagsOf(['A', 'B', 'C']);
    expect(short.every((tag) => tag.anchor.x === 1)).toBe(true);
    const mixed = tagsOf(['A', 'A name far too long to share its row with any tag', 'C']);
    expect(mixed.every((tag) => tag.anchor.x === 0)).toBe(true);
    expect(new Set(mixed.map((tag) => tag.y)).size).toBe(1);
  });

  it("drops a card's chips clear of the row above only when that row runs over them", () => {
    const chipY = (lines: string[]) => {
      const tags = [{ tag: 'fire', n: 1, goal: 2, lights: false, tier: 0 }] as CardText['tags'];
      const panel = cardPanel(FRAME, 'Level up', [{ ...text('A'), lines, tags }], new Map(), () => {});
      const all: Text[] = [];
      const walk = (n: Container) => {
        if ('text' in n) all.push(n as Text);
        for (const c of n.children) walk(c);
      };
      walk(panel.view);
      const at = (s: string) => all.find((l) => l.text === s)!.getGlobalPosition().y;
      return all.find((l) => /^1\s*\/\s*2$/.test(l.text))!.getGlobalPosition().y - at(lines[1]);
    };
    const clear = chipY(['Short', 'five']);
    // one row at the headless ruler's 0.55 em a letter, its end over the chips
    expect(chipY(['A row that runs so far', 'five'])).toBeGreaterThan(clear);
  });

  it('asks for a pick under the title, or says the line it is given', () => {
    const line = (sub?: string) => {
      const all: string[] = [];
      const walk = (n: Container) => {
        if ('text' in n) all.push((n as Text).text);
        for (const c of n.children) walk(c);
      };
      walk(cardPanel(FRAME, 'Level up', [text('A')], new Map(), () => {}, null, null, 0, sub).view);
      return all;
    };
    expect(line()).toContain('Pick one');
    expect(line('Paid later')).toContain('Paid later');
    expect(line('Paid later')).not.toContain('Pick one');
  });

  it("prints a card's teaching note under its effects in the quieter ink", () => {
    const card = { ...text('A'), note: 'Evolves with B' };
    const panel = cardPanel(FRAME, 'Level up', [card], new Map(), () => {});
    const all: Text[] = [];
    const walk = (n: Container) => {
      if ('text' in n) all.push(n as Text);
      for (const c of n.children) walk(c);
    };
    walk(panel.view);
    const line = all.find((l) => l.text === 'A line')!;
    const note = all.find((l) => l.text === 'Evolves with B')!;
    expect(note.style.fill).not.toEqual(line.style.fill);
    expect(note.getGlobalPosition().y).toBeGreaterThan(line.getGlobalPosition().y);
  });
});
