import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CodeDoc, LiveVault } from './liveVault';
import type { LiveEvent } from './protocol';
import type { Open } from './storeContract';

// What every LiveVault must do, whichever keeps the data: storeParity.test.ts runs this against
// MemoryLiveVault always and MongoLiveVault when a test Mongo is reachable.

const AT = Date.parse('2026-12-07T12:00:00Z');
const doc = (id: string, o: Partial<CodeDoc> = {}): CodeDoc => ({ id, hash: `h-${id}`, group: id, hint: 'ABC', reward: { copper: 100 },
  uses: 2, used: 0, at: AT, ...o });
const ev = (id: string, o: Partial<LiveEvent> = {}): LiveEvent => ({ id, template: 'lanterns', from: 20261221, to: 20270104, ...o });

export function liveVaultContract(name: string, open: Open<LiveVault>): void {
  describe(`${name} (live vault contract)`, () => {
    let cur: { it: LiveVault; done?: () => Promise<void> } | null = null;
    beforeEach(async () => {
      cur = await open();
    });
    afterEach(async () => {
      await cur?.done?.();
      cur = null;
    });
    const v = () => cur!.it;

    it('keeps codes all or none, finds them by hash and lists them', async () => {
      expect(await v().addCodes([doc('a0000001', { note: 'stream', from: 20261201, to: 20261231, game: 'monk' })])).toBe(true);
      expect(await v().addCodes([doc('a0000002'), doc('a0000003', { hash: 'h-a0000001' })])).toBe(false);
      expect(await v().codes()).toHaveLength(1);
      expect(await v().codeByHash('h-a0000001')).toEqual(doc('a0000001', { note: 'stream', from: 20261201, to: 20261231, game: 'monk' }));
      expect(await v().codeByHash('h-none')).toBeNull();
      expect(await v().addCodes([doc('b0000001', { group: 'b0000000', uses: 1 }), doc('b0000002', { group: 'b0000000', uses: 1 })])).toBe(
        true,
      );
      expect((await v().codes()).map((d) => d.id).sort()).toEqual(['a0000001', 'b0000001', 'b0000002']);
    });

    it('rolls back only what the refused call kept: an older code with a clashing id stays', async () => {
      await v().addCodes([doc('a0000001', { uses: 5 })]);
      await v().use('a0000001');
      // the first two go in before the clash on a0000001's id, so they are the ones taken back
      expect(
        await v().addCodes([doc('c0000001', { group: 'c0000000' }), doc('c0000002', { group: 'c0000000' }),
          doc('a0000001', { hash: 'h-new', group: 'c0000000' })]),
      ).toBe(false);
      expect(await v().codes()).toEqual([doc('a0000001', { uses: 5, used: 1 })]);
      // and on a clashing hash after one new code
      expect(await v().addCodes([doc('d0000001'), doc('d0000002', { hash: 'h-a0000001' })])).toBe(false);
      expect((await v().codes()).map((d) => d.id)).toEqual(['a0000001']);
      expect(await v().codeByHash('h-a0000001')).toEqual(doc('a0000001', { uses: 5, used: 1 }));
    });

    it('takes uses up to the most and no further, and stops a group', async () => {
      await v().addCodes([doc('a0000001'), doc('b0000001', { group: 'b0000000' }), doc('b0000002', { group: 'b0000000' })]);
      expect(await v().use('a0000001')).toBe(true);
      expect(await v().use('a0000001')).toBe(true);
      expect(await v().use('a0000001')).toBe(false);
      expect(await v().use('nope0000')).toBe(false);
      expect((await v().codeByHash('h-a0000001'))?.used).toBe(2);
      expect(await v().stopGroup('b0000000')).toBe(true);
      expect(await v().stopGroup('none0000')).toBe(false);
      expect((await v().codes()).filter((d) => d.stopped).map((d) => d.id).sort()).toEqual(['b0000001', 'b0000002']);
    });

    it('lets a tag claim a group once, gives a claim back and forgets a tag', async () => {
      expect(await v().claimedAt('g1', 'tagA')).toBeNull();
      expect(await v().claim('g1', 'tagA', AT)).toBe(true);
      expect(await v().claim('g1', 'tagA', AT + 5)).toBe(false);
      // a refused claim keeps the first one's time
      expect(await v().claimedAt('g1', 'tagA')).toBe(AT);
      expect(await v().claim('g1', 'tagB', AT)).toBe(true);
      expect(await v().claim('g2', 'tagA', AT)).toBe(true);
      await v().unclaim('g1', 'tagB');
      expect(await v().claim('g1', 'tagB', AT)).toBe(true);
      expect(await v().forgetTag('tagA')).toBe(2);
      expect(await v().claim('g1', 'tagA', AT)).toBe(true);
    });

    it('races for the last use: one wins', async () => {
      await v().addCodes([doc('a0000001', { uses: 1 })]);
      const wins = await Promise.all(Array.from({ length: 6 }, () => v().use('a0000001')));
      expect(wins.filter(Boolean)).toHaveLength(1);
    });

    it('adds, replaces and removes events, up to the most', async () => {
      expect(await v().putLive(ev('lantern2026'), 2)).toBe(true);
      expect(await v().putLive(ev('bounty1', { template: 'bounty', from: 20261210, to: 20261212, note: 'x' }), 2)).toBe(true);
      expect(await v().putLive(ev('third'), 2)).toBe(false);
      expect(await v().putLive(ev('lantern2026', { to: 20261230 }), 2)).toBe(true);
      expect(await v().liveEvents()).toEqual([ev('bounty1', { template: 'bounty', from: 20261210, to: 20261212, note: 'x' }),
        ev('lantern2026', { to: 20261230 })]);
      expect(await v().removeLive('bounty1')).toBe(true);
      expect(await v().removeLive('bounty1')).toBe(false);
      expect((await v().liveEvents()).map((e) => e.id)).toEqual(['lantern2026']);
    });
  });
}
