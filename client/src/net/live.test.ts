import { describe, expect, it } from 'vitest';
import type { LiveEvent } from '@hk/protocol';
import { MemoryStore } from '../meta/saveStore';
import { cachedLive, LIVE_KEY, refreshLive } from './live';

const fair: LiveEvent = { id: 'fair', template: 'lanterns', from: 20261221, to: 20270104 };

describe('the event schedule on the device', () => {
  it('keeps what the server sent and falls back to it when the server does not answer', async () => {
    const store = new MemoryStore();
    expect(cachedLive(store)).toBeNull();
    expect(await refreshLive(async () => null, store)).toBeNull();
    expect(await refreshLive(async () => [fair], store)).toEqual([fair]);
    expect(await refreshLive(async () => null, store)).toEqual([fair]);
    expect(await refreshLive(() => Promise.reject(new Error('down')), store)).toEqual([fair]);
    // an empty answer is an answer: the operator ended everything
    expect(await refreshLive(async () => [], store)).toEqual([]);
    expect(cachedLive(store)).toEqual([]);
  });

  it('drops a stored schedule that no longer reads', () => {
    const store = new MemoryStore();
    store.setItem(LIVE_KEY, '{not json');
    expect(cachedLive(store)).toBeNull();
    store.setItem(LIVE_KEY, JSON.stringify({ events: [fair, { id: 'X', template: 'lanterns', from: 1, to: 2 }] }));
    expect(cachedLive(store)).toEqual([fair]);
  });
});
