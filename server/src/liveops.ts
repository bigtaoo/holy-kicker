import { adminCodes, redeem, type CodeDeps } from './codes';
import { adminLive, publicLive } from './live';
import type { Reply, Req } from './routes';

// The live-ops routes in one place (docs/live-ops.md "Gift codes" and "Events"): routes.ts sends
// every path here that isLiveops() takes, with the admin key already checked.

export const LIVEOPS_PATHS: ReadonlySet<string> = new Set(['/v1/codes/redeem', '/v1/live', '/v1/admin/codes', '/v1/admin/live']);

export interface LiveopsCtx {
  live: CodeDeps | undefined;
  salt: string;
  now: () => number;
  allow(route: string, key: string): boolean;
  tagOf(install: string): string;
  admin: boolean;
}

export async function liveopsRoute(req: Req, c: LiveopsCtx): Promise<Reply> {
  const { path, method } = req;
  if (path.startsWith('/v1/admin/') && !c.admin) return { status: 401 };
  // a server without the vault (none so far) has no codes and no events: the client keeps its shipped schedule
  if (!c.live) return { status: 404 };
  const ctx = { ...c, live: c.live };
  if (path === '/v1/codes/redeem') {
    if (method !== 'POST') return { status: 405 };
    try {
      return await redeem(req.body, ctx, req.ip);
    } catch {
      return { status: 503, body: { error: 'store' } };
    }
  }
  if (path === '/v1/live') return method === 'GET' ? publicLive(c.live.vault, c.now()) : { status: 405 };
  if (path === '/v1/admin/codes') return adminCodes(req, ctx);
  return adminLive(req, c.live.vault, c.now());
}
