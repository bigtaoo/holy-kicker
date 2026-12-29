import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN } from './config';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { cellAt } from './terrain';
import { toFp } from './math/fixed';
import { terrainOf } from './obstacles';
import { stageConfig } from './stage';
import { JARS, jarStep, kickJars, layJars } from './systems/jars';

// The breakable jars of a stage's yard (systems/jars.ts).

function yard(plan = 'ring') {
  const e = new Engine({ ...DEFAULT_RUN, seed: 9, ...stageConfig(8, 3), plan });
  layJars(e.state);
  return e.state;
}

describe('jars', () => {
  it('stand clear of the stones, at places of their own', () => {
    const s = yard();
    const { jars } = s.yard!.plot!;
    const g = terrainOf(s)!;
    expect(jars).toHaveLength(JARS.count);
    expect(new Set(jars.map((j) => `${j.x},${j.y}`)).size).toBe(JARS.count);
    for (const j of jars) expect(g.cells[cellAt(g, j.x, j.y)]).toBe(0);
  });

  it('take a moment of a hero at them, spill once and are gone', () => {
    const s = yard();
    const [p] = s.players;
    const [j] = s.yard!.plot!.jars;
    p.hp = 1;
    p.x = j.x + toFp(60);
    p.y = j.y;
    const events: SimEvent[] = [];
    const gems = s.gems.length;
    for (let i = 1; i < JARS.hp; i++) jarStep(s, events);
    expect(events).toEqual([]);
    jarStep(s, events);
    jarStep(s, events);
    expect(events).toHaveLength(1);
    expect(s.yard!.plot!.jars).toHaveLength(JARS.count - 1);
    const [e] = events;
    if (e.type !== 'jarBreak') throw new Error(e.type);
    expect(e.heals ? p.hp > 1 : s.gems.length === gems + 1).toBe(true);
  });

  it('break under a kicked body, once', () => {
    const s = yard();
    const [j] = s.yard!.plot!.jars;
    const events: SimEvent[] = [];
    kickJars(s, events, j.x + JARS.kick + 1, j.y);
    expect(events).toEqual([]);
    kickJars(s, events, j.x, j.y);
    kickJars(s, events, j.x, j.y);
    expect(events).toHaveLength(1);
    jarStep(s, events);
    expect(s.yard!.plot!.jars).not.toContain(j);
  });

  it('are missing in an open yard', () => {
    const { state: s } = new Engine({ ...DEFAULT_RUN, seed: 9, ...stageConfig(1, 1) });
    layJars(s);
    jarStep(s, []);
    expect(s.yard!.plot).toBeUndefined();
  });
});
