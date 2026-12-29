import type { en } from './en';
import type { Table } from './index';
import { runDe } from './run/de';
import { metaDe } from './meta/de';
import { optionsDe } from './options/de';

// German.
export const de: Table<typeof en> = {
  lang: { name: 'Deutsch' },
  boot: {
    healthAdvice: 'Sag Nein zu schädlichen und raubkopierten Spielen.\nSchütze dich und hüte dich vor Betrug.\nSpiel mit Maß; zu viel Spielen schadet der Gesundheit.\nTeil dir deine Zeit gut ein und lebe gesund.',
  },
  gate: {
    stop: 'Diese Version des Spiels hat ein Problem.\nBitte komm etwas später wieder.',
    reload: 'Eine neue Version des Spiels ist da.',
    reloadNow: 'Neu laden',
  },
  common: {
    continue: 'Weiter',
    back: 'Zurück',
    listSep: ', ',
    locked: 'Gesperrt',
    keyEnter: 'Eingabe',
    keyEsc: 'Esc',
    rotate: 'Dreh dein Handy hochkant',
  },
  lobby: {
    clearFor: 'Abschließen schaltet frei: {list}',
    nextBlessing: '★ {have}/{need}: {stats} in jedem Lauf',
    level: 'Stufe {level}',
    play: 'SPIELEN',
    best: 'Rekord: Welle {wave}',
    notPlayed: 'Noch nicht gespielt',
    cleared: 'Geschafft',
    grit: 'Biss ×{n}: +{attack}% ANG, +{hp}% LP',
    normal: 'Normal',
    hard: 'Schwer',
    hardTitle: 'Schwer {n}: {name}',
    starRule: 'Sieg · Nie gefallen · LP {n}%+',
    stageLocked: 'Schaffe zuerst {stage}',
    trialStages: 'Level geschafft diese Saison: {n} von {total}',
  },
  arena: {
    title: 'Arena',
    about: 'Endlose Wellen zwischen Mauern. Gegner strömen durch die Tore, und es gibt keine Wiederbelebung.',
    best: 'Bestwert: Welle {wave} · {time}',
    perMinute: '+{n} pro überlebter Minute',
    wave: 'Arena · Welle {wave}',
    survived: 'Überlebt: {time}',
  },
  monk: {
    playing: 'Im Einsatz',
    joined: '{name} ist dabei!',
    kicker: { stats: 'Krit-Chance +{crit}%, heilt {regen}% Leben/s' },
    fat: { stats: 'Leben +{hp}%, Tempo −{speed}%' },
    novice: { stats: 'Tempo +{speed}%, EP +{xp}%' },
    own: 'Eigene Karte: {name} – {desc}',
    cardOnly: 'Nur {monk}',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Laden',
    gear: 'Ausrüstung',
    play: 'Spielen',
    codex: 'Kodex',
    unlockLevel: 'Ab Stufe {level}',
    unlockFirstRun: 'Nach deinem ersten Lauf',
  },
  ...runDe,
  ...metaDe,
  ...optionsDe,
};
