import { describe, expect, it } from 'vitest';
import { Sprite, Texture, TextureSource } from 'pixi.js';
import { installHeadless } from '../../testkit/headless';
import { HAUL } from './haulCeremony';
import { haulPanel, POP, popScale } from './haulPanel';
import { setMotionInstant } from '../motion/policy';

installHeadless();

describe('haul popup pop', () => {
  it('grows the box past full size and settles on it', () => {
    expect(popScale(0)).toBeCloseTo(0.6);
    const peak = Math.max(...Array.from({ length: 20 }, (_, i) => popScale((i / 20) * POP)));
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.15);
    expect(popScale(POP)).toBe(1);
    expect(popScale(10)).toBe(1);
  });
});

describe('haul popup chest', () => {
  it('stands the lid on the body, both turning about the seam, until the pop', () => {
    setMotionInstant(false);
    const source = new TextureSource({ width: 200, height: 200 });
    const icons = new Map([['chest_free', new Texture({ source })]]);
    const haul = { copper: 100, jade: 0, drops: [] };
    const v = haulPanel(haul, icons, 1080, 1920, () => undefined, 'chest_free');
    const halves = () => {
      const found: Sprite[] = [];
      const walk = (c: { children: unknown[] }) => c.children.forEach((k) => {
        if (k instanceof Sprite && k.texture.source === source) found.push(k);
        else if (k && typeof k === 'object' && 'children' in k) walk(k as { children: unknown[] });
      });
      walk(v.view);
      // the lid is the upper half (anchored at its foot), the body the lower one
      return found.sort((a, b) => a.anchor.y - b.anchor.y);
    };
    // resting, shaking (tilted) and squashing: the lid's foot is on the body's top
    for (const age of [HAUL.drop + 0.01, HAUL.drop + HAUL.shake * 0.4, HAUL.drop + HAUL.shake * 0.95]) {
      v.pop(age);
      const [body, lid] = halves();
      const seamOfBody = body.toGlobal({ x: 0, y: 0 });
      const seamOfLid = lid.toGlobal({ x: 0, y: 0 });
      expect(seamOfLid.x).toBeCloseTo(seamOfBody.x, 3);
      expect(seamOfLid.y).toBeCloseTo(seamOfBody.y, 3);
      expect(lid.parent!.rotation).toBeCloseTo(body.parent!.rotation, 6);
    }
    // the whole chest is centred on the screen while it rests
    v.pop(HAUL.drop + 0.01);
    const [body, lid] = halves();
    const top = lid.getBounds().minY;
    const foot = body.getBounds().maxY;
    expect((top + foot) / 2).toBeCloseTo(1920 / 2, 0);
    setMotionInstant(null);
  });
});
