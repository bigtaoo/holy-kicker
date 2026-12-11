import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyRu: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Синергии',
    hint: 'Собери {a} или {b} карты одного знака ради бонуса',
    tag: {
      fire: 'Огонь',
      thunder: 'Гром',
      light: 'Свет',
      arms: 'Оружие',
      kungfu: 'Кунг-фу',
      guard: 'Стражи',
    },
    two: 'Заклинания «{tag}» +{n}%',
    four: {
      fire: 'Враги, сражённые огнём, вспыхивают',
      thunder: 'Гром оглушает мелких врагов на {s}с',
      light: 'Стоя на месте, заклинания света заряжаются на {n}% быстрее',
      arms: 'Оружие бьёт элиту и боссов в полную силу',
      kungfu: 'Святой пинок заряжается на {n}% быстрее и бьёт на {m}% сильнее',
      guard: 'Призванные +{n}% урона; их жертвы лечат тебя',
    },
    lit: 'Синергия: {tag} {tier}',
  },
};
