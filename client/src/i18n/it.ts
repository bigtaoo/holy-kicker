import type { en } from './en';
import type { Table } from './index';
import { runIt } from './run/it';
import { metaIt } from './meta/it';
import { optionsIt } from './options/it';

// Italian.
export const it: Table<typeof en> = {
  lang: { name: 'Italiano' },
  boot: {
    healthAdvice: 'Di’ no ai giochi dannosi e pirata.\nProteggiti e attento alle truffe.\nGioca con moderazione: giocare troppo nuoce alla salute.\nOrganizza bene il tuo tempo e goditi una vita sana.',
  },
  gate: {
    stop: 'Questa versione del gioco ha un problema.\nTorna un po’ più tardi.',
    reload: 'È uscita una nuova versione del gioco.',
    reloadNow: 'Ricarica',
  },
  common: {
    continue: 'Continua',
    back: 'Indietro',
    listSep: ', ',
    locked: 'Bloccato',
    keyEnter: 'Invio',
    keyEsc: 'Esc',
    rotate: 'Metti il telefono in verticale',
  },
  lobby: {
    clearFor: 'Completa per sbloccare: {list}',
    nextBlessing: '★ {have}/{need}: {stats} in ogni partita',
    level: 'Liv.{level}',
    play: 'GIOCA',
    best: 'Record: ondata {wave}',
    notPlayed: 'Non ancora giocato',
    cleared: 'Completato',
    grit: 'Tenacia ×{n}: +{attack}% ATT, +{hp}% PS',
    normal: 'Normale',
    hard: 'Difficile',
    hardTitle: 'Difficile {n}: {name}',
    starRule: 'Vinci · Mai a terra · PS {n}%+',
    stageLocked: 'Completa prima {stage}',
    trialStages: 'Livelli superati in questa stagione: {n} su {total}',
  },
  arena: {
    title: 'Arena',
    about: 'Ondate infinite tra le mura. I nemici entrano dalle porte e non ci sono rianimazioni.',
    best: 'Record: ondata {wave} · {time}',
    perMinute: '+{n} per minuto sopravvissuto',
    wave: 'Arena · ondata {wave}',
    survived: 'Sopravvissuto {time}',
  },
  monk: {
    playing: 'In gioco',
    joined: '{name} è con te!',
    kicker: { stats: 'Probabilità critico +{crit}%, cura il {regen}% di salute/s' },
    fat: { stats: 'Salute +{hp}%, velocità −{speed}%' },
    novice: { stats: 'Velocità +{speed}%, EXP +{xp}%' },
    own: 'Carta sua: {name} — {desc}',
    cardOnly: 'Solo {monk}',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Negozio',
    gear: 'Equip.',
    play: 'Gioca',
    codex: 'Codice',
    unlockLevel: 'Si sblocca al Liv.{level}',
    unlockFirstRun: 'Si sblocca dopo la prima partita',
  },
  ...runIt,
  ...metaIt,
  ...optionsIt,
};
