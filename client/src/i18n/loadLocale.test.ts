import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLocale, loadLocale, localeName, setLocale, t } from './index';

// A language past English is fetched (i18n/more.ts) and may fail to come, offline say: t() reads
// English meanwhile, a failed fetch leaves English in place and a later pick tries again.
const fails = vi.hoisted(() => ({ left: 1 }));
vi.mock('./more', async (original) => {
  const real = await original<typeof import('./more')>();
  const zh = real.MORE.zh!;
  return {
    ...real,
    MORE: {
      ...real.MORE,
      zh: () => (fails.left-- > 0 ? Promise.reject(new Error('offline')) : zh()),
    },
  };
});

describe('loadLocale', () => {
  afterEach(() => setLocale('en'));

  it('has English in hand before any fetch', async () => {
    expect(await loadLocale('en')).toBe(true);
    expect(localeName('zh')).toBe('简体中文');
  });

  it('reads English until a language comes, keeps it after a failed fetch and tries again later', async () => {
    setLocale('zh');
    expect(t('common.back')).toBe('Back');
    setLocale('en');
    expect(await loadLocale('zh')).toBe(false);
    expect(getLocale()).toBe('en');
    expect(await loadLocale('zh')).toBe(true);
    setLocale('zh');
    expect(t('common.back')).toBe('返回');
  });
});
