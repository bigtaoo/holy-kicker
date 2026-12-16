import { describe, expect, it, vi } from 'vitest';
import { weChatUpdates } from './weChatUpdates';

function manager() {
  const cb: { check?: (r: { hasUpdate: boolean }) => void; ready?: () => void; failed?: () => void } = {};
  const m: WxUpdateManager = {
    onCheckForUpdate: (f) => (cb.check = f),
    onUpdateReady: (f) => (cb.ready = f),
    onUpdateFailed: (f) => (cb.failed = f),
    applyUpdate: vi.fn(),
  };
  return { m, cb };
}

describe('weChatUpdates', () => {
  it('offers nothing where the base library has no update manager', () => {
    expect(weChatUpdates(undefined)).toBeUndefined();
  });

  it('offers the update once WeChat has downloaded it, and restarts into it', async () => {
    const { m, cb } = manager();
    const u = weChatUpdates(m)!;
    const asked = u.check();
    cb.check!({ hasUpdate: true });
    cb.ready!();
    const offer = (await asked)!;
    expect(offer.version).toBe('');
    const seen: number[] = [];
    await offer.install((f) => seen.push(f));
    expect(seen).toEqual([1]);
    expect(m.applyUpdate).toHaveBeenCalledOnce();
    // a later check (back from the background) offers it again
    expect(await u.check()).toBe(offer);
  });

  it('offers nothing when there is no new version or its download fails', async () => {
    const none = manager();
    const a = weChatUpdates(none.m)!;
    const asked = a.check();
    none.cb.check!({ hasUpdate: false });
    expect(await asked).toBeNull();
    const failed = manager();
    const b = weChatUpdates(failed.m)!;
    failed.cb.check!({ hasUpdate: true });
    failed.cb.failed!();
    expect(await b.check()).toBeNull();
    expect(failed.m.applyUpdate).not.toHaveBeenCalled();
  });

  it('gives up waiting on a silent WeChat, and hears a late answer next time', async () => {
    vi.useFakeTimers();
    try {
      const { m, cb } = manager();
      const u = weChatUpdates(m, 1000)!;
      const asked = u.check();
      vi.advanceTimersByTime(1000);
      expect(await asked).toBeNull();
      cb.ready!();
      expect(await u.check()).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
