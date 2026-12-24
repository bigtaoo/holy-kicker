import { beforeAll, describe, expect, it } from 'vitest';
import { CORGI } from './corgi';
import { MORE as CORGI_MORE } from './corgi/more';
import { en } from './en';
import type { Locale } from './index';
import { MONK } from './monk';
import { MORE as MONK_MORE } from './monk/more';
import { MORE } from './more';
import { overlay } from './overlay';

// No string missing in any language (docs/design.md "Localization"): each build lays its theme's
// words over the shared table of a language and reads every string from that one table, with no
// English to fall back on. So every language must name every key the game reads, in that
// language: a string still in English is a gap unless EXEMPT says why it stays so.

type Node = { [key: string]: string | Node };

function leaves(node: object, prefix = ''): string[] {
  return Object.entries(node).flatMap(([k, v]) => (typeof v === 'string' ? [`${prefix}${k}`] : leaves(v, `${prefix}${k}.`)));
}

function at(node: object, key: string): string | undefined {
  let n: unknown = node;
  for (const part of key.split('.')) n = (n as Node | undefined)?.[part];
  return typeof n === 'string' ? n : undefined;
}

type Theme = 'monk' | 'corgi';
const ALL = 'zh de fr es it pt pl ru ja ko vi tr th id';
const PAST_ZH = 'de fr es it pt pl ru ja ko vi tr th id';

/**
 * Strings that stay as in English, by why: each key (`*` standing for one part of it) maps to the
 * languages where it does (`*`: all), in the theme the group names (both if none). The test holds
 * each one: once a string is translated, its exemption has to go.
 */
const EXEMPT: { why: string; theme?: Theme; keys: Record<string, string> }[] = [
  { why: 'a platform service', keys: { 'settings.gameCenter': '*' } },
  { why: "the game's name", theme: 'monk', keys: { 'shareCard.game': '*' } },
  { why: "the game's name", theme: 'corgi', keys: { 'shareCard.game': PAST_ZH } },
  {
    why: 'the labels printed on keys and pads',
    keys: {
      'codes.placeholder': 'de fr',
      'common.keyEnter': 'pt pl ru ja vi tr th id',
      'common.keyEsc': 'zh de es it pt pl ru ja ko vi tr th id',
      'controls.gamepad': 'de id',
      'controls.key.alt': '*',
      'controls.key.backspace': 'it pt pl ru vi th id',
      'controls.key.ctrl': 'zh fr es it pt pl ru ja ko vi tr th id',
      'controls.key.num': 'de es it pt pl ru vi tr th id',
      'controls.key.shift': 'zh pt pl ru ja ko vi tr th id',
      'controls.key.space': 'vi',
      'controls.key.tab': '*',
      'controls.pad.select': 'zh de fr es it pt pl ru vi tr th id',
      'controls.pad.start': 'zh de fr es it pt pl ru vi tr th id',
    },
  },
  {
    why: 'game shorthand these languages use as is (Lv., XP, OK, Top, ×)',
    keys: {
      'card.level': 'zh ja ko vi th id',
      'card.step.xp': 'fr pt pl th id',
      'challenge.top': 'fr es it pt pl vi id',
      'codex.recipe': 'zh ja ko vi th id',
      'haul.ok': 'de fr es it pt pl ja vi id',
      'lobby.level': 'zh ja ko vi th id',
      'patrol.time': 'it pt',
      'run.level': 'zh ja ko vi th id',
      'stat.xp': 'fr pt pl th id',
      'weekly.half': 'fr es it pt pl vi id',
      'weekly.speed': 'de fr es it pt pl ru vi tr th id',
      'weekly.tenth': 'fr es it pt pl vi id',
      'weekly.three': 'de fr es it pt pl vi id',
    },
  },
  {
    why: 'the same word in these languages',
    keys: {
      'access.hand': 'de',
      'access.normal': 'de es pt tr id',
      'access.stick': 'de fr es it pt pl tr id',
      'access.system': 'de pl',
      'arena.title': 'de es it pt pl tr id',
      'build.map': 'fr',
      'build.tab': 'de fr es it pt id',
      'card.area': 'it id',
      'challenge.tileUpdate': 'de',
      'codex.title': 'fr',
      'controls.action.pause': 'de fr',
      'dye.name.bronze': 'de fr pt',
      'dye.name.coral': 'es pt',
      'dye.name.gold': 'de',
      'dye.name.rose': 'fr',
      'dye.name.sand': 'de',
      'foes.boss': 'zh de fr it pl',
      'foes.elite': 'de pt',
      'lobby.normal': 'de fr es pt tr id',
      'mastery.base': 'es it pt',
      'patrol.title': 'pl',
      'privacy.link': 'it',
      'run.eliteBar': 'de pt',
      'run.switch.haptics': 'de fr',
      'settings.auto': 'de fr es it pt pl',
      'settings.version': 'de fr',
      'spell.talisman.count': 'fr',
      'tab.codex': 'fr',
      'update.version': 'de fr',
      'weekly.pause': 'de fr',
    },
  },
  {
    why: "the monk's words that are the same in these languages, and Chinese names kept in pinyin",
    theme: 'monk',
    keys: {
      'achieve.reward': 'fr es pt',
      'currency.jade': 'de fr es pt',
      'foe.chaser.name': 'de fr es it pt pl tr id',
      'foe.mosquito.name': 'es pt',
      'foe.wuchang.name': 'de fr es it pt pl tr id',
      'haul.jade': 'de fr es pt',
      'inscribe.title': 'fr',
      'passive.karma.name': 'de fr es it pl tr id',
      'shop.price': 'fr es pt',
      'site.sign.elite': 'de pt',
      'site.sign.sutra': 'de es fr id it pl pt tr',
      'technique.label': 'fr',
      'train.progress': 'de',
    },
  },
  {
    why: "the corgi's names (its dogs, its ranks) and its words the same in these languages",
    theme: 'corgi',
    keys: {
      'board.title': 'de id',
      'boss.demon': 'de es it id',
      'boss.judge': 'de id',
      'card.awaken': 'de id',
      'card.beads': 'fr es pt',
      'dye.name.butter': 'de',
      'inscribe.card': 'de es it pt pl vi tr id',
      'inscribe.goal': 'de id',
      'inscribe.title': 'de fr es pt',
      'lamps.titles.t5': 'fr',
      'lamps.titles.t7': 'de pt pl',
      'lamps.titles.t8': 'fr',
      'lamps.titles.t9': 'de es pt tr',
      'lobby.chapterTitle': 'de id',
      'lobby.guest': 'fr',
      'monk.fat.name': 'de fr es it vi id',
      'monk.kicker.name': 'de fr es it vi id',
      'monk.novice.name': 'de fr es it vi id',
      'shrine.insight.name': 'id',
      'spell.halo.count': 'fr pt',
      'story.monk': 'fr it',
      'tab.train': 'de fr',
      'tier.6': 'tr id',
    },
  },
  {
    why: 'the corgi\'s words of corgi/foes.ts past English and Chinese: the theme is frozen (docs/reskin.md "Frozen")',
    theme: 'corgi',
    keys: Object.fromEntries(
      ['foe.*.name', 'foe.*.line', 'shareCard.text', 'event.*.*', 'back.title'].map((k) => [k, PAST_ZH]),
    ),
  },
  {
    why: 'the corgi\'s cards and synergies of engine 65 past English and Chinese: the theme is frozen (docs/reskin.md "Frozen")',
    theme: 'corgi',
    keys: Object.fromEntries(
      [
        ...['spell', 'evolve'].flatMap((b) => ['lions', 'wooden', 'lanterns'].map((c) => `${b}.${c}.*`)),
        ...['oil', 'quell', 'vow'].map((c) => `passive.${c}.*`),
        ...['spell', 'big', 'summon'].flatMap((c) => [`card.step.${c}`, `stat.${c}`]),
        'synergy.*',
        'synergy.*.*',
      ].map((k) => [k, PAST_ZH]),
    ),
  },
  {
    why: 'the corgi\'s three own cards of engine 68 past English and Chinese: the theme is frozen (docs/reskin.md "Frozen")',
    theme: 'corgi',
    keys: Object.fromEntries(
      [...['inch', 'stomp', 'wind'].map((c) => `passive.${c}.*`),
        ...['critHit', 'stomp', 'stride'].flatMap((c) => [`card.step.${c}`, `stat.${c}`])].map((
          k,
        ) => [k, PAST_ZH]),
    ),
  },
  {
    why:
      'the corgi\'s wayside sites and hazard totems of engine 67 past English and Chinese: the theme is frozen (docs/reskin.md "Frozen")',
    theme: 'corgi',
    keys: Object.fromEntries(['site.*', 'site.*.*', 'site.*.*.*'].map((k) => [k, PAST_ZH])),
  },
];

/** Strings with no word in them (numbers, signs, placeholders) say the same in every language. */
const wordless = (s: string) => !/\p{L}/u.test(s.replace(/\{[^}]*\}/g, ''));

const matches = (pattern: string, key: string) => new RegExp(`^${pattern.replace(/\./g, '\\.').replace(/\*/g, '[^.]+')}$`).test(key);
const langsOf = (langs: string) => (langs === '*' ? ALL : langs).split(' ') as Locale[];
const exempt = (theme: string, l: Locale, key: string) =>
  EXEMPT.some((e) =>
    (!e.theme || e.theme === theme) && Object.entries(e.keys).some(([p, langs]) => matches(p, key) && langsOf(langs).includes(l))
  );

const THEMES = { monk: { now: MONK, more: MONK_MORE }, corgi: { now: CORGI, more: CORGI_MORE } };
/** Each theme's whole table of each language, as its build reads it (all but en fetched, i18n/more.ts). */
const WHOLE: Record<string, Partial<Record<Locale, object>>> = {
  monk: { en: overlay(en, MONK.en) },
  corgi: { en: overlay(en, CORGI.en) },
};

describe('every language', () => {
  beforeAll(async () => {
    for (const [theme, { more }] of Object.entries(THEMES)) {
      for (const [l, load] of Object.entries(MORE) as [Locale, () => Promise<object>][]) {
        WHOLE[theme][l] = overlay(await load(), (await more[l]?.()) ?? {});
      }
    }
  }, 60_000); // 30 table imports; a loaded machine (other checks running) needs more than the default 10 s

  it('names every key the game reads, in both themes', () => {
    for (const [theme, tables] of Object.entries(WHOLE)) {
      const keys = leaves(tables.en!).sort();
      expect(Object.keys(tables).length, theme).toBe(15);
      for (const [l, table] of Object.entries(tables)) {
        const have = new Set(leaves(table));
        expect(keys.filter((k) => !have.has(k) || at(table, k) === ''), `${theme} ${l} missing`).toEqual([]);
      }
    }
  });

  it('leaves no string in English but those EXEMPT lists', () => {
    for (const [theme, tables] of Object.entries(WHOLE)) {
      const source = tables.en!;
      for (const [l, table] of Object.entries(tables) as [Locale, object][]) {
        if (l === 'en') continue;
        const english = leaves(source).filter((k) => {
          const s = at(table, k)!;
          return s === at(source, k) && !wordless(s) && !exempt(theme, l, k);
        });
        expect(english.map((k) => `${k}: ${at(table, k)}`), `${theme} ${l}`).toEqual([]);
      }
    }
  });

  it('needs every exemption it lists', () => {
    for (const e of EXEMPT) {
      const unused = Object.entries(e.keys).flatMap(([p, langs]) =>
        langsOf(langs).filter((l) =>
          !Object.entries(WHOLE).every(([theme, tables]) =>
            (e.theme !== undefined && e.theme !== theme)
            || leaves(tables.en!).some((k) => matches(p, k) && at(tables[l]!, k) === at(tables.en!, k))
          )
        ).map((l) => `${p} ${l}`)
      );
      expect(unused, e.why).toEqual([]);
    }
  });
});
