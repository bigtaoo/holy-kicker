import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Container, Graphics } from 'pixi.js';
import { setMotionInstant } from '../motion/policy';
import { playPick } from '../cards/cardPick';
import { playSeal, sealContext, sealStamp } from './sealStamp';
import { PICK_OUT, PICK_TIME, STAMP_DROP, STAMP_END } from './sealTimeline';
import { onUiSound, type UiCue } from './uiSound';
import { renderOnce } from '../../testkit/double';

// The seal (sealStamp.ts) and the paper pick that stamps it (cardPick.ts), on a fake clock.

let clock = 0;
let cues: UiCue[] = [];

/** Draws `node` over `s` seconds of the fake clock, in steps of at most 1/60 s. */
function frame(node: Container, s: number): void {
  const n = Math.max(1, Math.ceil(s * 60));
  for (let i = 0; i < n; i++) {
    clock += (s * 1000) / n;
    renderOnce(node);
  }
}

beforeEach(() => {
  clock = 0;
  cues = [];
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  setMotionInstant(false);
  onUiSound((c) => cues.push(c));
});
afterEach(() => {
  vi.restoreAllMocks();
  setMotionInstant(null);
  onUiSound(() => {});
});

describe('the seal', () => {
  it('draws its geometry once and shares it between stamps', () => {
    const parent = new Container();
    const a = sealStamp(parent, 0, 0, 100);
    const b = sealStamp(parent, 10, 10, 60, 0.2);
    const inkOf = (v: Container) => v.getChildByLabel('ink') as Graphics;
    expect(inkOf(a.view).context).toBe(sealContext());
    expect(inkOf(b.view).context).toBe(inkOf(a.view).context);
    expect(sealContext().bounds.width).toBeGreaterThan(95);
    expect(sealContext().bounds.width).toBeLessThan(106);
    expect(b.view.scale.x).toBeCloseTo(0.6);
    expect(b.view.rotation).toBeCloseTo(0.2);
    expect(parent.children).toEqual([a.view, b.view]);
  });

  it('is unseen before it falls and still at its own size once it has landed', () => {
    const seal = sealStamp(new Container(), 0, 0, 120);
    const [impact, ink, shadow] = (['impact', 'ink', 'shadow'] as const).map((l) => seal.view.getChildByLabel(l)!);
    expect(ink.alpha).toBe(0);
    expect(impact.visible).toBe(false);
    seal.pose(STAMP_DROP / 2);
    // the shadow lies off the seal while it is still in the air
    expect(shadow.visible).toBe(true);
    expect(shadow.x).toBeGreaterThan(0);
    expect(shadow.y).toBeGreaterThan(shadow.x);
    seal.pose(STAMP_DROP + 0.01);
    expect(impact.visible).toBe(true);
    expect(shadow.visible).toBe(false);
    seal.pose(seal.duration);
    expect(ink.alpha).toBe(1);
    expect(ink.scale.x).toBeCloseTo(1);
    expect(ink.scale.y).toBeCloseTo(1);
    expect(impact.visible).toBe(false);
  });

  it('stamps itself with one thump as it lands', () => {
    const seal = playSeal(new Container(), 0, 0, 100, { rotation: -0.1 });
    frame(seal.view, STAMP_DROP / 2);
    expect(cues).toEqual([]);
    frame(seal.view, STAMP_DROP);
    expect(cues).toEqual(['stamp']);
    frame(seal.view, STAMP_END);
    expect(cues).toEqual(['stamp']);
    expect(seal.view.getChildByLabel('ink')!.scale.x).toBeCloseTo(1);
  });

  it('is down at once under still motion', () => {
    setMotionInstant(true);
    const seal = playSeal(new Container(), 0, 0, 100);
    expect(seal.view.getChildByLabel('ink')!.alpha).toBe(1);
    expect(seal.view.getChildByLabel('ink')!.scale.x).toBeCloseTo(1);
  });
});

describe('the paper pick', () => {
  function panel() {
    const view = new Container();
    const shade = view.addChild(new Graphics().rect(0, 0, 1080, 1920).fill(0));
    const cards = [600, 1000, 1400].map((y) => {
      const c = view.addChild(new Container());
      c.y = y;
      const body = c.addChild(new Container());
      return { c, body, y };
    });
    return { view, shade, cards };
  }

  it('seals the card taken while the others and the shade fall away, then lets the panel go', () => {
    const { view, shade, cards } = panel();
    playPick(view, cards, 1, 900, 330, 28);
    expect(cards[1].body.children.length).toBe(1);
    frame(view, STAMP_DROP + 0.01);
    expect(cues).toEqual(['stamp']);
    frame(view, PICK_OUT - STAMP_DROP);
    expect(cards[0].c.alpha).toBe(0);
    expect(cards[2].c.y).toBeGreaterThan(1400);
    expect(shade.alpha).toBe(0);
    expect(cards[1].c.alpha).toBe(1);
    expect(cards[1].c.y).toBe(1000);
    frame(view, PICK_TIME);
    expect(cues).toEqual(['stamp']);
    expect(view.destroyed).toBe(true);
  });

  it('plays out at once under still motion', () => {
    setMotionInstant(true);
    const { view, cards } = panel();
    playPick(view, cards, 0, 900, 330, 28);
    expect(view.destroyed).toBe(true);
  });
});
