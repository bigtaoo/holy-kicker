import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyZh: Table<typeof monkSynergyEn> = {
  synergy: {
    title: '羁绊',
    hint: '同一标签的卡集齐 {a} 张、{b} 张时点亮加成',
    tag: {
      fire: '火',
      thunder: '雷',
      light: '佛光',
      arms: '法器',
      kungfu: '功夫',
      guard: '护法',
    },
    two: '{tag}法术 +{n}%',
    four: {
      fire: '被火焰击倒的敌人会爆燃',
      thunder: '雷击使小怪眩晕 {s} 秒',
      light: '站定时，佛光法术冷却快 {n}%',
      arms: '法器对精英和首领造成全额伤害',
      kungfu: '圣踢充能快 {n}%，威力 +{m}%',
      guard: '召唤物伤害 +{n}%；其击杀为你回血',
    },
    lit: '羁绊：{tag} {tier}',
  },
};
