import { Container, Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { FP, type Flyer } from '@hk/engine';
import { FxPool } from './fx';
import { KickView } from './kickView';
import type { MobLook } from './mobView';
import { Shake } from './shake';

const look = { sheet: { textures: [Texture.WHITE] }, height: 80, facesLeft: false, shadow: [30, 10],
  shadowTex: Texture.WHITE } as unknown as MobLook;

function setup() {
  const world = new Container();
  const fx = new FxPool(1000);
  const view = new KickView(world, () => look, fx, new Shake(), 5000);
  return { world, fx, view };
}

const body = (id: number, x: number): Flyer => ({ id, owner: 0, kind: 'chaser', x: x * FP, y: 0, px: x * FP, py: 0, vx: 50 * FP, vy: 0,
  travel: 1, range: 700 * FP, pierce: 4, hit: [] });

describe('kick view', () => {
  it('holds the view for the hit-stop after a kick, then lets go', () => {
    const { view, fx } = setup();
    expect(view.hold(0.016)).toBe(false);
    view.on({ type: 'holyKick', owner: 0, id: 1, x: 0, y: 0, dx: FP, dy: 0 });
    expect(fx.live.length).toBeGreaterThan(0);
    let held = 0;
    while (view.hold(0.016)) held++;
    expect(held).toBeGreaterThan(1);
    expect(held).toBeLessThan(10);
    // another player's kick does not stop this view
    view.on({ type: 'holyKick', owner: 1, id: 2, x: 0, y: 0, dx: FP, dy: 0 });
    expect(view.hold(0.016)).toBe(false);
  });

  it('draws one spinning body per flyer and drops it once it lands', () => {
    const { view, world } = setup();
    const before = world.children.length;
    view.draw([body(1, 100), body(2, 300)], 1, 0.016, 0, 0);
    expect(world.children.length).toBe(before + 2);
    view.draw([body(2, 350)], 1, 0.016, 0, 0);
    expect(world.children.length).toBe(before + 1);
    view.draw([], 1, 0.016, 0, 0);
    expect(world.children.length).toBe(before);
  });

  it('shows the chain counter from the second body and hides it after a while', () => {
    const { view, world } = setup();
    const counter = () => world.children.find((c) => 'text' in c) as { visible: boolean; text: string };
    view.on({ type: 'kickChain', owner: 0, n: 1, x: 0, y: 0 });
    view.draw([], 1, 0.016, 0, 0);
    expect(counter().visible).toBe(false);
    view.on({ type: 'kickChain', owner: 0, n: 4, x: 0, y: 0 });
    view.draw([], 1, 0.016, 0, 0);
    expect(counter().visible).toBe(true);
    expect(counter().text).toContain('4');
    for (let k = 0; k < 120; k++) view.draw([], 1, 0.016, 0, 0);
    expect(counter().visible).toBe(false);
  });

  it('leaves the charge to the HUD and bursts in three rings where a body lands', () => {
    const { view, world, fx } = setup();
    const before = world.children.length;
    view.on({ type: 'kickReady', owner: 0 });
    view.draw([], 1, 0.016, 0, 0);
    expect(world.children.length).toBe(before);
    view.on({ type: 'kickBurst', owner: 0, x: 0, y: 0, radius: 280 * FP, wall: true });
    expect(fx.live.filter((q) => q.shape === 'ring')).toHaveLength(3);
    view.destroy();
  });
});
