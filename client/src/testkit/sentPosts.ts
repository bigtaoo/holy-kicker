/** What the client posts to a stubbed server (boardServer.ts), kept as sent, and its events checked as the server checks them. */
import { vi } from 'vitest';
import type { EventName, PropValue } from '@hk/protocol';
import { checkBatch } from '../../../server/src/rules';

export interface SentPosts {
  /** Every post's path and body, in order. */
  readonly posts: { path: string; body: unknown }[];
  /** The props of every event named `e` sent so far; throws when the server would refuse a batch. */
  events(e: EventName): Record<string, PropValue>[];
  /** The bodies posted to `path`. */
  to(path: string): unknown[];
}

/** Wraps the stubbed fetch in place, so call it after boardServer(). */
export function sentPosts(api: string): SentPosts {
  const posts: SentPosts['posts'] = [];
  const answer = globalThis.fetch;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    if (init.method === 'POST') posts.push({ path: url.slice(api.length), body: JSON.parse(init.body as string) });
    return answer(url, init);
  });
  const to = (path: string) => posts.filter((p) => p.path === path).map((p) => p.body);
  return {
    posts,
    to,
    events: (e) =>
      to('/v1/events').flatMap((body) => {
        const r = checkBatch(body, Date.now());
        if (!r.ok) throw new Error(`the server refuses the batch (${r.reason}): ${JSON.stringify(body)}`);
        return r.value.events.filter((x) => x.e === e).map((x) => x.p ?? {});
      }),
  };
}
