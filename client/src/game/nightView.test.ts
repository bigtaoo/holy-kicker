import { BELL, FP, OGRE, PUPPETEER, TRIG_ONE, TURTLE, type Boss, type BossPhase, type NightKind, type NightMove,
  type Prop } from '@hk/engine';
import { Container, Texture, type Sprite } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { installHeadless } from '../testkit/headless';
import type { FxPool } from './fx';
import type { MobSheet } from './mobView';
import { NightView } from './nightView';

// A night boss on screen (nightView.ts): its marks show for the attack it winds up, its body
// moves with it (the bell lifts, the softshell spins and flips), its pillars stand, and its blows
// leave rings and puffs.

installHeadless();

const SHEET = { meta: { anchor: [50, 90], frameW: 100, frameH: 100, height: 100, fps: 10, frames: 2, eyes: [[-0.586, -0.533]] },
  textures: [Texture.WHITE, Texture.WHITE] } as unknown as MobSheet;

function fxPool(): FxPool & { n: number } {
  const fx = { n: 0, puff: () => void fx.n++, emit: () => void fx.n++ };
  return fx as unknown as FxPool & { n: number };
}

function boss(kind: NightKind, phase: BossPhase, move: NightMove, more: Partial<NonNullable<Boss['night']>> = {}, t = 5): Boss {
  return {
    kind,
    phase,
    t,
    x: 600 * FP,
    y: 0,
    px: 600 * FP,
    py: 0,
    hp: 50,
    maxHp: 100,
    zoneX: 0,
    zoneY: 0,
    cooldown: 0,
    shots: 0,
    night: { move, legs: 0, dx: TRIG_ONE, dy: 0, weak: 0, cuts: 0, pillars: [], ...more },
  } as unknown as Boss;
}

function view(kind: NightKind, own = true) {
  const world = new Container();
  const fx = fxPool();
  const v = new NightView(kind, SHEET, own, world, Texture.WHITE, 200, fx);
  const marks = world.children[world.children.length - 1];
  const pillars = world.children[1] as Container;
  return { v, fx, marked: () => marks.getLocalBounds().width, pillars };
}

const pillar = (solid: boolean): Prop => ({ kind: 'pillar', x: 300 * FP, y: 0, radius: OGRE.radius, hp: 1, solid, t: 3 }) as Prop;

describe('NightView', () => {
  it('marks the toll ring, then the drop, and lifts the bell before it falls', () => {
    const { v, marked } = view('bell');
    v.draw(boss('bell', 'walk', 'toll'), 0.5, 1 / 60, 0, 0, []);
    expect(marked()).toBe(0);
    v.draw(boss('bell', 'windup', 'toll'), 0.5, 1 / 60, 0, 0, []);
    expect(marked()).toBeGreaterThanOrEqual((2 * BELL.outer) / FP);
    v.draw(boss('bell', 'windup', 'drop', {}, BELL.lift - 1), 0.5, 1 / 60, 0, 0, []);
    expect(marked()).toBeGreaterThanOrEqual((2 * BELL.dropRadius) / FP);
    const body = v.view.children[0];
    expect(body.y).toBeLessThan(0);
    v.draw(boss('bell', 'recover', 'drop', { weak: 10 }), 0.5, 0.1, 0, 0, []);
    expect(body.y).toBe(0);
    v.impact(0, 0, 200);
  });

  it('spins the softshell untouchable along its lane, then lays it on its back', () => {
    const { v, fx, marked } = view('turtle');
    v.draw(boss('turtle', 'act', 'spin', {}, 1), 0.5, 1 / 60, 0, 0, []);
    expect(marked()).toBeGreaterThan((TURTLE.spinSpeed * TURTLE.roll) / FP / 2);
    v.draw(boss('turtle', 'act', 'spin', {}, TURTLE.aim + 2), 0.5, 1 / 60, 0, 0, []);
    const before = fx.n;
    expect(v.hit(boss('turtle', 'act', 'spin'))).toBe(200);
    expect(fx.n).toBe(before + 1);
    v.draw(boss('turtle', 'recover', 'spin', { weak: 20 }), 0.5, 1 / 60, 0, 0, []);
    expect(v.view.children[1].visible).toBe(true);
    expect(v.view.children[0].scale.y).toBeLessThan(0);
    v.hit(boss('turtle', 'recover', 'breath'));
    v.draw(boss('turtle', 'recover', 'breath'), 0.5, 1 / 60, 0, 0, []);
    expect(v.view.children[1].visible).toBe(false);
  });

  it("crosses out the softshell's one side-view eye, or the stand-in's two, on the side it faces", () => {
    const eyes = (own: boolean, hx: number) => {
      const { v } = view('turtle', own);
      v.draw(boss('turtle', 'walk', 'spin'), 0.5, 1 / 60, hx, 0, []);
      v.draw(boss('turtle', 'recover', 'spin', { weak: 20 }), 0.5, 1 / 60, hx, 0, []);
      return v.view.children[1].getLocalBounds();
    };
    // facing the hero on its left, the baked eye (meta.eyes, as softshell.json) is on the left; a mark 0.1 of the height wide
    const left = eyes(true, 0);
    expect(left.x + left.width / 2).toBeCloseTo(-0.586 * 200, 0);
    expect(left.width).toBeLessThan(40);
    const right = eyes(true, 2000);
    expect(right.x + right.width / 2).toBeCloseTo(0.586 * 200, 0);
    expect(eyes(false, 0).width).toBeGreaterThan(0.26 * 200);
  });

  it('draws its own art untinted and the stand-in in its cold colour', () => {
    for (const own of [true, false]) {
      const { v } = view('bell', own);
      v.draw(boss('bell', 'walk', 'toll'), 0.5, 1 / 60, 0, 0, []);
      expect((v.view.children[0] as Sprite).tint === 0xffffff).toBe(own);
    }
  });

  it("marks the ogre's rising pillars and its gale, stands the solid ones, and drops them once down", () => {
    const { v, marked, pillars } = view('ogre');
    v.draw(boss('ogre', 'recover', 'ice', { pillars: [pillar(false)] }), 0.5, 1 / 60, 0, 0, []);
    expect(marked()).toBeGreaterThan(0);
    expect(pillars.children).toHaveLength(0);
    v.draw(boss('ogre', 'windup', 'gale', { pillars: [pillar(true)] }), 0.5, 1 / 60, 0, 0, [pillar(true)]);
    expect(marked()).toBeGreaterThanOrEqual(OGRE.length / FP);
    expect(pillars.children[0].visible).toBe(true);
    v.draw(boss('ogre', 'recover', 'gale', { weak: 5 }), 0.5, 1 / 60, 0, 0, []);
    v.draw(boss('ogre', 'down', 'gale', { pillars: [pillar(true)] }), 0.5, 1 / 60, 0, 0, []);
    expect(pillars.children[0].visible).toBe(false);
  });

  it('strings the leash to the hero while it holds', () => {
    const { v, marked } = view('puppeteer');
    v.draw(boss('puppeteer', 'act', 'leash'), 0.5, 1 / 60, -900, 0, []);
    expect(marked()).toBeGreaterThanOrEqual((2 * PUPPETEER.leashDist) / FP);
    v.draw(boss('puppeteer', 'act', 'play'), 0.5, 1 / 60, -900, 0, []);
    expect(marked()).toBe(0);
  });

  it('rings or puffs every blow, and clears its marks once down', () => {
    const { v, fx, marked } = view('ogre');
    for (const m of ['toll', 'gale', 'leash', 'spin'] as const) v.struck(m, 0, 0);
    expect(fx.n).toBe(11);
    // the bell's drop lands through its boss slam, so the blow itself draws no second ring
    v.struck('drop', 0, 0);
    expect(fx.n).toBe(11);
    v.down(boss('ogre', 'down', 'gale'));
    expect(marked()).toBe(0);
    v.show(false);
    expect(v.view.visible).toBe(false);
    v.windup(boss('ogre', 'windup', 'gale'));
    v.back();
    v.layout(1080, 1);
  });
});
