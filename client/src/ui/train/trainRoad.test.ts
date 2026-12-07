import { Container } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setMotionInstant } from '../motion/policy';
import { pathPos } from './trainPath';
import { resetTrainTap, roadLights, roadView, trainAge, trainTapped, type RoadSpec } from './trainRoad';

vi.mock('../widgets/uiSound', () => ({ uiSound: vi.fn() }));

const spec = (trained: number): RoadSpec => ({ first: 1, last: 20, trained, row: 112, at: (n) => pathPos(n), color: () => 0xffaa00, r: 40 });

afterEach(() => {
  resetTrainTap();
  setMotionInstant(null);
  vi.useRealTimers();
});

describe('the train tap clock', () => {
  it('plays only for the node tapped, until the moment ends', () => {
    setMotionInstant(false);
    trainTapped(5, performance.now() - 200);
    expect(trainAge(5)).toBeGreaterThan(0.15);
    expect(trainAge(4)).toBeNull();
    trainTapped(5, performance.now() - 5000);
    expect(trainAge(5)).toBeNull();
  });

  it('never plays under motionInstant', () => {
    setMotionInstant(true);
    trainTapped(5);
    expect(trainAge(5)).toBeNull();
  });
});

describe('the road lights', () => {
  it('builds the board road and its lights at rest', () => {
    setMotionInstant(true);
    expect(roadView(spec(7)).children.length).toBe(1);
    const nodes = new Map<number, Container>([[7, new Container()], [8, new Container()]]);
    roadLights(spec(7), 8, nodes, new Container());
    expect(nodes.get(7)!.scale.x).toBe(1);
  });

  it('pops the trained node and lets it settle as the moment plays out', () => {
    setMotionInstant(false);
    const nodes = new Map<number, Container>([[7, new Container()], [8, new Container()]]);
    trainTapped(7, performance.now() - 50);
    const c = roadLights(spec(7), 8, nodes, new Container());
    const small = nodes.get(7)!.scale.x;
    expect(small).toBeLessThan(1);
    // the moment ends: the next frame puts both nodes back at full size
    trainTapped(7, performance.now() - 5000);
    c.onRender!(null as never);
    expect(nodes.get(7)!.scale.x).toBe(1);
    expect(nodes.get(8)!.scale.x).toBe(1);
  });
});
