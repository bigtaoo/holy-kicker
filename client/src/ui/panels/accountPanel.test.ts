import { describe, expect, it } from 'vitest';
import { t } from '../../i18n';
import type { PrivacyUi } from '../../net/privacyChoice';
import { installHeadless } from '../../testkit/headless';
import { findTap, tap, textsIn } from '../../testkit/testShell';
import { accountOffered, accountPanel, type AccountActions } from './accountPanel';

installHeadless();

// Settings' "Account & data" panel: which rows it shows, and that each does what it says.

const noAdPrivacy = { offered: () => false, open: () => undefined };

function privacy(log: string[]): PrivacyUi {
  return {
    asking: () => false,
    sharing: () => true,
    set: (on) => log.push(`share ${on}`),
    boards: () => false,
    setBoards: (on) => log.push(`boards ${on}`),
    openPolicy: () => log.push('policy'),
    id: () => 'abc123',
  };
}

describe('the account panel', () => {
  it('is offered for a gift code row alone, and leaves the row out where codes are not offered', () => {
    expect(accountOffered({ privacy: null, adPrivacy: noAdPrivacy })).toBe(false);
    expect(accountOffered({ privacy: null, adPrivacy: noAdPrivacy, redeem: () => undefined })).toBe(true);
    const without = accountPanel(1080, 1920, { privacy: privacy([]), adPrivacy: noAdPrivacy }, () => undefined);
    expect(textsIn(without)).not.toContain(t('codes.button'));
  });

  it('asks for a gift code, flips the switches, copies the id and goes back', async () => {
    const log: string[] = [];
    const a: AccountActions = {
      privacy: privacy(log),
      adPrivacy: noAdPrivacy,
      copyId: async (id) => (log.push(`copy ${id}`), true),
      redeem: () => log.push('redeem'),
    };
    const view = accountPanel(1080, 1920, a, () => log.push('back'));
    for (const key of ['codes.button', 'settings.shareOn', 'settings.boardsOff', 'settings.policy', 'common.back'] as const) {
      const b = findTap(view, t(key));
      expect(b, key).not.toBeNull();
      tap(b!);
    }
    tap(findTap(view, t('settings.playId', { id: 'abc123' }))!);
    await Promise.resolve();
    expect(log).toEqual(['redeem', 'share false', 'boards true', 'policy', 'back', 'copy abc123']);
  });

  it('shows the offline slip only when the device lost the network on a build with a backend', () => {
    const slip = t('settings.offlineNotice');
    const online = accountPanel(1080, 1920, { privacy: privacy([]), adPrivacy: noAdPrivacy, offline: () => false }, () => undefined);
    expect(textsIn(online)).not.toContain(slip);
    const lost = accountPanel(1080, 1920, { privacy: privacy([]), adPrivacy: noAdPrivacy, offline: () => true }, () => undefined);
    expect(textsIn(lost)).toContain(slip);
    // the privacy rows stay: they are the device's own answers
    expect(findTap(lost, t('settings.shareOn'))).not.toBeNull();
    // no backend (development, WeChat, GameDistribution): nothing would ever sync, so no promise that it will
    const adOnly = { offered: () => true, open: () => undefined };
    const none = accountPanel(1080, 1920, { privacy: null, adPrivacy: adOnly, offline: () => true }, () => undefined);
    expect(textsIn(none)).not.toContain(slip);
    expect(findTap(none, t('settings.adPrivacy'))).not.toBeNull();
  });

  it('says the save server is out of reach when the last sync failed with the device online', () => {
    const base = { privacy: privacy([]), adPrivacy: noAdPrivacy, offline: () => false };
    const stalled = accountPanel(1080, 1920, { ...base, stalled: () => true }, () => undefined);
    expect(textsIn(stalled)).toContain(t('settings.stalledNotice'));
    expect(textsIn(stalled)).not.toContain(t('settings.offlineNotice'));
    // the device offline says that instead: it is the reason, and the network's return syncs at once
    const lost = accountPanel(1080, 1920, { ...base, offline: () => true, stalled: () => true }, () => undefined);
    expect(textsIn(lost)).toContain(t('settings.offlineNotice'));
    expect(textsIn(lost)).not.toContain(t('settings.stalledNotice'));
    const fine = accountPanel(1080, 1920, { ...base, stalled: () => false }, () => undefined);
    expect(textsIn(fine)).not.toContain(t('settings.stalledNotice'));
  });

  it('brings the slip and takes it away as the network goes and comes back while open, and stops watching once closed', () => {
    const slip = t('settings.offlineNotice');
    let lost = false;
    let changed: (() => void) | null = null;
    const onNetwork = (f: () => void) => {
      changed = f;
      return () => (changed = null);
    };
    const view = accountPanel(1080, 1920, { privacy: privacy([]), adPrivacy: noAdPrivacy, offline: () => lost, onNetwork },
      () => undefined);
    expect(textsIn(view)).not.toContain(slip);
    lost = true;
    changed!();
    expect(textsIn(view)).toContain(slip);
    // the rows drawn afresh still answer taps
    expect(findTap(view, t('settings.shareOn'))).not.toBeNull();
    lost = false;
    changed!();
    expect(textsIn(view)).not.toContain(slip);
    view.destroy({ children: true });
    expect(changed).toBeNull();
  });
  it('deletes the data only after two confirmations, on a button that swaps sides, and says when the server was not reached', async () => {
    const answers: ((ok: boolean) => void)[] = [];
    const forget = () => new Promise<boolean>((done) => answers.push(done));
    const view = accountPanel(1080, 1920, { privacy: privacy([]), adPrivacy: noAdPrivacy, forget }, () => undefined);
    const at = (key: Parameters<typeof t>[0]) => findTap(view, t(key));
    tap(at('settings.forget')!);
    expect(textsIn(view)).toContain(t('settings.forgetBody'));
    const first = at('settings.forgetGo')!.getGlobalPosition().x;
    // keep goes back with nothing sent
    tap(at('settings.forgetKeep')!);
    expect(at('settings.shareOn')).not.toBeNull();
    tap(at('settings.forget')!);
    tap(at('settings.forgetGo')!);
    expect(textsIn(view)).toContain(t('settings.forgetSure'));
    expect(answers).toHaveLength(0);
    // the second delete stands where keep stood, so a double tap keeps the data
    expect(at('settings.forgetAll')!.getGlobalPosition().x).not.toBeCloseTo(first);
    expect(at('settings.forgetKeep')!.getGlobalPosition().x).toBeCloseTo(first);
    tap(at('settings.forgetAll')!);
    expect(textsIn(view)).toContain(t('settings.forgetBusy'));
    expect(answers).toHaveLength(1);
    answers[0](false);
    await new Promise((r) => setTimeout(r, 0));
    expect(textsIn(view)).toContain(t('settings.forgetFailed'));
    tap(at('common.back')!);
    expect(at('settings.forget')).not.toBeNull();
    tap(at('settings.forget')!);
    tap(at('settings.forgetGo')!);
    tap(at('settings.forgetAll')!);
    answers[1](true);
    await new Promise((r) => setTimeout(r, 0));
    expect(textsIn(view)).toContain(t('settings.forgetDone'));
  });

  it('offers no deletion without a backend', () => {
    const view = accountPanel(1080, 1920, { privacy: privacy([]), adPrivacy: noAdPrivacy }, () => undefined);
    expect(findTap(view, t('settings.forget'))).toBeNull();
  });
});
