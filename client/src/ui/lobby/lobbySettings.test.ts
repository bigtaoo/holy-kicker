import { beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../i18n';
import type { SettingsActions } from '../panels/settingsPanel';
import { lobbySettings, type LobbySettingsHost } from './lobbySettings';

// The panel is stood in for: the test reads the actions lobbySettings hands it.
const got = vi.hoisted(() => ({ actions: null as any }));
vi.mock('../panels/settingsPanel', () => ({
  settingsPanel: (_w: number, _h: number, actions: unknown) => {
    got.actions = actions;
    return { kind: 'settings' };
  },
}));

function setup(extra: Partial<SettingsActions> = {}) {
  const set = {
    setLanguage: vi.fn(),
    volume: () => 1,
    setVolume: vi.fn(),
    music: () => 1,
    setMusic: vi.fn(),
    quality: () => 'auto' as never,
    setQuality: vi.fn(),
    shake: () => true,
    setShake: vi.fn(),
    privacy: null,
    account: { canSignIn: () => false, signIn: vi.fn() } as never,
    adPrivacy: {} as never,
    version: 'test',
    tester: () => false,
    markTester: vi.fn(),
    ...extra,
  } satisfies Omit<SettingsActions, 'close'>;
  const host = {
    accountOpen: true,
    openAccount: vi.fn(),
    page: null,
    openPage: vi.fn(),
    close: vi.fn(),
    relayout: vi.fn(),
    toast: vi.fn(),
  } satisfies LobbySettingsHost;
  lobbySettings(1080, 1920, set, null, undefined, host);
  return { set, host, a: got.actions as SettingsActions };
}

beforeEach(() => (got.actions = null));

describe('lobbySettings', () => {
  it('every look-changing switch passes on and relays the lobby out', () => {
    const { set, host, a } = setup();
    a.setVolume(0.5);
    a.setMusic(0.25);
    a.setQuality('saver' as never);
    a.setShake(false);
    expect(set.setVolume).toHaveBeenCalledWith(0.5);
    expect(set.setMusic).toHaveBeenCalledWith(0.25);
    expect(set.setQuality).toHaveBeenCalledWith('saver');
    expect(set.setShake).toHaveBeenCalledWith(false);
    expect(host.relayout).toHaveBeenCalledTimes(4);
  });

  it('the account page and close go to the lobby', () => {
    const { host, a } = setup();
    expect(a.accountOpen).toBe(true);
    a.openAccount!(false);
    a.close();
    expect(host.openAccount).toHaveBeenCalledWith(false);
    expect(host.close).toHaveBeenCalledOnce();
  });

  it('haptics and the copy button only where the host has them', () => {
    const { a } = setup();
    expect(a.haptics).toBeUndefined();
    expect(a.copyId).toBeUndefined();
  });

  it('haptics keep the device reading and relay the lobby out when switched', () => {
    const haptics = { on: vi.fn(() => true), set: vi.fn() };
    const { host, a } = setup({ haptics });
    expect(a.haptics!.on).toBe(haptics.on);
    a.haptics!.set(false);
    expect(haptics.set).toHaveBeenCalledWith(false);
    expect(host.relayout).toHaveBeenCalledOnce();
  });

  it('a copied id says so in a toast, and so does a refused one', async () => {
    let ok = true;
    const copyId = vi.fn(() => Promise.resolve(ok));
    const { host, a } = setup({ copyId });
    await expect(a.copyId!('abc')).resolves.toBe(true);
    expect(copyId).toHaveBeenCalledWith('abc');
    expect(host.toast).toHaveBeenLastCalledWith(t('settings.idCopied'));
    ok = false;
    await expect(a.copyId!('abc')).resolves.toBe(false);
    expect(host.toast).toHaveBeenLastCalledWith(t('settings.idCopyFailed'));
  });
});
