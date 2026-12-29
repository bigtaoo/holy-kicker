import { DOORS, SIGN_IDS, STAGE, YARD, stageConfig } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { DOOR_SIGNS, EVENT_NAMES, STAGES, ranks, runBoard, runScore, stageBoardId, stageLabel, yardsFit, type RunEntry } from './protocol';
import { checkBatch, checkChallengeRun, checkRun } from './rules';

// A stage run on the wire: held to the engine's own numbers, taken whole or refused, never trimmed.

const RUN: RunEntry = { install: 'abcdefgh1234', host: 'web', build: '0.0.1', chapter: 3, hard: false, won: true, wave: 17, tenths: 3200,
  level: 20, kills: 900, monk: 'monk', relic: 'staff' };
const STAGED: RunEntry = { ...RUN, stage: 5, yards: 4, doors: ['coin', 'elite', 'sutra'] };

const NOW = 1_800_000_000_000;
const batch = (e: string, p: object) =>
  checkBatch({ install: 'abcdefgh1234', session: 'session12345', host: 'web', build: '1', locale: 'en', events: [{ e, t: NOW, p }] }, NOW);

describe('the stage wire', () => {
  it("has the engine's numbers and signs", () => {
    expect([...DOOR_SIGNS]).toEqual([...SIGN_IDS]);
    expect(STAGES.waves).toBe(stageConfig(1, 1).waves);
    expect(STAGES.count).toBe(STAGE.count);
    expect(STAGES.yardWaves).toBe(YARD.waves);
    expect(STAGES.yards * STAGES.yardWaves).toBe(STAGE.waves);
    expect(STAGES.yards - 1).toBe(STAGE.doors);
    expect(DOORS.pair).toHaveLength(2);
  });

  it('keeps every stage field of a run, and leaves a run without them as it was', () => {
    expect(checkRun(STAGED)).toEqual({ ok: true, value: STAGED });
    expect(checkRun({ ...RUN, stage: 2 })).toEqual({ ok: true, value: { ...RUN, stage: 2 } });
    const open = checkRun({ ...RUN, wave: 50 });
    expect(open).toEqual({ ok: true, value: { ...RUN, wave: 50 } });
    expect(open.ok && Object.keys(open.value)).not.toContain('stage');
  });

  it('refuses stage fields no stage run can have', () => {
    const bad: Record<string, unknown>[] = [
      { stage: 0 },
      { stage: 6 },
      { stage: '5' },
      { stage: null },
      { yards: 5 },
      { yards: 3 },
      { yards: -1 },
      { yards: 3.5 },
      { doors: 'coin,elite,sutra' },
      { doors: ['coin', 'elite'] },
      { doors: ['coin', 'elite', 'gold'] },
      { doors: ['coin', 'elite', 'sutra', 'bell'] },
      { doors: ['coin', 'elite', 'hall'] },
      { stage: undefined },
      { arena: true, chapter: 1 },
      { wave: 50 },
      { wave: 16 },
      { won: false, wave: 18 },
    ];
    for (const b of bad) expect(checkRun({ ...STAGED, ...b }).ok, JSON.stringify(b)).toBe(false);
    // an open-field run still wins on its last wave only
    expect(checkRun({ ...RUN, wave: 17 }).ok).toBe(false);
    // a challenge may be one (stageChallenge.test.ts), once its replay is there
    expect(checkChallengeRun({ challenge: 'd20261226', run: STAGED, replay: null })).toEqual({ ok: false, reason: 'bad replay' });
  });

  it('knows how many yards and doors a wave can stand at', () => {
    const fits = [[1, 0, 0], [3, 0, 0], [4, 0, 0], [4, 1, 0], [4, 1, 1], [5, 1, 1], [8, 1, 1], [8, 2, 1], [8, 2, 2], [12, 3, 2], [16, 3, 3],
      [16, 4, 3], [17, 4, 3]];
    for (const [w, y, d] of fits) expect(yardsFit(w, y, d), `${w} ${y} ${d}`).toBe(true);
    for (const [w, y, d] of [[3, 1, 1], [5, 0, 0], [5, 1, 0], [8, 2, 3], [9, 1, 1], [16, 4, 2], [17, 3, 3], [17, 4, 4]])
      expect(yardsFit(w, y, d), `${w} ${y} ${d}`).toBe(false);
    expect(yardsFit(8, 2)).toBe(true);
    expect(yardsFit(8, 0)).toBe(false);
  });

  it('puts the last stage, won, on a board of its own by clear time', () => {
    expect(runBoard(STAGED)).toBe('s3');
    expect(runBoard({ ...STAGED, hard: true, game: 'corgi' })).toBe('s3h-corgi');
    expect(stageBoardId(20, true)).toBe('s20h');
    expect(runBoard(RUN)).toBe('c3');
    expect(runScore({ ...STAGED, tenths: 3000 })).toBeGreaterThan(runScore(STAGED));
    expect(ranks(STAGED)).toBe(true);
    expect(ranks({ ...STAGED, won: false })).toBe(false);
    expect(ranks({ ...STAGED, stage: 4 })).toBe(false);
    expect(ranks({ won: false })).toBe(true);
    expect([stageLabel(3, 2, false), stageLabel(3, 2, true)]).toEqual(['3-2', 'H3-2']);
  });

  it("takes a stage run's events, and refuses a malformed one", () => {
    expect(EVENT_NAMES).toContain('door');
    const end = { chapter: 3, hard: false, stage: 2, waves: 17, wave: 9, yards: 2, doors: 'coin,elite' };
    const r = batch('run_end', end);
    expect(r.ok && r.value.events[0].p).toEqual(end);
    expect(batch('run_end', { ...end, yards: 0, doors: '' }).ok).toBe(true);
    expect(batch('run_start', { chapter: 3, stage: 2, waves: 17 }).ok).toBe(true);
    for (const b of [{ stage: 6 }, { yards: 5 }, { doors: 'coin,gold' }, { doors: 'coin,coin,coin,coin' }, { stage: undefined }])
      expect(batch('run_end', { ...end, ...b }).ok, JSON.stringify(b)).toBe(false);
    for (const e of ['perf', 'leave', 'alive', 'run_resume']) expect(batch(e, { stage: 9 }).ok, e).toBe(false);
    // a failed launch's `stage` is the step it reached
    expect(batch('anomaly', { kind: 'boot_fail', stage: 'pixi' }).ok).toBe(true);
    const door = { chapter: 3, hard: true, stage: 2, yard: 1, signs: 'coin,elite', took: 'elite' };
    const d = batch('door', door);
    expect(d.ok && d.value.events[0].p).toEqual(door);
    expect(batch('door', { ...door, signs: 'sutra', took: 'sutra' }).ok).toBe(true);
    const bad = [{ chapter: 0 }, { stage: undefined }, { yard: 4 }, { yard: undefined }, { signs: 'coin,elite,bell' }, { signs: undefined },
      { took: 'bell' }, { took: undefined }, { took: 'hall', signs: 'hall' }, { hard: 1 }];
    for (const b of bad) expect(batch('door', { ...door, ...b }).ok, JSON.stringify(b)).toBe(false);
  });
});
