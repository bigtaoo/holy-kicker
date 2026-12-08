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
});
