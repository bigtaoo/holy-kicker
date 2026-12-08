import type { Container } from 'pixi.js';
import { t } from '../../i18n';
import { settingsPanel, type SettingsActions, type SettingsPage } from '../panels/settingsPanel';

// The lobby's settings panel (settingsPanel.ts): every switch that changes how the lobby looks
// redraws it, and a copied id says so in a toast under the panel.

export interface LobbySettingsHost {
  /** The account page is open instead of the main one. */
  accountOpen: boolean;
  openAccount(open: boolean): void;
  /** The controls, accessibility or credits page open instead of the main one. */
  page: SettingsPage | null;
  openPage(page: SettingsPage | null): void;
  close(): void;
  relayout(): void;
  toast(text: string): void;
  /** The account page's gift code row; unset where codes are not offered. */
  redeem?(): void;
}

export function lobbySettings(
  w: number,
  h: number,
  set: Omit<SettingsActions, 'close'>,
  privacy: SettingsActions['privacy'],
  reminders: SettingsActions['reminders'],
  host: LobbySettingsHost,
): Container {
  return settingsPanel(w, h, {
    ...set,
    privacy,
    reminders,
    // the toast stands below the panel, where the tab bar is
    copyId: set.copyId && ((id) => set.copyId!(id).then((ok) => {
      host.toast(t(ok ? 'settings.idCopied' : 'settings.idCopyFailed'));
      return ok;
    })),
    setVolume: (v) => {
      set.setVolume(v);
      host.relayout();
    },
    setMusic: (v) => {
      set.setMusic(v);
      host.relayout();
    },
    setQuality: (m) => {
      set.setQuality(m);
      host.relayout();
    },
    setShake: (on) => {
      set.setShake(on);
      host.relayout();
    },
    haptics: set.haptics && {
      on: set.haptics.on,
      set: (on) => {
        set.haptics!.set(on);
        host.relayout();
      },
    },
    redeem: host.redeem && (() => host.redeem!()),
    accountOpen: host.accountOpen,
    openAccount: (open) => host.openAccount(open),
    page: host.page,
    openPage: (page) => host.openPage(page),
    toast: (text) => host.toast(text),
    close: () => host.close(),
  });
}
