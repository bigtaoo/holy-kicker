import { Container, Graphics } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { MAP_RULES, TRIG_ONE, newMob, type Ground, type Hazard, type Prop } from '@hk/engine';
import { GroundView } from './groundView';

// The late ground's placeholder look: it must draw every hazard, prop, the altar and the late
// mobs' marks without throwing, and keep one prop graphic for each prop, hiding the spare ones.

const hazard = (kind: Hazard['kind'], more: Partial<Hazard> = {}): Hazard => ({
  kind, x: 0, y: 0, radius: 100_000, age: 0, warn: 10, life: 40, every: 5, hurt: 1, mobHurt: 1, dx: 0, dy: 0, speed: 0, len: 0, ...more,
});
const prop = (kind: Prop['kind'], hp = MAP_RULES.kick): Prop => ({ kind, x: 100_000, y: 200_000, radius: 50_000, hp, solid: kind === 'pillar', t: 0 });

function ground(more: Partial<Ground> = {}): Ground {
  return { hazards: [], props: [], altar: null, runs: [], altars: 0, propT: 0, ...more };
}

describe('ground view', () => {
  it('lays its floor under the horde and its props among the bodies', () => {
    const world = new Container();
    new GroundView(world);
    expect(world.children.length).toBe(2);
    expect(world.children[0].zIndex).toBeLessThan(world.children[1].zIndex);
  });

  it('draws the altar, warning and striking hazards, a moving column and the late marks', () => {
    const world = new Container();
    const view = new GroundView(world);
    const fuse = newMob(0, 0, 10, 'fuse', -20);
    const dashing = newMob(0, 0, 10, 'fuse', -10);
    dashing.vx = 20_000;
    const g = ground({
      altar: { x: 0, y: 0, t: 30, life: 10 },
      hazards: [
        hazard('gas', { age: 4 }),
        hazard('mask', { age: 20 }),
        hazard('soldiers', { age: 12, dx: TRIG_ONE, dy: 0, speed: 30_000, len: 400_000 }),
        hazard('trail', { age: 2, dx: 0, dy: TRIG_ONE, len: 200_000 }),
      ],
    });
    view.draw(g, [fuse, dashing, newMob(0, 0, 10, 'mask', -5), newMob(0, 0, 10, 'serpent', -5), newMob(0, 0, 0, 'fuse', -5), newMob(0, 0, 10, 'fuse', 5)], 0.5);
    const floor = world.children[0] as Graphics;
    expect(floor.bounds.width).toBeGreaterThan(0);
    // an unlit altar draws no arc, and a burnt-out one still draws its ring
    view.draw(ground({ altar: { x: 0, y: 0, t: 0, life: 0 } }), [], 0);
    expect(floor.bounds.width).toBeGreaterThan(0);
    // a fuse ghost counting down beside a standing hero (clock above 0) shows its ring; a resting one none
    view.draw(ground({}), [newMob(0, 0, 10, 'fuse', 0)], 0);
    expect(floor.bounds.width).toBe(0);
    view.draw(ground({}), [newMob(0, 0, 10, 'fuse', 12)], 0);
    expect(floor.bounds.width).toBeGreaterThan(0);
  });

  it('keeps a graphic for each prop, shrinking a worn one, and hides the spare ones', () => {
    const world = new Container();
    const view = new GroundView(world);
    const props = world.children[1] as Container;
    view.draw(ground({ props: [prop('bubble'), prop('pillar', 1), prop('vent')] }), [], 0);
    expect(props.children.length).toBe(3);
    expect(props.children.every((c) => c.visible)).toBe(true);
    expect(props.children[0].zIndex).toBe(200);
    view.draw(ground({ props: [prop('pillar')] }), [], 0);
    expect(props.children.length).toBe(3);
    expect(props.children.map((c) => c.visible)).toEqual([true, false, false]);
  });
});
