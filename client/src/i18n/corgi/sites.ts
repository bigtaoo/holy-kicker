import type { Table } from '../index';
import type { monkSitesEn } from '../monk/sites/en';

// Corgi Commando's wayside sites and hazard totems (engine 67), in English and Chinese only, key for
// key like monk/sites/en.ts. Frozen with the theme (docs/reskin.md "Frozen"): plain words.

export const corgiSitesEn: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: 'Supply Drone', blood: 'Overcharge Pad', bell: 'Challenge Beacon', stele: 'Hazard Totem' },
    sign: {
      sutra: 'Codex',
      medicine: 'Medkit',
      coin: 'Bolts',
      elite: 'Elite Hunt',
      merchant: 'Supply Drone',
      blood: 'Overcharge Pad',
      bell: 'Beacon',
      stele: 'Hazard Totem',
      mark: 'Haunted Yard',
      hall: 'The Hall',
    },
    title: { merchant: 'Supply drone', blood: 'Overcharge pad', stele: 'Hazard totem' },
    near: {
      merchant: 'A supply drone hovers nearby',
      blood: 'An overcharge pad glows nearby',
      bell: 'A challenge beacon blinks nearby',
      stele: 'A hazard totem rises nearby',
    },
    ware: {
      tea: { name: 'Repair Kit', desc: 'Heal {n}% of your health' },
      wine: { name: 'Pounce Battery', desc: 'Fill your Super Pounce' },
      reroll: { name: 'Spare Reroll', desc: 'One more card reroll' },
    },
    price: 'Costs {n} bolts',
    paid: "Paid from this run's bolts",
    full: 'You are at full health',
    give: { name: 'Overcharge', desc: 'Lose {n}% of your health', more: 'then pick a card', moreMany: 'then pick {n} cards' },
    walk: { name: 'Move On', desc: 'Take nothing' },
    curse: {
      iron: { name: 'Armored Foes', desc: 'Enemies have {n}% more health' },
      fangs: { name: 'Sharp Claws', desc: 'Hits hurt you {n}% more' },
      swarm: { name: 'Swarm', desc: '{n}% more enemies' },
      restless: { name: 'Hyper Foes', desc: 'Enemies move {n}% faster' },
      wither: { name: 'Leaky Repairs', desc: 'Your healing is halved' },
      marked: { name: 'Marked', desc: 'Elites carry one more power' },
    },
    pay: '+{n} bolts a wave from now on',
    trial: { fell: 'Defeat {n} enemies', unhit: 'Take no hit', won: 'Challenge won!', lost: 'Challenge failed' },
    results: { wayside: 'Wayside: bolts {n}', curses: 'Hazards: bolts +{n}' },
  },
};

export const corgiSitesZh: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: '补给无人机', blood: '超载平台', bell: '挑战信标', stele: '危险图腾' },
    sign: {
      sutra: '训练手册',
      medicine: '医疗包',
      coin: '螺丝',
      elite: '猎杀精英',
      merchant: '补给无人机',
      blood: '超载平台',
      bell: '挑战信标',
      stele: '危险图腾',
      mark: '凶院',
      hall: '大厅',
    },
    title: { merchant: '补给无人机', blood: '超载平台', stele: '危险图腾' },
    near: { merchant: '附近有架补给无人机', blood: '附近有个超载平台', bell: '附近有个挑战信标', stele: '附近升起危险图腾' },
    ware: {
      tea: { name: '维修包', desc: '回复 {n}% 生命' },
      wine: { name: '飞扑电池', desc: '超级飞扑立即充满' },
      reroll: { name: '备用重抽', desc: '多一次卡牌重抽' },
    },
    price: '花费 {n} 螺丝',
    paid: '从本局赚的螺丝里扣',
    full: '生命已满',
    give: { name: '超载', desc: '失去 {n}% 生命', more: '然后选一张卡', moreMany: '然后选 {n} 张卡' },
    walk: { name: '离开', desc: '什么都不拿' },
    curse: {
      iron: { name: '装甲敌人', desc: '敌人生命 +{n}%' },
      fangs: { name: '利爪', desc: '你受到的伤害 +{n}%' },
      swarm: { name: '群潮', desc: '敌人数量 +{n}%' },
      restless: { name: '狂躁敌人', desc: '敌人移速 +{n}%' },
      wither: { name: '漏电维修', desc: '你的回复减半' },
      marked: { name: '印记', desc: '精英多一种能力' },
    },
    pay: '此后每波 +{n} 螺丝',
    trial: { fell: '击败 {n} 个敌人', unhit: '不被击中', won: '挑战成功！', lost: '挑战失败' },
    results: { wayside: '路遇：螺丝 {n}', curses: '危险：螺丝 +{n}' },
  },
};
