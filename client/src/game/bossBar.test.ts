import { afterEach, describe, expect, it } from 'vitest';
import { loadLocale, setLocale, t } from '../i18n';
import { installHeadless } from '../testkit/headless';
import { setMotionInstant } from '../ui/motion/policy';
import { BossBar } from './bossBar';

installHeadless();
// zh is fetched like every language past English (i18n/more.ts): in hand before the tests run
await loadLocale('zh');

describe('BossBar', () => {
  afterEach(() => {
    setLocale('en');
    setMotionInstant(true);
  });

  it("does not carry the last boss's hit flash onto a new one", () => {
    setMotionInstant(false);
    const bar = new BossBar('boss.carp');
    const hit = bar.view.children[2];
    bar.set(10, 10);
    bar.set(5, 10);
    expect(hit.alpha).toBeGreaterThan(0);
    bar.set(20, 20);
    expect(hit.alpha).toBe(0);
  });

  it('reads its name again after a language switch in the pause menu', () => {
    const bar = new BossBar('boss.twins');
    const name = () => (bar.view.children[1] as unknown as { text: string }).text;
    expect(name()).toBe(t('boss.twins'));
    setLocale('zh');
    bar.set(5, 10);
    expect(name()).toBe(t('boss.twins'));
    expect(name()).not.toBe(t('boss.demon'));
  });

  it('renames to another key', () => {
    const bar = new BossBar('boss.carp');
    bar.rename('boss.carpEmpowered');
    expect((bar.view.children[1] as unknown as { text: string }).text).toBe(t('boss.carpEmpowered'));
  });
});
