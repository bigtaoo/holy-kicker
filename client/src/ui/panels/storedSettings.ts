import { loadLocale, setLocale, type Locale } from '../../i18n';
import type { Sound } from '../../audio/Sound';
import type { KeyValueStore } from '../../meta/saveStore';
import { loadSettings, updateSettings } from '../../meta/settings';
import type { SettingsActions } from './settingsPanel';

// What the settings panel reads and writes: the stored settings and the sound. Apart from the
// panel, since the lobby builds these as it opens and the panel is drawn on the gear's tap
// (lobbyKit.ts), so the first screen downloads only this.

/** Switches to `locale` and stores it, once its table is in (a chunk that failed to load keeps the current language). */
export async function keepLanguage(kv: KeyValueStore, locale: Locale): Promise<void> {
  if (!(await loadLocale(locale))) return;
  setLocale(locale);
  updateSettings(kv, { locale });
}

/** The panel's actions over the stored settings and the sound; a new language (once stored) or quality mode also goes to `o`. */
export function storedSettings(
  kv: KeyValueStore,
  sound: Pick<Sound, 'level' | 'musicLevel' | 'setVolume' | 'setMusicVolume'>,
  o: Pick<SettingsActions,
    'setLanguage' | 'setQuality' | 'privacy' | 'account' | 'adPrivacy' | 'copyId' | 'reminders' | 'version' | 'tester' | 'markTester'
      | 'prefs' | 'input' | 'touch' | 'systemReduced' | 'offline' | 'onNetwork' | 'stalled' | 'forget'> & { canVibrate: boolean },
): Omit<SettingsActions, 'close'> {
  return {
    setLanguage: (locale) => void keepLanguage(kv, locale).then(() => o.setLanguage(locale)),
    volume: () => sound.level,
    setVolume: (volume) => {
      sound.setVolume(volume);
      updateSettings(kv, { volume });
    },
    music: () => sound.musicLevel,
    setMusic: (music) => {
      sound.setMusicVolume(music);
      updateSettings(kv, { music });
    },
    quality: () => loadSettings(kv).quality,
    setQuality: (quality) => {
      updateSettings(kv, { quality });
      o.setQuality(quality);
    },
    shake: () => loadSettings(kv).shake,
    setShake: (shake) => updateSettings(kv, { shake }),
    haptics: o.canVibrate ? { on: () => loadSettings(kv).haptics, set: (haptics) => updateSettings(kv, { haptics }) } : undefined,
    privacy: o.privacy,
    account: o.account,
    adPrivacy: o.adPrivacy,
    copyId: o.copyId,
    reminders: o.reminders,
    version: o.version,
    tester: o.tester,
    markTester: o.markTester,
    prefs: o.prefs,
    input: o.input,
    touch: o.touch,
    systemReduced: o.systemReduced,
    offline: o.offline,
    onNetwork: o.onNetwork,
    stalled: o.stalled,
    forget: o.forget,
  };
}
