import { describe, expect, it } from 'vitest';
import { Graphics } from 'pixi.js';
import { installHeadless } from '../../testkit/headless';
import { brushSwash, swashUnder } from './brushSwash';
import { label } from './widgets';

installHeadless();

describe('brush swash', () => {
  it('draws nothing until revealed, then the stroke, growing from the left', () => {
    const swash = brushSwash(600, 120);
    const g = swash.view.children[0] as Graphics;
    swash.reveal(0);
    expect(g.bounds.width).toBe(0);
    swash.reveal(0.4);
    const part = { ...g.bounds.rectangle };
    swash.reveal(1);
    const full = { ...g.bounds.rectangle };
    expect(part.width).toBeGreaterThan(0);
    expect(full.width).toBeGreaterThan(part.width);
    expect(full.x).toBeCloseTo(part.x, 0);
    // the body is shifted right, under a centred title, and sunk a little under its letters
    expect(g.x).toBeGreaterThan(0);
    expect(g.y).toBeGreaterThan(0);
    expect(g.y).toBeLessThan(120 / 2);
  });

  it('sizes itself to a title, longer than it, no longer than asked, placed at its middle', () => {
    const title = label('Level up!', 96);
    title.position.set(540, 410);
    const swash = swashUnder(title, 2000);
    swash.reveal(1);
    expect(swash.view.position).toMatchObject({ x: 540, y: 410 });
    expect(swash.view.width).toBeGreaterThan(title.width);
    const short = swashUnder(title, 100);
    short.reveal(1);
    // the rounded press of the head reaches a little past the stroke's length
    expect(short.view.width).toBeLessThan(100 + 0.3 * title.height);
  });

  it('stays within its width around a long title, though its body sits right of the middle', () => {
    const title = label('Bodhisattva of the Ten Thousand Kicks', 96);
    const swash = swashUnder(title, 1000);
    swash.reveal(1);
    const b = swash.view.getLocalBounds();
    expect(title.width + 1.4 * title.height).toBeGreaterThan(1000);
    expect(b.maxX).toBeLessThanOrEqual(500 + 0.15 * title.height);
    expect(b.minX).toBeGreaterThanOrEqual(-500);
  });
});
