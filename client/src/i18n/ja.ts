import type { en } from './en';
import type { Table } from './index';
import { runJa } from './run/ja';
import { metaJa } from './meta/ja';
import { optionsJa } from './options/ja';

// Japanese.
export const ja: Table<typeof en> = {
  lang: { name: '日本語' },
  boot: {
    healthAdvice: '有害なゲームや海賊版を拒否しましょう。\n自分を守り、詐欺に注意しましょう。\n適度なゲームは脳に良く、のめり込みは体に毒です。\n時間を上手に使い、健康な生活を楽しみましょう。',
  },
  gate: {
    stop: 'このバージョンのゲームに問題があります。\nしばらくしてからまた来てね。',
    reload: 'ゲームの新しいバージョンが出ました。',
    reloadNow: '再読み込み',
  },
  common: {
    continue: '続ける',
    back: '戻る',
    listSep: '、',
    locked: '未解放',
    keyEnter: 'Enter',
    keyEsc: 'Esc',
    rotate: 'スマホを縦にしてください',
  },
  lobby: {
    clearFor: 'クリアで解放：{list}',
    nextBlessing: '★ {have}/{need}：毎回{stats}',
    level: 'Lv.{level}',
    play: '出陣',
    best: '最高：ウェーブ {wave}',
    notPlayed: '未挑戦',
    cleared: 'クリア済み',
    grit: '不屈 ×{n}：攻撃 +{attack}%、HP +{hp}%',
    normal: 'ノーマル',
    hard: 'ハード',
    hardTitle: 'ハード {n}：{name}',
    starRule: 'クリア・復活なし・HP{n}%以上',
    stageLocked: '先に{stage}をクリアしよう',
    trialStages: '今シーズンのクリア：{n}/{total}ステージ',
  },
  arena: {
    title: 'アリーナ',
    about: '壁に囲まれた終わりなきウェーブ。敵は門から押し寄せ、復活はありません。',
    best: 'ベスト：ウェーブ {wave} · {time}',
    perMinute: '生き残った1分ごとに +{n}',
    wave: 'アリーナ · ウェーブ {wave}',
    survived: '生存 {time}',
  },
  monk: {
    playing: '出陣中',
    joined: '{name}が仲間になった！',
    kicker: { stats: '会心率 +{crit}%、毎秒HPを{regen}%回復' },
    fat: { stats: 'HP +{hp}%、移動速度 −{speed}%' },
    novice: { stats: '移動速度 +{speed}%、経験値 +{xp}%' },
    own: '専用カード：{name}——{desc}',
    cardOnly: '{monk}専用',
    codexOnly: '{name}（{monk}）',
  },
  tab: {
    shop: 'ショップ',
    gear: '装備',
    play: '出陣',
    codex: '図鑑',
    unlockLevel: 'Lv.{level}で解放',
    unlockFirstRun: '初回プレイ後に解放',
  },
  ...runJa,
  ...metaJa,
  ...optionsJa,
};
