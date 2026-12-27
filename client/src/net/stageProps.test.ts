import { DEFAULT_RUN, Engine, stageConfig, type RunConfig, type SimEvent } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { runLeave } from './leaveProps';
import { doorProps, stageEndProps, stageFields, stageProps } from './stageProps';

const door = (yard: number, sign: string) => ({ type: 'doorTaken', yard, sign }) as unknown as SimEvent;

/** A run's state at its start. */
function state(config: Partial<RunConfig>) {
  return new Engine({ ...DEFAULT_RUN, ...config }).state;
}

describe('a run with no stage', () => {
  it.each<[string, Partial<RunConfig>]>([
    ['in the open field', { waves: 50 }],
    ['in the arena', { waves: 999, arena: true }],
    ['in the prototype yards', { waves: 20, yard: 'five', firstRun: true }],
    ['in the single prototype yard', { waves: 20, yard: 'single' }],
  ])('%s says nothing of one', (_, config) => {
    const s = state(config);
    expect(stageProps(s)).toEqual({});
    expect(stageFields(s)).toEqual({});
    expect(stageEndProps(s)).toEqual({});
    expect(doorProps(s, door(1, 'coin'))).toBeNull();
    expect(runLeave(s, 1, 0, null)).not.toHaveProperty('stage');
  });
});

describe('a stage run', () => {
  const stage = () => {
    const s = state({ ...stageConfig(3, 2), hard: true });
    const run = s.yard!.stage!;
    run.offers = [['coin', 'elite'], ['blood', 'sutra']];
    run.taken = ['elite', 'blood'];
    run.cleared = 2;
    return s;
  };

  it('names its stage, and at its end the yards cleared and the doors taken', () => {
    const s = stage();
    expect(stageProps(s)).toEqual({ stage: 2 });
    expect(stageFields(s)).toEqual({ stage: 2, yards: 2, doors: ['elite', 'blood'] });
    // the entry keeps its own list: the run may go on
    expect(stageFields(s).doors).not.toBe(s.yard!.stage!.taken);
    expect(stageEndProps(s)).toEqual({ stage: 2, yards: 2, doors: 'elite,blood' });
    expect(runLeave(s, 3, 5, null)).toEqual({ chapter: 3, stage: 2, wave: s.wave, level: 1, kills: 5, card: false });
  });

  it('says it cleared nothing when it fell in the first yard', () => {
    expect(stageEndProps(state(stageConfig(1, 5)))).toEqual({ stage: 5, yards: 0, doors: '' });
  });

  it('tells each door by the yard it left, with the signs that yard offered', () => {
    const s = stage();
    expect(doorProps(s, door(1, 'elite'))).toEqual({ chapter: 3, hard: true, stage: 2, yard: 1, signs: 'coin,elite', took: 'elite' });
    expect(doorProps(s, door(2, 'blood'))).toEqual({ chapter: 3, hard: true, stage: 2, yard: 2, signs: 'blood,sutra', took: 'blood' });
  });

  it("is silent on the hall's door, which offers no choice, and on every other event", () => {
    const s = stage();
    expect(doorProps(s, door(4, 'hall'))).toBeNull();
    expect(doorProps(s, { type: 'holyKick', owner: 0 } as unknown as SimEvent)).toBeNull();
  });
});
