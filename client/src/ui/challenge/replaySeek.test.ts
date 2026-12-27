import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, Engine, STAGE, hashState, quantizeMove, replayEngine, stageConfig, takeReplay, yardCount, type LocalInputSource,
  type PlayerCommand } from '@hk/engine';
import { Bot } from '@hk/engine/bot/bot';
import { t } from '../../i18n';
import { whereLabel } from './replayWatch';
import { behind, pickAt, reached, stepToward, timelineLayout } from './replaySeek';

const CONFIG = { ...DEFAULT_RUN, seed: 4242, waves: 50, threats: true };

/** A recorded run: a stick turning each second, a card picked now and then. */
function recorded(ticks: number) {
  const engine = new Engine(CONFIG);
  for (let t = 1; t <= ticks; t++) {
    const k = Math.floor(t / 30);
    const c: PlayerCommand = { owner: 0, tick: t, ...quantizeMove(Math.cos(k), Math.sin(k * 1.7)) };
    if (t % 97 === 0) c.pick = t % 3;
    engine.submit(c);
    engine.advance();
  }
  return takeReplay(engine, (engine.input as LocalInputSource).history);
}

describe('seeking a replay', () => {
  const replay = recorded(1500);

  it('steps a few hundred ticks a frame to the tick asked for, never past the end', () => {
    const e = replayEngine(replay);
    expect(stepToward(e, { tick: 1000 }, replay.tick, 400)).toBe(false);
    expect(e.state.tick).toBe(400);
    while (!stepToward(e, { tick: 1000 }, replay.tick, 400));
    expect(e.state.tick).toBe(1000);
    expect(reached(e, { tick: 900 }, replay.tick)).toBe(true);
    while (!stepToward(e, { tick: 99_999 }, replay.tick, 400));
    expect(e.state.tick).toBe(replay.tick);
    expect(hashState(e.state)).toBe(replay.hash);
  });

  it('goes to the first tick of a wave, a fresh engine for one behind', () => {
    const e = replayEngine(replay);
    while (!stepToward(e, { wave: 2 }, replay.tick));
    expect(e.state.wave).toBe(2);
    const start = e.state.tick;
    e.advance();
    expect(behind(e, { wave: 2 })).toBe(true);
    expect(behind(e, { wave: 3 })).toBe(false);
    expect(behind(e, { tick: start })).toBe(true);
    expect(behind(e, { tick: start + 5 })).toBe(false);
  });

  it('goes through a stage: into the next yard over the walk between them, back, and on to its end', () => {
    const e0 = new Engine({ ...DEFAULT_RUN, ...stageConfig(1, 5), seed: 11, bonus: { attack: 300, maxHp: 500 }, revives: 0,
      firstRun: false });
    const bot = new Bot(0, 'skilled', 11);
    while (e0.state.outcome === 'playing' && e0.state.wave < 6 && e0.state.tick < 9000) {
      e0.submit(bot.command(e0.state));
      e0.advance();
    }
    expect(e0.state.yard!.n).toBe(2);
    const stage = takeReplay(e0, (e0.input as LocalInputSource).history);
    let e = replayEngine(stage);
    const labels = new Set<string>();
    const to = (wave: number) => {
      while (!stepToward(e, { wave }, stage.tick, 50)) labels.add(whereLabel(e.state));
      return whereLabel(e.state);
    };
    const at = (n: number, wave: number) => `${t('run.yard', { n, total: yardCount(e0.state.config) })} · ${t('board.wave', { wave })}`;
    expect(to(4)).toBe(at(1, 4));
    // wave 4 lasts until he has walked into the second yard, whose first is wave 5
    expect(to(5)).toBe(at(2, 5));
    expect(to(6)).toBe(at(2, 6));
    while (!stepToward(e, { tick: stage.tick }, stage.tick));
    expect(hashState(e.state)).toBe(stage.hash);
    expect([...labels].some((l) => l.includes(t('run.hall', { n: 5, total: 5 })))).toBe(false);
    expect(behind(e, { wave: 5 })).toBe(true);
    e = replayEngine(stage);
    expect(to(2)).toBe(at(1, 2));
    // the hall is no wave of a yard
    e.state.wave = STAGE.waves + 1;
    e.state.yard!.n = 5;
    expect(whereLabel(e.state)).toBe(t('run.hall', { n: 5, total: 5 }));
  }, 120_000);

  it('lights the last pick offered at or before the tick', () => {
    const picks = [100, 400, 900].map((tick, i) => ({ tick, wave: i + 1, offered: ['spell:bolt'], took: 0 }));
    expect(pickAt(picks, 50)).toBe(-1);
    expect(pickAt(picks, 100)).toBe(0);
    expect(pickAt(picks, 899)).toBe(1);
    expect(pickAt(picks, 5000)).toBe(2);
  });

  it('fits the timeline in its box, as large as it may be', () => {
    expect(timelineLayout(10, 900, 300, 90)).toEqual({ cell: 90, cols: 10, rowH: 135 });
    const g = timelineLayout(60, 900, 300, 90);
    expect(Math.ceil(60 / g.cols) * g.rowH).toBeLessThanOrEqual(300);
    expect(g.cell).toBeLessThan(90);
  });
});
