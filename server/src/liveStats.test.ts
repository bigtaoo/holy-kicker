import { describe, expect, it } from 'vitest';
import { claimSteps, liveKeys, liveOf, tallyLive, withVault, type LiveTally } from './liveStats';
import { MemoryLiveVault, type CodeDoc, type LiveVault } from './liveVault';
import type { LiveEvent } from './protocol';
import { route, type Deps, type Req } from './routes';
import { MemoryStore } from './memoryStore';

// The live-ops numbers of GET /v1/stats (liveStats.ts, the /dash "Live ops" section). The stores'
// tallies are held to the same counts by storeContract.ts; this covers the rows and the vault's part.

const NOW = Date.parse('2026-12-22T12:00:00Z');
const ev = (id: string, o: Partial<LiveEvent> = {}): LiveEvent => ({ id, template: 'lanterns', from: 20261221, to: 20270104, ...o });
const code = (id: string, o: Partial<CodeDoc> = {}): CodeDoc => ({ id, hash: `h${id}`, group: id, hint: 'HK', reward: { jade: 60 },
  uses: 100, used: 3, at: 1, ...o });

describe('the live-ops tally', () => {
  it('keys only shares, launches from a card and event claims', () => {
    expect(liveKeys('session', {})).toEqual([]);
    expect(liveKeys('session', { via: 'invite' })).toEqual([]);
    expect(liveKeys('claim', { what: 'task' })).toEqual([]);
    expect(liveKeys('run_end', { from: 'card' })).toEqual([]);
    // a share sent without an answer (WeChat's forward) counts as gone; missing fields read '?'
    expect(liveKeys('share', { to: 'chat', from: 'results' })).toEqual(
      liveKeys('share', { to: 'chat', from: 'results', kind: '?', ok: true }),
    );
    expect(liveKeys('claim', { what: 'event', event: 'lanterns26' })).toEqual(
      liveKeys('claim', { what: 'event', event: 'lanterns26', step: 0 }),
    );
  });

  it('counts every step one claim paid, as the client sends them', () => {
    // lobbyEconomy.ts sends `steps: "0,1"` for one Claim that pays two steps
    expect(claimSteps({ steps: '0,1' })).toEqual([0, 1]);
    expect(claimSteps({ steps: '9,3,3' })).toEqual([3, 9]);
    expect(claimSteps({ steps: 4 })).toEqual([4]);
    expect(claimSteps({ step: 2 })).toEqual([2]);
    // steps sent but none valid count as none, not as step 0; a claim naming neither is step 0
    expect(claimSteps({ steps: 'x,-1,99' })).toEqual([]);
    expect(claimSteps({ steps: '' })).toEqual([]);
    expect(claimSteps({ step: 'x' })).toEqual([]);
    expect(claimSteps({ steps: '2,' })).toEqual([2]);
    expect(claimSteps({})).toEqual([0]);
    const none: LiveTally = new Map();
    tallyLive(none, 'claim', { what: 'event', event: 'lantern2026', steps: '7x' });
    expect(none.size).toBe(0);
    const t: LiveTally = new Map();
    tallyLive(t, 'claim', { what: 'event', event: 'lantern2026', steps: '0,1' });
    tallyLive(t, 'claim', { what: 'event', event: 'lantern2026', steps: '1,2' }, 2);
    expect(liveOf(t).claims).toEqual([{ event: 'lantern2026', steps: [{ step: 0, n: 1 }, { step: 1, n: 3 }, { step: 2, n: 2 }] }]);
  });

  it('adds up rows, the most sent first', () => {
    const t: LiveTally = new Map();
    tallyLive(t, 'share', { from: 'card', to: 'download', kind: 'arena', ok: true });
    tallyLive(t, 'share', { from: 'card', to: 'link', kind: 'chapter', ok: true }, 3);
    tallyLive(t, 'share', { from: 'card', to: 'link', kind: 'chapter', ok: false }, 2);
    tallyLive(t, 'session', { via: 'card' }, 4);
    tallyLive(t, 'claim', undefined);
    tallyLive(t, 'claim', { what: 'event', event: 'bounty27', step: 3 });
    tallyLive(t, 'claim', { what: 'event', event: 'aaa', step: 1 }, 2);
    expect(liveOf(t)).toEqual({
      shares: [{ from: 'card', to: 'link', kind: 'chapter', sent: 5, ok: 3 }, { from: 'card', to: 'download', kind: 'arena', sent: 1,
        ok: 1 }],
      cardOpens: 4,
      claims: [{ event: 'aaa', steps: [{ step: 1, n: 2 }] }, { event: 'bounty27', steps: [{ step: 3, n: 1 }] }],
    });
  });
});

describe("the vault's part", () => {
  const empty = liveOf(new Map());

  it("lists the game's codes and events, and which run today", async () => {
    const vault = new MemoryLiveVault();
    await vault.addCodes([code('00000001', { at: 2 }), code('00000002', { game: 'corgi' }),
      code('00000003', { game: 'monk', group: 'b1', used: 1 }), code('00000004', { group: 'b1', hash: 'x', used: 2 })]);
    await vault.putLive(ev('lanterns26'), 40);
    await vault.putLive(ev('bounty27', { template: 'bounty', from: 20270201, to: 20270215 }), 40);
    await vault.putLive(ev('corgionly', { game: 'corgi' }), 40);
    const live = await withVault(empty, vault, 'monk', NOW);
    expect(live.codes?.map((r) => [r.id, r.n, r.used])).toEqual([['00000001', 1, 3], ['b1', 2, 3]]);
    expect(live.events?.map((e) => [e.id, e.on])).toEqual([['lanterns26', true], ['bounty27', false]]);
  });

  it('leaves them out when the vault cannot be read', async () => {
    const broken = { codes: () => Promise.reject(new Error('down')), liveEvents: () => Promise.resolve([]) } as unknown as LiveVault;
    expect(await withVault(empty, broken, 'monk', NOW)).toEqual(empty);
  });

  it('rides on GET /v1/stats when the server has the vault', async () => {
    const vault = new MemoryLiveVault();
    await vault.putLive(ev('lanterns26'), 40);
    const req: Req = { method: 'GET', path: '/v1/stats', query: new URLSearchParams('days=1'), headers: { authorization: 'Bearer key' },
      body: undefined, ip: '1.2.3.4' };
    const d: Deps = { store: new MemoryStore(), tagSalt: 'salt', adminKey: 'key', now: () => NOW, allow: () => true,
      resim: { push: () => {} }, live: { vault } };
    const body = (await route(req, d)).body as { live: { events: { id: string }[]; codes: unknown[] } };
    expect(body.live.events.map((e) => e.id)).toEqual(['lanterns26']);
    expect(body.live.codes).toEqual([]);
    const bare = (await route(req, { ...d, live: undefined })).body as { live: object };
    expect(bare.live).toEqual(empty);
  });
});
