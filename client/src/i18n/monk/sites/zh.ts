import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Chinese: the same keys as monk/sites/en.ts.
export const monkSitesZh: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: '云游商人', blood: '血祭坛', bell: '试炼钟', stele: '诅咒碑' },
    sign: {
      sutra: '经书',
      medicine: '良药',
      coin: '铜钱',
      elite: '猎杀精英',
      merchant: '云游商人',
      blood: '血祭坛',
      bell: '试炼钟',
      stele: '诅咒碑',
      mark: '凶院',
      hall: '大殿',
    },
    title: { merchant: '云游商人', blood: '血祭坛', stele: '诅咒碑' },
    near: { merchant: '附近有位云游商人', blood: '附近立着一座血祭坛', bell: '附近挂着一口试炼钟', stele: '附近升起一块诅咒碑' },
    ware: {
      tea: { name: '疗伤茶', desc: '回复 {n}% 生命' },
      wine: { name: '踢酒', desc: '圣踢立即充满' },
      reroll: { name: '备用重抽', desc: '多一次卡牌重抽' },
    },
    price: '花费 {n} 铜钱',
    paid: '从本局赚的铜钱里扣',
    full: '生命已满',
    give: { name: '献血', desc: '失去 {n}% 生命', more: '然后选一张卡', moreMany: '然后选 {n} 张卡' },
    walk: { name: '离开', desc: '什么都不拿' },
    curse: {
      iron: { name: '铁皮', desc: '敌人生命 +{n}%' },
      fangs: { name: '利齿', desc: '你受到的伤害 +{n}%' },
      swarm: { name: '群潮', desc: '敌人数量 +{n}%' },
      restless: { name: '躁动亡灵', desc: '敌人移速 +{n}%' },
      wither: { name: '枯萎', desc: '你的回复减半' },
      marked: { name: '印记', desc: '精英多一种能力' },
    },
    pay: '此后每波 +{n} 铜钱',
    trial: { fell: '击败 {n} 个敌人', unhit: '不被击中', won: '试炼成功！', lost: '试炼失败' },
    results: { wayside: '路遇：铜钱 {n}', curses: '诅咒：铜钱 +{n}' },
  },
};
