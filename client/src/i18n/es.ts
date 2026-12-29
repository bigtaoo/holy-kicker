import type { en } from './en';
import type { Table } from './index';
import { runEs } from './run/es';
import { metaEs } from './meta/es';
import { optionsEs } from './options/es';

// Spanish.
export const es: Table<typeof en> = {
  lang: { name: 'Español' },
  boot: {
    healthAdvice: 'Di no a los juegos dañinos y piratas.\nProtégete y cuidado con las estafas.\nJuega con moderación; jugar demasiado daña la salud.\nOrganiza bien tu tiempo y disfruta de una vida sana.',
  },
  gate: {
    stop: 'Esta versión del juego tiene un problema.\nVuelve un poco más tarde.',
    reload: 'Hay una nueva versión del juego.',
    reloadNow: 'Recargar',
  },
  common: {
    continue: 'Continuar',
    back: 'Volver',
    listSep: ', ',
    locked: 'Bloqueado',
    keyEnter: 'Intro',
    keyEsc: 'Esc',
    rotate: 'Pon el móvil en vertical',
  },
  lobby: {
    clearFor: 'Supéralo para desbloquear: {list}',
    nextBlessing: '★ {have}/{need}: {stats} en cada partida',
    level: 'Nv.{level}',
    play: 'JUGAR',
    best: 'Récord: oleada {wave}',
    notPlayed: 'Aún sin jugar',
    cleared: 'Superado',
    grit: 'Tesón ×{n}: +{attack}% ATQ, +{hp}% PV',
    normal: 'Normal',
    hard: 'Difícil',
    hardTitle: 'Difícil {n}: {name}',
    starRule: 'Vencer · Sin caer · PV {n}%+',
    stageLocked: 'Supera antes {stage}',
    trialStages: 'Niveles superados esta temporada: {n} de {total}',
  },
  arena: {
    title: 'Arena',
    about: 'Oleadas sin fin entre muros. Los enemigos entran por las puertas y no hay reanimaciones.',
    best: 'Récord: oleada {wave} · {time}',
    perMinute: '+{n} por minuto sobrevivido',
    wave: 'Arena · oleada {wave}',
    survived: 'Sobreviviste {time}',
  },
  monk: {
    playing: 'En juego',
    joined: '¡{name} se unió a ti!',
    kicker: { stats: 'Prob. de crítico +{crit}%, cura {regen}% de vida/s' },
    fat: { stats: 'Vida +{hp}%, velocidad −{speed}%' },
    novice: { stats: 'Velocidad +{speed}%, EXP +{xp}%' },
    own: 'Carta propia: {name} — {desc}',
    cardOnly: 'Solo {monk}',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Tienda',
    gear: 'Equipo',
    play: 'Jugar',
    codex: 'Códice',
    unlockLevel: 'Se desbloquea en Nv.{level}',
    unlockFirstRun: 'Se desbloquea tras tu primera partida',
  },
  ...runEs,
  ...metaEs,
  ...optionsEs,
};
