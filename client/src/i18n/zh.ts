import type { en } from './en';
import type { Table } from './index';
import { runZh } from './run/zh';
import { metaZh } from './meta/zh';
import { optionsZh } from './options/zh';

// Simplified Chinese.
export const zh: Table<typeof en> = {
  lang: { name: '简体中文' },
  boot: {
    healthAdvice: '抵制不良游戏，拒绝盗版游戏。\n注意自我保护，谨防受骗上当。\n适度游戏益脑，沉迷游戏伤身。\n合理安排时间，享受健康生活。',
  },
  gate: {
    stop: '这个版本的游戏出了问题。\n请稍后再来。',
    reload: '游戏有新版本了。',
    reloadNow: '刷新',
  },
  common: {
    continue: '继续',
    back: '返回',
    listSep: '、',
    locked: '未解锁',
    keyEnter: '回车',
    keyEsc: 'Esc',
    rotate: '请把手机竖过来',
  },
  lobby: {
    clearFor: '通关解锁：{list}',
    nextBlessing: '★ {have}/{need}：每局{stats}',
    level: 'Lv.{level}',
    play: '出战',
    best: '最佳：第 {wave} 波',
    notPlayed: '还没打过',
    cleared: '已通关',
    grit: '愈挫愈勇 ×{n}：攻击 +{attack}%，生命 +{hp}%',
    normal: '普通',
    hard: '困难',
    hardTitle: '困难 {n}：{name}',
    starRule: '通关 · 不复活 · 生命不低于 {n}%',
    stageLocked: '先通关 {stage}',
    trialStages: '本季已通过 {n}/{total} 关',
  },
  arena: {
    title: '竞技场',
    about: '围墙里的无尽波次。敌人从城门涌入，不能复活。',
    best: '最好：第 {wave} 波 · {time}',
    perMinute: '每坚持一分钟 +{n}',
    wave: '竞技场 · 第 {wave} 波',
    survived: '坚持了 {time}',
  },
  monk: {
    playing: '出战中',
    joined: '{name}加入了！',
    kicker: { stats: '暴击率 +{crit}%，每秒回复 {regen}% 生命' },
    fat: { stats: '生命 +{hp}%，移速 −{speed}%' },
    novice: { stats: '移速 +{speed}%，经验 +{xp}%' },
    own: '专属卡：{name}——{desc}',
    cardOnly: '{monk}专属',
    codexOnly: '{name}（{monk}）',
  },
  tab: {
    shop: '商店',
    gear: '装备',
    play: '出战',
    codex: '图鉴',
    unlockLevel: 'Lv.{level} 解锁',
    unlockFirstRun: '完成第一局后解锁',
  },
  ...runZh,
  ...metaZh,
  ...optionsZh,
};
