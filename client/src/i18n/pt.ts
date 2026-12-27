import type { en } from './en';
import type { Table } from './index';
import { runPt } from './run/pt';
import { metaPt } from './meta/pt';
import { optionsPt } from './options/pt';

// Portuguese (Brazilian).
export const pt: Table<typeof en> = {
  lang: { name: 'Português' },
  boot: {
    healthAdvice: 'Diga não a jogos nocivos e piratas.\nProteja-se e cuidado com golpes.\nJogue com moderação; jogar demais faz mal à saúde.\nOrganize bem o seu tempo e aproveite uma vida saudável.',
  },
  gate: {
    stop: 'Esta versão do jogo tem um problema.\nVolte um pouco mais tarde.',
    reload: 'Há uma nova versão do jogo.',
    reloadNow: 'Recarregar',
  },
  common: {
    continue: 'Continuar',
    back: 'Voltar',
    listSep: ', ',
    locked: 'Bloqueado',
    keyEnter: 'Enter',
    keyEsc: 'Esc',
    rotate: 'Vire o celular na vertical',
  },
  lobby: {
    clearFor: 'Conclua para desbloquear: {list}',
    nextBlessing: '★ {have}/{need}: {stats} em cada partida',
    level: 'Nv.{level}',
    play: 'JOGAR',
    best: 'Recorde: onda {wave}',
    notPlayed: 'Ainda não jogado',
    cleared: 'Concluído',
    grit: 'Garra ×{n}: +{attack}% ATQ, +{hp}% PV',
    normal: 'Normal',
    hard: 'Difícil',
    hardTitle: 'Difícil {n}: {name}',
    starRule: 'Vencer · Sem cair · PV {n}%+',
    stageLocked: 'Conclua {stage} primeiro',
    trialStages: 'Fases concluídas nesta temporada: {n} de {total}',
  },
  arena: {
    title: 'Arena',
    about: 'Ondas sem fim entre muralhas. Os inimigos entram pelos portões e não há reviver.',
    best: 'Recorde: onda {wave} · {time}',
    perMinute: '+{n} por minuto sobrevivido',
    wave: 'Arena · onda {wave}',
    survived: 'Sobreviveu {time}',
  },
  monk: {
    playing: 'Em jogo',
    joined: '{name} se juntou a você!',
    kicker: { stats: 'Chance de crítico +{crit}%, cura {regen}% da vida/s' },
    fat: { stats: 'Vida +{hp}%, velocidade −{speed}%' },
    novice: { stats: 'Velocidade +{speed}%, XP +{xp}%' },
    own: 'Carta própria: {name} — {desc}',
    cardOnly: 'Só {monk}',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Loja',
    gear: 'Equip.',
    play: 'Jogar',
    codex: 'Códice',
    unlockLevel: 'Desbloqueia no Nv.{level}',
    unlockFirstRun: 'Desbloqueia após sua primeira partida',
  },
  ...runPt,
  ...metaPt,
  ...optionsPt,
};
