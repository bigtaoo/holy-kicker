import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, type RunConfig } from './config';
import { Engine } from './Engine';
import { quantizeMove } from './input';
import { SOURCES, SRC_OTHER, SRC_RELIC, spellSource, totalDealt } from './tally';

/** Runs `ticks` ticks circling, taking the first card of every hand; counts the felling events. */
function play(config: RunConfig, ticks: number): { engine: Engine; downs: number } {
  const engine = new Engine(config);
  let downs = 0;
  for (let t = 1; t <= ticks; t++) {
    const a = t * 0.03;
    engine.submit({ owner: 0, tick: t, ...quantizeMove(Math.cos(a), Math.sin(a)), pick: 0 });
    for (const ev of engine.advance() ?? []) {
      if (ev.type === 'mobDown' || ev.type === 'eliteDown' || ev.type === 'bossDown') downs++;
    }
  }
  return { engine, downs };
}

describe('build tally', () => {
  it('books every felled foe to one source', () => {
    const { engine, downs } = play({ ...DEFAULT_RUN, seed: 5, waves: 50, technique: 'talisman' }, 1800);
    const p = engine.state.players[0];
    expect(p.kills.length).toBe(SOURCES.length);
    expect(p.kills.reduce((a, b) => a + b, 0)).toBe(downs);
    expect(downs).toBeGreaterThan(0);
  });

  it('credits the relic and the spells, each with health it took', () => {
    const { engine } = play({ ...DEFAULT_RUN, seed: 9, waves: 50, technique: 'talisman' }, 1800);
    const p = engine.state.players[0];
    expect(p.dealt[SRC_RELIC]).toBeGreaterThan(0);
    expect(p.dealt[spellSource('talisman')]).toBeGreaterThan(0);
    expect(totalDealt(p)).toBe(p.dealt.reduce((a, b) => a + b, 0));
    for (const v of p.dealt) expect(Number.isInteger(v) && v >= 0).toBe(true);
    // nothing in a plain run is left to the catch-all
    expect(p.dealt[SRC_OTHER]).toBe(0);
  });

  it('counts the same on a replay', () => {
    const a = play({ ...DEFAULT_RUN, seed: 3, waves: 50 }, 900).engine.state.players[0];
    const b = play({ ...DEFAULT_RUN, seed: 3, waves: 50 }, 900).engine.state.players[0];
    expect(b.dealt).toEqual(a.dealt);
    expect(b.kills).toEqual(a.kills);
  });
});
