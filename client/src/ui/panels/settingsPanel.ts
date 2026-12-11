import { Container, Graphics } from 'pixi.js';
import { getLocale, loadLocale, localeName, setLocale, t, type Key, type Locale } from '../../i18n';
import { QUALITY_MODES, type QualityMode } from '../../game/quality';
import type { Sound } from '../../audio/Sound';
import type { KeyValueStore } from '../../meta/saveStore';
import type { PrivacyUi } from '../../net/privacyChoice';
import type { AdPrivacy, Portal } from '../../platform/types';
import { loadSettings, updateSettings, VOLUME_STEPS } from '../../meta/settings';
import { accountOffered, accountPanel } from './accountPanel';
import { accessPanel } from './accessPanel';
import { controlsPanel } from './controlsPanel';
import { creditsPanel } from './creditsPanel';
import { HEAD_INK, choices } from './optionRows';
import type { InputHub } from '../../game/input/inputHub';
import type { Prefs } from '../../meta/prefs';
import { languagePanel } from './languagePanel';
import { fadeAway, popIn } from '../motion/panelMotion';
import type { ReminderUi } from '../shell/reminders';
import { COLORS } from '../widgets/colors';
import { backdrop, panel } from '../widgets/panel';
import { button, playTap } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { toggle } from '../widgets/toggle';
import { navAdjust } from '../layout/focusGeom';

// The settings panel, opened from the lobby's gear: language (a button to the picker,
// languagePanel.ts) beside the screen shake on or off, the sound effects' and the music's volume
// in steps (0 is off), the graphics quality, the reminders and vibration where the device has
// them, then "Account & data" (a second panel, accountPanel.ts: play data, the privacy policy,
// the play ID) beside Back, with a Game Center button while Apple's sign-in waits for a tap (iOS).
// Every change goes straight to the shell, which stores it and redraws the lobby, so the panel
// just shows the current values.

export interface SettingsActions {
  setLanguage(locale: Locale): void;
  volume(): number;
  setVolume(volume: number): void;
  music(): number;
  setMusic(volume: number): void;
  quality(): QualityMode;
  setQuality(mode: QualityMode): void;
  shake(): boolean;
  setShake(on: boolean): void;
  /** Vibration on level-ups and hits; unset where the device cannot buzz. */
  haptics?: { on: () => boolean; set: (on: boolean) => void };
  /** Where the game talks to its backend, the player's privacy answer (net/privacyChoice.ts); null offline. */
  privacy: PrivacyUi | null;
  /** Signing in to the host's account from here (Game Center); never offered elsewhere. */
  account: Pick<Portal, 'canSignIn' | 'signIn'>;
  /** The ad network's own privacy options; shown with the play-data rows. */
  adPrivacy: AdPrivacy;
  /** Copies the play ID when it is tapped (false when the host refused); unset where there is no clipboard. */
  copyId?: (id: string) => Promise<boolean>;
  /** Asks for a gift code and redeems it (giftCode.ts); unset where codes are not offered. */
  redeem?: () => void;
  /** Whether the device has lost the network now; unset where it cannot tell or no backend syncs (accountPanel.ts's offline slip). */
  offline?: () => boolean;
  /** Calls `changed` when the device gains or loses the network, returning the stop (accountPanel.ts). */
  onNetwork?: (changed: () => void) => () => void;
  /** Whether the cloud save's last pass failed with the device online; unset where no backend syncs (accountPanel.ts). */
  stalled?: () => boolean;
  /** Deletes the player's data and starts afresh (net/forgetMe.ts); unset where there is no backend. */
  forget?: () => Promise<boolean>;
  /** The iOS app's reminders (ui/shell/reminders.ts); unset where the host has no notifications. */
  reminders?: ReminderUi;
  /** The build shown at the bottom (__HK_BUILD__); tapped TESTER_TAPS times it marks the install a tester. */
  version: string;
  tester(): boolean;
  markTester(): void;
  /** The second panel is open (the lobby keeps it across redraws). */
  accountOpen?: boolean;
  openAccount?(open: boolean): void;
  /** The controls, accessibility or credits page open instead of the main one (the lobby keeps it across redraws). */
  page?: SettingsPage | null;
  openPage?(page: SettingsPage | null): void;
  /** The player's control and accessibility choices, kept in the save (meta/prefs.ts); unset where no page edits them. */
  prefs?: { get(): Prefs; set(patch: Partial<Prefs>): void };
  /** The keys and pad, for the controls page; unset on hosts without them (WeChat). */
  input?: Pick<InputHub, 'padUsed' | 'keyUsed' | 'padId' | 'capture'>;
  /** A touch screen with no mouse: the joystick and hand rows show, and the controls only once a key or pad was used. */
  touch?: boolean;
  /** The device's own reduce-motion wish. */
  systemReduced?(): boolean;
  /** A short note under the panel (a swapped binding). */
  toast?(text: string): void;
  close(): void;
}

export type SettingsPage = 'controls' | 'access' | 'credits';

/** Taps on the version line that mark the install a tester (the dashboard leaves testers out, docs/experiments.md). */
const TESTER_TAPS = 7;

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

/** The build, dim; TESTER_TAPS taps on it mark the install a tester, which the line then says. */
function versionLine(a: SettingsActions): Container {
  const text = () => (a.tester() ? t('settings.versionTester', { v: a.version }) : t('settings.version', { v: a.version }));
  const line = label(text(), 48, COLORS.dim);
  let taps = 0;
  line.eventMode = 'static';
  line.cursor = 'default';
  line.on('pointertap', () => {
    if (a.tester() || ++taps < TESTER_TAPS) return;
    a.markTester();
    line.text = text();
  });
  return line;
}

const W = 960;
const ROW = 700;
/** A landscape panel's width, for the two volume rows side by side, and the gap between them. */
const PAIR_GAP = 100;
const W_WIDE = 2 * (ROW + 160) + PAIR_GAP + 100;
/** A heading's step, a row of buttons or switches' step and a row of page buttons' step. */
const HEAD = 80;
const STEP = 130;
const PAGE_STEP = 124;
const HINT: Record<QualityMode, Key> = { auto: 'settings.autoHint', high: 'settings.highHint', saver: 'settings.saverHint' };

/** Minus, the volume steps as bars (each tappable), plus; with the focus ring on minus or plus, left and right step it. */
function volumeRow(name: string, volume: number, set: (v: number) => void): Container {
  const row = new Container();
  const step = (d: -1 | 1) => set(Math.max(0, Math.min(VOLUME_STEPS, volume + d)));
  const minus = button('−', 110, 110, () => step(-1), { fill: COLORS.panelLocked });
  const plus = button('+', 110, 110, () => step(1), { fill: COLORS.panelLocked });
  // named apart, so the ring finds the same button again once the panel is drawn anew
  minus.label = `${name}:minus`;
  plus.label = `${name}:plus`;
  navAdjust(minus, step);
  navAdjust(plus, step);
  minus.x = -(ROW + 160) / 2 + 55;
  plus.x = (ROW + 160) / 2 - 55;
  row.addChild(minus, plus);
  const span = ROW + 160 - 2 * 110 - 2 * 30;
  const bw = span / VOLUME_STEPS;
  for (let i = 1; i <= VOLUME_STEPS; i++) {
    const h = 36 + i * 14;
    const x = -span / 2 + (i - 1) * bw;
    const bar = new Graphics()
      .roundRect(x + 8, 50 - h, bw - 16, h, 10)
      .fill(i <= volume ? COLORS.saffron : COLORS.panelLocked)
      .stroke({ color: COLORS.outline, width: 6 });
    // the whole column is the hit area, so a short bar is as easy to tap as a tall one
    bar.hitArea = { contains: (px: number, py: number) => px >= x && px < x + bw && py >= -60 && py <= 60 };
    bar.eventMode = 'static';
    bar.cursor = 'pointer';
    bar.on('pointertap', () => {
      playTap();
      set(i === volume ? i - 1 : i);
    });
    row.addChild(bar);
  }
  return row;
}

/** A row's heading in a column `width` wide, on a second line where one is too short (a long language's). */
function columnHead(text: string, width: number): Container {
  return fit(
    label(text, 48, HEAD_INK, { wordWrap: true, wordWrapWidth: width, lineHeight: 54, breakWords: /^(zh|ja|ko|th)/.test(getLocale()) }),
    width,
  );
}

/** The step for a row of headings: one line's, or as many as its tallest needs. */
function headStep(heads: Container): number {
  return Math.max(HEAD, heads.height + 26);
}

/** A heading over a switch (or over nothing). */
type Switch = { name: string; head: string; on: boolean | null; set: (on: boolean) => void };

/** The reminders and the vibration, side by side when both are there, each a switch under a
 *  heading that says whether it is on. Reminders refused in the phone's settings show only the
 *  heading, since a tap here cannot undo that. */
function switchRows(a: SettingsActions, add: (c: Container, step: number) => void): void {
  const items: Switch[] = [];
  const r = a.reminders;
  if (r) {
    const state = r.state();
    items.push({ name: 'reminders', head: t(`remind.${state}`), on: state === 'blocked' ? null : state === 'on',
      set: (on) => void r.set(on) });
  }
  const v = a.haptics;
  if (v)
    items.push({ name: 'haptics', head: t(v.on() ? 'settings.hapticsOn' : 'settings.hapticsOff'), on: v.on(), set: (on) => v.set(on) });
  if (!items.length) return;
  const heads = new Container();
  const row = new Container();
  const bw = (ROW + 160 - 24 * (items.length - 1)) / items.length;
  items.forEach((s, i) => {
    const x = (i - (items.length - 1) / 2) * (bw + 24);
    const head = columnHead(s.head, bw);
    head.x = x;
    heads.addChild(head);
    if (s.on === null) return;
    const sw = toggle(s.on, bw, s.set);
    sw.label = s.name; // tests find it by name
    sw.x = x;
    row.addChild(sw);
  });
  add(heads, headStep(heads));
  if (row.children.length) add(row, STEP);
}

/** The language (a button to the picker) and, beside it, the screen shake as a switch, each
 *  under a heading of its own (the shake's says whether it is on). */
function topRow(view: Container, w: number, h: number, a: SettingsActions): { heads: Container; row: Container } {
  const heads = new Container();
  const row = new Container();
  const bw = (ROW + 160 - 24) / 2;
  const half = (bw + 24) / 2;
  const on = a.shake();
  const left = columnHead(t('settings.language'), bw);
  const right = columnHead(on ? t('settings.shakeOn') : t('settings.shakeOff'), bw);
  left.x = -half;
  right.x = half;
  heads.addChild(left, right);
  const lang = button(localeName(getLocale()), bw, 110, () => {
    const picker = popIn(languagePanel(w, h, (l) => a.setLanguage(l), () => fadeAway(picker)), w, h);
    view.addChild(picker);
  }, { fill: COLORS.panelLocked, size: 48 });
  lang.x = -half;
  const shake = toggle(on, bw, (v) => a.setShake(v));
  shake.label = 'shake'; // a switch alone: tests find it by name
  shake.x = half;
  row.addChild(lang, shake);
  return { heads, row };
}

/** The pages behind the main one that this host offers: the controls once a key or pad has been
 *  used (always where there is no touch screen), the accessibility where the save keeps it, the
 *  account where there is one, the credits everywhere. */
function settingsPages(a: SettingsActions): [string, () => void][] {
  const items: [string, () => void][] = [];
  const open = (p: SettingsPage) => () => a.openPage?.(p);
  if (a.openPage && a.input && a.prefs && (!a.touch || a.input.padUsed || a.input.keyUsed))
    items.push([t('options.controls'), open('controls')]);
  if (a.openPage && a.prefs) items.push([t('options.access'), open('access')]);
  if (a.openAccount && accountOffered(a)) items.push([t('settings.account'), () => a.openAccount!(true)]);
  if (a.openPage) items.push([t('options.credits'), open('credits')]);
  return items;
}

/** The pages as a grid, two a row in portrait and all in one row in landscape, then Back with,
 *  while Apple's sign-in waits for a tap, Game Center beside it (rarely there: Game Center signs
 *  most players in by itself). */
function bottomRows(a: SettingsActions, wide: boolean, add: (c: Container, step: number) => void): void {
  const items = settingsPages(a);
  const width = wide ? W_WIDE - 100 : ROW + 160;
  const per = wide ? Math.max(1, items.length) : 2;
  for (let i = 0; i < items.length; i += per) {
    const line = items.slice(i, i + per);
    const row = new Container();
    const bw = (width - 24 * (per - 1)) / per;
    line.forEach(([text, tap], j) => {
      const b = button(text, bw, 110, tap, { fill: COLORS.panelLocked, size: 48 });
      b.x = -width / 2 + bw / 2 + j * (bw + 24);
      // a lone last button sits in the middle
      if (line.length < per) b.x = (j - (line.length - 1) / 2) * (bw + 24);
      row.addChild(b);
    });
    add(row, PAGE_STEP);
  }
  const row = new Container();
  const back = button(t('common.back'), 400, 110, () => a.close(), { fill: COLORS.panelLocked });
  back.label = 'back';
  row.addChild(back);
  if (a.account.canSignIn()) {
    const gc = button(t('settings.gameCenter'), 400, 110, () => a.account.signIn(), { fill: COLORS.panelLocked, size: 48 });
    gc.x = -212;
    back.x = 212;
    row.addChildAt(gc, 0);
  }
  add(row, 120);
}

/** The page open instead of the main one, if any. */
function subPage(w: number, h: number, a: SettingsActions): Container | null {
  if (a.accountOpen) return accountPanel(w, h, a, () => a.openAccount?.(false));
  const back = () => a.openPage?.(null);
  const prefs = a.prefs;
  switch (a.page) {
    case 'controls':
      if (prefs && a.input) return controlsPanel(w, h, { prefs, input: a.input, toast: (s) => a.toast?.(s), back });
      return null;
    case 'access':
      if (prefs) return accessPanel(w, h, { prefs, systemReduced: () => a.systemReduced?.() ?? false, touch: !!a.touch, back });
      return null;
    case 'credits':
      return creditsPanel(w, h, back);
    default:
      return null;
  }
}

export function settingsPanel(w: number, h: number, a: SettingsActions): Container {
  const sub = subPage(w, h, a);
  if (sub) return sub;
  const view = new Container();
  view.addChild(backdrop(w, h));
  const wide = w > h;
  const box = new Container();
  box.position.set(w / 2, h / 2);
  let y = 0;
  const add = (c: Container, step: number) => {
    c.y = y + step / 2;
    box.addChild(c);
    y += step;
  };
  const heading = (text: string) => add(fit(label(text, 48, HEAD_INK), W - 80), HEAD);

  y += 20;
  add(label(t('settings.title'), 64), 100);
  const top = topRow(view, w, h, a);
  add(top.heads, headStep(top.heads));
  add(top.row, STEP);

  const volume = a.volume();
  const music = a.music();
  const sliders: [string, Container][] = [
    [volume === 0 ? t('settings.off') : t('settings.level', { n: Math.round((100 * volume) / VOLUME_STEPS) }),
      volumeRow('volume', volume, (v) => a.setVolume(v))],
    [music === 0 ? t('settings.musicOff') : t('settings.musicLevel', { n: Math.round((100 * music) / VOLUME_STEPS) }),
      volumeRow('music', music, (v) => a.setMusic(v))],
  ];
  if (wide) {
    // a landscape frame (1440 tall) has the width to set the two side by side, and not the height to stack them
    const heads = new Container();
    const row = new Container();
    sliders.forEach(([text, slider], i) => {
      const x = (i - 0.5) * (ROW + 160 + PAIR_GAP);
      const head = fit(label(text, 48, HEAD_INK), ROW + 160);
      head.x = slider.x = x;
      heads.addChild(head);
      row.addChild(slider);
    });
    add(heads, HEAD);
    add(row, STEP);
  } else {
    for (const [text, slider] of sliders) {
      heading(text);
      add(slider, STEP);
    }
  }

  const mode = a.quality();
  heading(t('settings.quality'));
  add(choices(QUALITY_MODES, (m) => t(`settings.${m}`), mode, (m) => a.setQuality(m), ROW + 160), STEP);
  const hint = label(t(HINT[mode]), 48, COLORS.dim, { wordWrap: true, wordWrapWidth: W - 60, breakWords: true });
  add(hint, hint.height + 20);

  switchRows(a, add);

  y += 10;
  bottomRows(a, wide, add);
  add(versionLine(a), 70);
  // the box is as tall as its rows, centred, and shrinks on a frame too short for it
  const boxH = y + 50;
  box.children.forEach((c) => (c.y -= boxH / 2));
  box.addChildAt(panel(wide ? W_WIDE : W, boxH), 0);
  box.scale.set(Math.min(1, (h - 40) / boxH));
  view.addChild(box);
  return view;
}
