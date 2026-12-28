import type { en } from './en';
import type { Table } from './index';
import { runRu } from './run/ru';
import { metaRu } from './meta/ru';
import { optionsRu } from './options/ru';

// Russian.
export const ru: Table<typeof en> = {
  lang: { name: 'Русский' },
  boot: {
    healthAdvice: 'Скажи нет вредным и пиратским играм.\nБереги себя и остерегайся мошенников.\nИграй в меру: избыток игр вредит здоровью.\nРаспределяй время и живи здоровой жизнью.',
  },
  gate: {
    stop: 'В этой версии игры есть проблема.\nЗагляни чуть позже.',
    reload: 'Вышла новая версия игры.',
    reloadNow: 'Обновить',
  },
  common: {
    continue: 'Продолжить',
    back: 'Назад',
    listSep: ', ',
    locked: 'Закрыто',
    keyEnter: 'Enter',
    keyEsc: 'Esc',
    rotate: 'Поверни телефон вертикально',
  },
  lobby: {
    clearFor: 'За прохождение: {list}',
    nextBlessing: '★ {have}/{need}: {stats} в каждом забеге',
    level: 'Ур.{level}',
    play: 'ИГРАТЬ',
    best: 'Рекорд: волна {wave}',
    notPlayed: 'Пока без забегов',
    cleared: 'Пройдено',
    grit: 'Упорство ×{n}: +{attack}% атаки, +{hp}% здоровья',
    normal: 'Обычный',
    hard: 'Сложный',
    hardTitle: 'Сложная {n}: {name}',
    starRule: 'Победа · Не упасть · ОЗ {n}%+',
    stageLocked: 'Сначала пройди {stage}',
    trialStages: 'Пройдено уровней в сезоне: {n} из {total}',
  },
  arena: {
    title: 'Арена',
    about: 'Бесконечные волны в стенах. Враги идут через ворота, воскрешений нет.',
    best: 'Рекорд: волна {wave} · {time}',
    perMinute: '+{n} за каждую минуту',
    wave: 'Арена · волна {wave}',
    survived: 'Продержались {time}',
  },
  monk: {
    playing: 'В игре',
    joined: '{name} с тобой!',
    kicker: { stats: 'Шанс крита +{crit}%, лечение {regen}% здоровья/с' },
    fat: { stats: 'Здоровье +{hp}%, скорость −{speed}%' },
    novice: { stats: 'Скорость +{speed}%, опыт +{xp}%' },
    own: 'Своя карта: {name} — {desc}',
    cardOnly: 'Только {monk}',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Лавка',
    gear: 'Вещи',
    play: 'Бой',
    codex: 'Кодекс',
    unlockLevel: 'Откроется на ур.{level}',
    unlockFirstRun: 'Откроется после первого забега',
  },
  ...runRu,
  ...metaRu,
  ...optionsRu,
};
