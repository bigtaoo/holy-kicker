import type { en } from './en';
import type { Locale, Table } from './index';

// The languages past English, each its own chunk fetched when a player picks it (or the save or
// the browser asks for it at boot), so the first screen carries English alone (docs/design.md
// "Localization"). Kept apart so the WeChat build, whose players read Chinese and whose main package
// is capped at 4 MB, swaps this file for one that bundles zh and nothing else (vite.wechat.config.js).
type Loader = () => Promise<Table<typeof en>>;

export const MORE: Partial<Record<Locale, Loader>> = {
  zh: () => import('./zh').then((m) => m.zh),
  de: () => import('./de').then((m) => m.de),
  fr: () => import('./fr').then((m) => m.fr),
  es: () => import('./es').then((m) => m.es),
  it: () => import('./it').then((m) => m.it),
  pt: () => import('./pt').then((m) => m.pt),
  pl: () => import('./pl').then((m) => m.pl),
  ru: () => import('./ru').then((m) => m.ru),
  ja: () => import('./ja').then((m) => m.ja),
  ko: () => import('./ko').then((m) => m.ko),
  vi: () => import('./vi').then((m) => m.vi),
  tr: () => import('./tr').then((m) => m.tr),
  th: () => import('./th').then((m) => m.th),
  id: () => import('./id').then((m) => m.id),
};

/** Each language's own name for the picker, before its table is fetched (its `lang.name`; i18n.test.ts holds them equal). */
export const MORE_NAMES: Partial<Record<Locale, string>> = {
  zh: '简体中文',
  de: 'Deutsch',
  fr: 'Français',
  es: 'Español',
  it: 'Italiano',
  pt: 'Português',
  pl: 'Polski',
  ru: 'Русский',
  ja: '日本語',
  ko: '한국어',
  vi: 'Tiếng Việt',
  tr: 'Türkçe',
  th: 'ไทย',
  id: 'Bahasa Indonesia',
};
