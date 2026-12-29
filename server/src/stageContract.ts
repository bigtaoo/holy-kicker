import { describe, expect, it } from 'vitest';
import type { ReplayWire, RunEntry } from './protocol';
import type { Store } from './store';
import { fresh, type Open } from './storeContract';

// What every Store must do with stage runs (stageWire.ts), run against both by storeParity.test.ts.

const NOW = Date.parse('2026-12-26T09:30:00Z');
const REPLAY: ReplayWire = { engine: 1, config: { seed: 1 }, wave: 17, cmds: [1, 2, 3], tick: 300, hash: 7 };

/** A won stage 3-5. */
const run = (o: Partial<RunEntry> = {}): RunEntry => ({ install: 'install00001', host: 'web', build: '1.0', chapter: 3, hard: false,
  won: true, wave: 17, tenths: 2700, level: 20, kills: 900, monk: 'novice', relic: 'staff', stage: 5, yards: 4,
  doors: ['coin', 'elite', 'medicine'], ...o });

export function stageContract(name: string, open: Open<Store>): void {
  describe(`${name}: stage boards`, () => {
    const store = fresh(open);
    const send = async (tag: string, r: RunEntry, at = NOW) => {
      const t = await store().submitRun(r, tag, REPLAY, at);
      if (t.status === 'pending') await store().settleBoardRun(t.board, tag, at, true);
      return t;
    };
    const tags = async (board: string) => (await store().board(board, 10, null)).rows.map((r) => r.tag);

    it('rank the last stage by its clear time, ties to the earlier, each install once', async () => {
      expect(await send('slow', run({ tenths: 3000 }))).toMatchObject({ board: 's3', rank: 1, status: 'pending' });
      await send('late', run({ tenths: 2500 }), NOW + 2);
      await send('early', run({ tenths: 2500 }), NOW + 1);
      expect(await tags('s3')).toEqual(['early', 'late', 'slow']);
      expect(await send('slow', run({ tenths: 3100 }), NOW + 3)).toMatchObject({ status: 'lower', rank: 3 });
      expect(await send('slow', run({ tenths: 2400 }), NOW + 4)).toMatchObject({ status: 'pending', rank: 1 });
      expect(await tags('s3')).toEqual(['slow', 'early', 'late']);
    });

    it("stand apart by chapter, mode and game, and from the open field's boards", async () => {
      await send('a', run());
      await send('b', run({ hard: true }));
      await send('c', run({ game: 'corgi' }));
      await send('d', run({ chapter: 20 }));
      // an open-field run of the same chapter, from a client that knows no stages
      await send('e', run({ stage: undefined, yards: undefined, doors: undefined, wave: 50, tenths: 9000 }));
      expect(await tags('s3')).toEqual(['a']);
      expect(await tags('s3h')).toEqual(['b']);
      expect(await tags('s3-corgi')).toEqual(['c']);
      expect(await tags('s20')).toEqual(['d']);
      expect(await tags('c3')).toEqual(['e']);
      expect(await tags('c3h')).toEqual([]);
    });

    it('take no lost run and none of the other stages, and keep nothing of them', async () => {
      const none = { board: '', rank: 0, best: false, status: 'unranked', at: NOW };
      expect(await send('a', run({ won: false, wave: 12, yards: 3 }))).toEqual(none);
      for (const stage of [1, 2, 3, 4]) expect(await send('a', run({ stage })), String(stage)).toEqual(none);
      for (const board of ['s3', 'c3', ''])
        expect(await store().board(board, 10, 'a'), board).toEqual({ board, total: 0, rows: [], mine: null });
      expect(await store().pendingResims()).toEqual([]);
    });

    it("give the operator rows by stage, apart from the open field's", async () => {
      const end = { chapter: 3, hard: false, won: true, gaveUp: false, wave: 17, waves: 17, tenths: 2400 };
      const door = { chapter: 3, hard: false, stage: 2, yard: 1, signs: 'elite,coin', took: 'coin' };
      await store().addEvents({ install: 'install00001', session: 's1', host: 'web', build: '1.0', locale: 'en', events: [
        { e: 'run_start', t: NOW, p: { chapter: 3, hard: false, stage: 2 } },
        { e: 'run_end', t: NOW, p: { ...end, stage: 2, yards: 4, doors: 'coin,elite,sutra' } },
        { e: 'run_end', t: NOW, p: { ...end, stage: 2, yards: 1, won: false, wave: 6, tenths: 700, doors: 'coin' } },
        { e: 'run_end', t: NOW, p: { ...end, stage: 5, hard: true, yards: 4 } },
        // a season trial's stage: rows of its own, and no try at the hard chapter
        { e: 'run_end', t: NOW, p: { ...end, stage: 2, hard: true, trial: true, yards: 4 } },
        { e: 'run_end', t: NOW, p: { ...end, stage: 2, hard: true, trial: true, yards: 2, won: false, wave: 9, tenths: 900 } },
        { e: 'run_end', t: NOW, p: { ...end, wave: 50, waves: 50 } },
        { e: 'door', t: NOW, p: door },
        { e: 'door', t: NOW, p: { ...door, yard: 2 } },
      ] }, NOW);
      const s = await store().stats(1, NOW, null);
      expect(s.stages).toEqual([
        { stage: '3-2', runs: 2, won: 1, gaveUp: 0, wonSecs: 240, lostSecs: 70, yards: [0, 1, 0, 0, 1],
          doors: [{ signs: 'coin,elite', took: 'coin', n: 2 }] },
        { stage: 'H3-2 trial', runs: 2, won: 1, gaveUp: 0, wonSecs: 240, lostSecs: 90, yards: [0, 0, 1, 0, 1], doors: [] },
        { stage: 'H3-5', runs: 1, won: 1, gaveUp: 0, wonSecs: 240, lostSecs: 0, yards: [0, 0, 0, 0, 1], doors: [] },
      ]);
      expect(s.boards.map((b) => [b.board, b.runs, b.won])).toEqual([['c3', 1, 1]]);
      expect(s.clears.map((c) => [c.board, c.tried])).toEqual([['c3', 1]]);
    });
  });
}
