import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { LATE, MAP_RULES, TRIG_ONE, newMob, type Ground, type Hazard, type Prop } from '@hk/engine';
import type { LateArt } from './artTypes';
import type { MobSheet } from './mobView';
import { GroundView } from './groundView';
import { bandMiddle } from './hazardView';
import { SHADOW_Z } from './shadow';

// The late ground: it must draw every hazard, prop, the altar and the late mobs' marks without
// throwing, place the art's sprites among the bodies (one per prop, the spare ones hidden), stand
// the ghost soldiers in their column, and fall back to flat shapes without the art (the corgi's).

const hazard = (kind: Hazard['kind'], more: Partial<Hazard> = {}): Hazard => ({
  kind,
  x: 0,
  y: 0,
  radius: 100_000,
  age: 0,
  warn: 10,
  life: 40,
  every: 5,
  hurt: 1,
  mobHurt: 1,
  dx: 0,
  dy: 0,
  speed: 0,
  len: 0,
  ...more,
});
const prop = (kind: Prop['kind'], hp = MAP_RULES.kick, t = 0): Prop => ({ kind, x: 100_000, y: 200_000, radius: 50_000, hp,
  solid: kind === 'pillar', t });
const column = (more: Partial<Hazard> = {}): Hazard => hazard('soldiers', {
  radius: MAP_RULES.soldiers.width,
  len: MAP_RULES.soldiers.len,
  speed: MAP_RULES.soldiers.speed,
  warn: 45,
  life: 177,
  dx: TRIG_ONE,
  ...more,
});

function ground(more: Partial<Ground> = {}): Ground {
  return { hazards: [], props: [], altar: null, runs: [], altars: 0, propT: 0, ...more };
}

function lateArt(): LateArt {
  const props = new Map<string, Texture>();
  for (const f of ['altar', 'bubble', 'pillar', 'vent', 'soldier', 'patch']) props.set(f, new Texture({ source: Texture.WHITE.source }));
  const sheet = {} as MobSheet;
  return { mask: sheet, serpent: sheet, fuse: sheet, props };
}

const sprites = (world: Container) => world.children.filter((c): c is Sprite => c instanceof Sprite);
const shown = (world: Container) => sprites(world).filter((s) => s.visible);

describe('ground view', () => {
  it('lays its floor under the horde', () => {
    const world = new Container();
    new GroundView(world);
    expect(world.children.length).toBe(1);
    expect(world.children[0].zIndex).toBeGreaterThan(SHADOW_Z);
    expect(world.children[0].zIndex).toBeLessThan(0);
  });

  it('draws the altar, warning and striking hazards, a column and the late marks', () => {
    const world = new Container();
    const view = new GroundView(world);
    const lit = newMob(0, 0, 10, 'fuse', -(LATE.fuse.warn + LATE.fuse.dash) + 5);
    const dashing = newMob(0, 0, 10, 'fuse', -10);
    dashing.vx = 20_000;
    const counting = newMob(0, 0, 10, 'fuse', 12);
    const g = ground({
      altar: { x: 0, y: 0, t: 30, life: 10 },
      hazards: [
        hazard('gas', { age: 4 }),
        hazard('gas', { age: 20 }),
        hazard('mask', { age: 5 }),
        hazard('trail', { age: 2 }),
        hazard('trail', { age: 30 }),
        hazard('fuse', { warn: 0, life: 1 }),
        hazard('vent', { age: 20, warn: 30 }),
        column({ age: 12 }),
        column({ age: 60 }),
      ],
    });
    view.draw(g, [lit, dashing, counting, newMob(0, 0, 10, 'mask', -5), newMob(0, 0, 10, 'serpent', -5), newMob(0, 0, 0, 'fuse', -5)], 0.5);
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

  it('places a sprite per prop among the bodies, a vent flat under the decals, hiding the spare ones', () => {
    const world = new Container();
    const view = new GroundView(world, lateArt());
    view.draw(ground({ props: [prop('bubble'), prop('pillar', 1), prop('vent', 1, 100)] }), [], 0);
    const [bubble, pillar, vent] = shown(world);
    expect(shown(world).length).toBe(4);
    expect(bubble.zIndex).toBe(200);
    // worn, it shrinks
    expect(pillar.height).toBeLessThan(190);
    expect(vent.zIndex).toBeLessThan(world.children[0].zIndex);
    view.draw(ground({ props: [prop('pillar')], altar: { x: 0, y: 300_000, t: 0, life: 99 } }), [], 0);
    expect(shown(world).map((s) => s.zIndex).sort()).toEqual([200, 300]);
  });

  it('stands the ghost soldiers see-through while they wait, solid and facing their way on the march', () => {
    const world = new Container();
    const view = new GroundView(world, lateArt());
    view.draw(ground({ hazards: [column({ age: 20 })] }), [], 0);
    const men = shown(world);
    expect(men.length).toBe(46);
    expect(men.every((s) => s.alpha < 0.5)).toBe(true);
    view.draw(ground({ hazards: [column({ age: 50 })] }), [], 0);
    expect(shown(world).every((s) => s.alpha === 1 && s.scale.x < 0)).toBe(true);
    view.draw(ground({ hazards: [column({ age: 50, dx: -TRIG_ONE })] }), [], 0);
    expect(shown(world).every((s) => s.scale.x > 0)).toBe(true);
    view.draw(ground(), [], 0);
    expect(shown(world).length).toBe(0);
  });

  it('draws a marching column between its last place and this one', () => {
    const h = column({ age: 50, x: 1_000_000 });
    expect(bandMiddle(h, 1).x).toBe(1000);
    expect(bandMiddle(h, 0).x).toBeCloseTo(1000 - MAP_RULES.soldiers.speed / 1000);
    expect(bandMiddle(column({ age: 20, x: 1_000_000 }), 0).x).toBe(1000);
  });

  it('falls back to flat shapes without the art, and no soldiers', () => {
    const world = new Container();
    const view = new GroundView(world);
    view.draw(ground({ props: [prop('bubble'), prop('pillar', 1), prop('vent')], hazards: [column({ age: 50 })] }), [], 0);
    const shapes = world.children.filter((c) => c instanceof Graphics).slice(1);
    expect(shapes.length).toBe(3);
    expect(shapes.every((c) => c.visible)).toBe(true);
    expect(shapes[0].zIndex).toBe(200);
    view.draw(ground({ props: [prop('pillar')] }), [], 0);
    expect(shapes.map((c) => c.visible)).toEqual([true, false, false]);
    expect(sprites(world).length).toBe(0);
  });
});
