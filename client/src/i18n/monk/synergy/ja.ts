import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyJa: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'シナジー',
    hint: '同じ印のカードを{a}枚、{b}枚集めるとボーナス',
    tag: {
      fire: '火',
      thunder: '雷',
      light: '仏光',
      arms: '法具',
      kungfu: 'カンフー',
      guard: '護法',
    },
    two: '{tag}の術 +{n}%',
    four: {
      fire: '火で倒した敵が燃え上がる',
      thunder: '雷が小さな敵を{s}秒気絶させる',
      light: '立ち止まると仏光の術が{n}%早く溜まる',
      arms: '法具がエリートとボスに満額ダメージ',
      kungfu: '聖なる蹴りが{n}%早く溜まり、{m}%強くなる',
      guard: '召喚 +{n}%ダメージ、倒すと回復',
    },
    lit: 'シナジー：{tag} {tier}',
  },
};
