import type { en } from './en';
import type { Table } from './index';
import { runFr } from './run/fr';
import { metaFr } from './meta/fr';
import { optionsFr } from './options/fr';

// French.
export const fr: Table<typeof en> = {
  lang: { name: 'Français' },
  boot: {
    healthAdvice: 'Dis non aux jeux nuisibles et piratés.\nProtège-toi et méfie-toi des arnaques.\nJoue avec modération ; trop jouer nuit à la santé.\nGère bien ton temps et profite d’une vie saine.',
  },
  gate: {
    stop: 'Cette version du jeu a un problème.\nReviens un peu plus tard.',
    reload: 'Une nouvelle version du jeu est disponible.',
    reloadNow: 'Recharger',
  },
  common: {
    continue: 'Continuer',
    back: 'Retour',
    listSep: ', ',
    locked: 'Verrouillé',
    keyEnter: 'Entrée',
    keyEsc: 'Échap',
    rotate: 'Tiens ton téléphone à la verticale',
  },
  lobby: {
    clearFor: 'Termine pour débloquer : {list}',
    nextBlessing: '★ {have}/{need} : {stats} à chaque partie',
    level: 'Nv.{level}',
    play: 'JOUER',
    best: 'Record : vague {wave}',
    notPlayed: 'Pas encore joué',
    cleared: 'Terminé',
    grit: 'Ténacité ×{n} : +{attack}% ATQ, +{hp}% PV',
    normal: 'Normal',
    hard: 'Difficile',
    hardTitle: 'Difficile {n} : {name}',
    starRule: 'Finir · Sans tomber · PV {n}%+',
    stageLocked: 'Termine d’abord {stage}',
    trialStages: 'Niveaux réussis cette saison : {n} sur {total}',
  },
  arena: {
    title: 'Arène',
    about: 'Des vagues sans fin entre les murs. Les ennemis entrent par les portes, et pas de réanimation.',
    best: 'Record : vague {wave} · {time}',
    perMinute: '+{n} par minute survécue',
    wave: 'Arène · vague {wave}',
    survived: 'Survécu {time}',
  },
  monk: {
    playing: 'En jeu',
    joined: '{name} te rejoint !',
    kicker: { stats: 'Chance de critique +{crit}%, soigne {regen}% de santé/s' },
    fat: { stats: 'Santé +{hp}%, vitesse −{speed}%' },
    novice: { stats: 'Vitesse +{speed}%, XP +{xp}%' },
    own: 'Sa carte : {name} — {desc}',
    cardOnly: '{monk} seulement',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Boutique',
    gear: 'Équipement',
    play: 'Jouer',
    codex: 'Codex',
    unlockLevel: 'Débloqué au Nv.{level}',
    unlockFirstRun: 'Débloqué après ta première partie',
  },
  ...runFr,
  ...metaFr,
  ...optionsFr,
};
