import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Japanese: the same keys as monk/sites/en.ts.
export const monkSitesJa: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: '行商人', blood: '血の祭壇', bell: '試練の鐘', stele: '呪いの石碑' },
    sign: {
      sutra: '経典',
      medicine: '薬',
      coin: '銅銭',
      elite: 'エリート討伐',
      merchant: '行商人',
      blood: '血の祭壇',
      bell: '試練の鐘',
      stele: '呪いの石碑',
      mark: '怪異の庭',
      hall: '広間',
    },
    title: { merchant: '行商人', blood: '血の祭壇', stele: '呪いの石碑' },
    near: { merchant: '近くに行商人がいる', blood: '近くに血の祭壇がある', bell: '近くに試練の鐘がある',
      stele: '近くに呪いの石碑が現れた' },
    ware: {
      tea: { name: '癒やしの茶', desc: '体力を {n}% 回復' },
      wine: { name: '蹴り酒', desc: '聖なる蹴りが満タンに' },
      reroll: { name: '予備の引き直し', desc: 'カードの引き直し+1' },
    },
    price: '{n} 銅銭',
    paid: '今回のプレイの銅銭から引かれる',
    full: '体力は満タン',
    give: { name: '血を捧げる', desc: '体力を {n}% 失う', more: 'その後カードを1枚選ぶ', moreMany: 'その後カードを{n}枚選ぶ' },
    walk: { name: '立ち去る', desc: '何も取らない' },
    curse: {
      iron: { name: '鉄の肉', desc: '敵の体力 +{n}%' },
      fangs: { name: '鋭い牙', desc: '受けるダメージ +{n}%' },
      swarm: { name: '群れ', desc: '敵の数 +{n}%' },
      restless: { name: 'さまよう死者', desc: '敵の速さ +{n}%' },
      wither: { name: '衰え', desc: '回復量が半分に' },
      marked: { name: '刻印', desc: 'エリートの能力が1つ増える' },
    },
    pay: 'これから毎ウェーブ +{n} 銅銭',
    trial: { fell: '敵を {n} 体倒せ', unhit: '攻撃を受けるな', won: '試練成功！', lost: '試練失敗' },
    results: { wayside: '道中：銅銭 {n}', curses: '呪い：銅銭 +{n}' },
  },
};
