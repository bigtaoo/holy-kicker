import type { Table } from '../../index';
import type { monkSitesEn } from './en';

// Holy Kicker's wayside sites and curse steles in Korean: the same keys as monk/sites/en.ts.
export const monkSitesKo: Table<typeof monkSitesEn> = {
  site: {
    name: { merchant: '떠돌이 상인', blood: '피의 제단', bell: '시련의 종', stele: '저주의 비석' },
    sign: {
      sutra: '불경',
      medicine: '약',
      coin: '동전',
      elite: '정예 사냥',
      merchant: '상인',
      blood: '피의 제단',
      bell: '시련의 종',
      stele: '저주의 비석',
      mark: '흉가 마당',
      hall: '전당',
    },
    title: { merchant: '떠돌이 상인', blood: '피의 제단', stele: '저주의 비석' },
    near: { merchant: '근처에 상인이 기다린다', blood: '근처에 피의 제단이 있다', bell: '근처에 시련의 종이 걸려 있다',
      stele: '근처에 저주의 비석이 솟았다' },
    ware: {
      tea: { name: '치유의 차', desc: '체력 {n}% 회복' },
      wine: { name: '발차기 술', desc: '성스러운 발차기 가득 충전' },
      reroll: { name: '여분 다시 뽑기', desc: '카드 다시 뽑기 +1' },
    },
    price: '동전 {n}',
    paid: '이번 판의 동전에서 차감',
    full: '체력이 가득 찼어요',
    give: { name: '피 바치기', desc: '체력 {n}% 잃음', more: '그다음 카드 선택', moreMany: '그다음 카드 {n}장 선택' },
    walk: { name: '지나가기', desc: '아무것도 안 받기' },
    curse: {
      iron: { name: '강철 살갗', desc: '적 체력 +{n}%' },
      fangs: { name: '날카로운 송곳니', desc: '받는 피해 +{n}%' },
      swarm: { name: '떼거리', desc: '적 수 +{n}%' },
      restless: { name: '떠도는 망자', desc: '적 속도 +{n}%' },
      wither: { name: '시듦', desc: '회복량 절반' },
      marked: { name: '낙인', desc: '정예가 능력 하나 더' },
    },
    pay: '이제부터 웨이브마다 동전 +{n}',
    trial: { fell: '적 {n}마리 처치', unhit: '한 대도 맞지 마라', won: '시련 성공!', lost: '시련 실패' },
    results: { wayside: '길에서: 동전 {n}', curses: '저주: 동전 +{n}' },
  },
};
