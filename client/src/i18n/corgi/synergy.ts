import type { Table } from '../index';
import type { monkSynergyEn } from '../monk/synergy/en';

// The corgi's tags and their synergies (docs/cards.md), English and Chinese: its other languages reuse the English (the theme is frozen).
export const corgiSynergyEn: Table<typeof monkSynergyEn> = {
  synergy: {
    title: 'Combos',
    hint: 'Hold {a} or {b} cards of one tag to power its bonus',
    tag: {
      fire: 'Blast',
      thunder: 'Shock',
      light: 'Laser',
      arms: 'Gear',
      kungfu: 'Paw-fu',
      guard: 'Buddies',
    },
    two: '{tag} gadgets +{n}%',
    four: {
      fire: 'Bugs popped by blasts burst into flame',
      thunder: 'Shocks stun small bugs {s}s',
      light: 'Standing still, laser gadgets recharge {n}% faster',
      arms: 'Gear hits elites and bosses at full damage',
      kungfu: 'Super Pounce charges {n}% sooner, hits {m}% harder',
      guard: 'Buddies +{n}% damage; their pops heal you',
    },
    lit: 'Combo: {tag} {tier}',
  },
};

export const corgiSynergyZh: Table<typeof corgiSynergyEn> = {
  synergy: {
    title: '组合',
    hint: '同一标签的卡集齐 {a} 张、{b} 张时点亮加成',
    tag: {
      fire: '爆炸',
      thunder: '电击',
      light: '激光',
      arms: '装备',
      kungfu: '狗拳',
      guard: '伙伴',
    },
    two: '{tag}技能 +{n}%',
    four: {
      fire: '被爆炸击倒的虫子会燃烧',
      thunder: '电击使小虫眩晕 {s} 秒',
      light: '站定时，激光技能冷却快 {n}%',
      arms: '装备对精英和首领造成全额伤害',
      kungfu: '超级飞扑充能快 {n}%，威力 +{m}%',
      guard: '伙伴伤害 +{n}%；其击杀为你回血',
    },
    lit: '组合：{tag} {tier}',
  },
};
