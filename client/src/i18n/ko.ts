import type { en } from './en';
import type { Table } from './index';
import { runKo } from './run/ko';
import { metaKo } from './meta/ko';
import { optionsKo } from './options/ko';

// Korean.
export const ko: Table<typeof en> = {
  lang: { name: '한국어' },
  boot: {
    healthAdvice: '유해 게임과 불법 복제 게임을 거부하세요.\n자신을 보호하고 사기에 주의하세요.\n적당한 게임은 뇌에 좋고, 지나치면 몸을 해쳐요.\n시간을 잘 나누어 건강한 생활을 즐기세요.',
  },
  gate: {
    stop: '이 버전의 게임에 문제가 있어요.\n잠시 후에 다시 와 주세요.',
    reload: '게임의 새 버전이 나왔어요.',
    reloadNow: '새로고침',
  },
  common: {
    continue: '계속',
    back: '뒤로',
    listSep: ', ',
    locked: '잠김',
    keyEnter: '엔터',
    keyEsc: 'Esc',
    rotate: '휴대폰을 세로로 돌려 주세요',
  },
  lobby: {
    clearFor: '클리어 시 해금: {list}',
    nextBlessing: '★ {have}/{need}: 매 판 {stats}',
    level: 'Lv.{level}',
    play: '출전',
    best: '최고: {wave} 웨이브',
    notPlayed: '아직 도전 안 함',
    cleared: '클리어',
    grit: '불굴 ×{n}: 공격 +{attack}%, 체력 +{hp}%',
    normal: '일반',
    hard: '어려움',
    hardTitle: '어려움 {n}: {name}',
    starRule: '클리어 · 부활 없이 · 체력 {n}% 이상',
    stageLocked: '먼저 {stage} 클리어',
    trialStages: '이번 시즌 클리어: {n}/{total} 스테이지',
  },
  arena: {
    title: '아레나',
    about: '벽 안에서 끝없이 이어지는 웨이브. 적이 문으로 몰려오며 부활은 없습니다.',
    best: '최고: {wave} 웨이브 · {time}',
    perMinute: '버틴 1분마다 +{n}',
    wave: '아레나 · {wave} 웨이브',
    survived: '버틴 시간 {time}',
  },
  monk: {
    playing: '출전 중',
    joined: '{name} 합류!',
    kicker: { stats: '치명타 확률 +{crit}%, 초당 체력 {regen}% 회복' },
    fat: { stats: '체력 +{hp}%, 속도 −{speed}%' },
    novice: { stats: '속도 +{speed}%, 경험치 +{xp}%' },
    own: '전용 카드: {name} — {desc}',
    cardOnly: '{monk} 전용',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: '상점',
    gear: '장비',
    play: '출전',
    codex: '도감',
    unlockLevel: 'Lv.{level}에 해금',
    unlockFirstRun: '첫 판을 마치면 해금',
  },
  ...runKo,
  ...metaKo,
  ...optionsKo,
};
