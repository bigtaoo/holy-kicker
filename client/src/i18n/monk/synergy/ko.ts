import type { Table } from '../../index';
import type { monkSynergyEn } from './en';

// The tags and their synergies (docs/cards.md): a top-level key of its own, spread into the theme table.
export const monkSynergyKo: Table<typeof monkSynergyEn> = {
  synergy: {
    title: '시너지',
    hint: '같은 표식의 카드 {a}장, {b}장을 모으면 보너스',
    tag: {
      fire: '불',
      thunder: '번개',
      light: '불광',
      arms: '법구',
      kungfu: '쿵후',
      guard: '호법',
    },
    two: '{tag} 술법 +{n}%',
    four: {
      fire: '불로 쓰러뜨린 적이 불타올라요',
      thunder: '번개가 작은 적을 {s}초 기절시켜요',
      light: '가만히 서 있으면 불광 술법이 {n}% 빨리 차요',
      arms: '법구가 정예와 보스에게 전체 피해',
      kungfu: '성스러운 발차기 충전 {n}% 빠름, 위력 {m}% 증가',
      guard: '소환수 피해 +{n}%, 처치 시 회복',
    },
    lit: '시너지: {tag} {tier}',
  },
};
