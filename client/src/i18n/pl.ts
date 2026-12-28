import type { en } from './en';
import type { Table } from './index';
import { runPl } from './run/pl';
import { metaPl } from './meta/pl';
import { optionsPl } from './options/pl';

// Polish.
export const pl: Table<typeof en> = {
  lang: { name: 'Polski' },
  boot: {
    healthAdvice: 'Nie dla szkodliwych i pirackich gier.\nChroń się i uważaj na oszustwa.\nGraj z umiarem; zbyt dużo grania szkodzi zdrowiu.\nPlanuj swój czas i ciesz się zdrowym życiem.',
  },
  gate: {
    stop: 'Ta wersja gry ma problem.\nWróć trochę później.',
    reload: 'Jest nowa wersja gry.',
    reloadNow: 'Odśwież',
  },
  common: {
    continue: 'Dalej',
    back: 'Wróć',
    listSep: ', ',
    locked: 'Zablokowane',
    keyEnter: 'Enter',
    keyEsc: 'Esc',
    rotate: 'Obróć telefon pionowo',
  },
  lobby: {
    clearFor: 'Ukończ, by odblokować: {list}',
    nextBlessing: '★ {have}/{need}: {stats} w każdej rozgrywce',
    level: 'Poz. {level}',
    play: 'GRAJ',
    best: 'Rekord: fala {wave}',
    notPlayed: 'Jeszcze nie grano',
    cleared: 'Ukończono',
    grit: 'Zawziętość ×{n}: +{attack}% ataku, +{hp}% zdrowia',
    normal: 'Normalny',
    hard: 'Trudny',
    hardTitle: 'Trudny {n}: {name}',
    starRule: 'Wygraj · Bez upadku · PŻ {n}%+',
    stageLocked: 'Najpierw ukończ {stage}',
    trialStages: 'Poziomy ukończone w tym sezonie: {n} z {total}',
  },
  arena: {
    title: 'Arena',
    about: 'Niekończące się fale w murach. Wrogowie wlewają się przez bramy, a wskrzeszeń nie ma.',
    best: 'Rekord: fala {wave} · {time}',
    perMinute: '+{n} za każdą przetrwaną minutę',
    wave: 'Arena · fala {wave}',
    survived: 'Przetrwano {time}',
  },
  monk: {
    playing: 'W grze',
    joined: '{name} dołącza do ciebie!',
    kicker: { stats: 'Szansa na kryt +{crit}%, leczy {regen}% zdrowia/s' },
    fat: { stats: 'Zdrowie +{hp}%, szybkość −{speed}%' },
    novice: { stats: 'Szybkość +{speed}%, XP +{xp}%' },
    own: 'Własna karta: {name} — {desc}',
    cardOnly: 'Tylko {monk}',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Sklep',
    gear: 'Ekwipunek',
    play: 'Graj',
    codex: 'Kodeks',
    unlockLevel: 'Odblokowanie na poz. {level}',
    unlockFirstRun: 'Odblokowanie po pierwszej rozgrywce',
  },
  ...runPl,
  ...metaPl,
  ...optionsPl,
};
