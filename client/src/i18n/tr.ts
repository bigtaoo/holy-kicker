import type { en } from './en';
import type { Table } from './index';
import { runTr } from './run/tr';
import { metaTr } from './meta/tr';
import { optionsTr } from './options/tr';

// Turkish.
export const tr: Table<typeof en> = {
  lang: { name: 'Türkçe' },
  boot: {
    healthAdvice: 'Zararlı ve korsan oyunlara hayır de.\nKendini koru ve dolandırıcılığa dikkat et.\nÖlçülü oyna; fazla oyun sağlığa zararlıdır.\nZamanını iyi planla ve sağlıklı bir hayatın tadını çıkar.',
  },
  gate: {
    stop: 'Oyunun bu sürümünde bir sorun var.\nBiraz sonra tekrar gel.',
    reload: 'Oyunun yeni bir sürümü çıktı.',
    reloadNow: 'Yeniden yükle',
  },
  common: {
    continue: 'Devam',
    back: 'Geri',
    listSep: ', ',
    locked: 'Kilitli',
    keyEnter: 'Enter',
    keyEsc: 'Esc',
    rotate: 'Telefonunu dik tut',
  },
  lobby: {
    clearFor: 'Bitirince açılır: {list}',
    nextBlessing: '★ {have}/{need}: her turda {stats}',
    level: 'Sv. {level}',
    play: 'OYNA',
    best: 'Rekor: dalga {wave}',
    notPlayed: 'Henüz oynanmadı',
    cleared: 'Geçildi',
    grit: 'Azim ×{n}: saldırı +%{attack}, can +%{hp}',
    normal: 'Normal',
    hard: 'Zor',
    hardTitle: 'Zor {n}: {name}',
    starRule: 'Geç · Dirilmeden · Can %{n}+',
    stageLocked: 'Önce {stage} bölümünü geç',
    trialStages: 'Bu sezon geçilen seviye: {n}/{total}',
  },
  arena: {
    title: 'Arena',
    about: 'Duvarlar içinde bitmeyen dalgalar. Düşmanlar kapılardan akın eder ve canlanma yoktur.',
    best: 'En iyi: {wave}. dalga · {time}',
    perMinute: 'Hayatta kalınan her dakika +{n}',
    wave: 'Arena · {wave}. dalga',
    survived: 'Hayatta kalma {time}',
  },
  monk: {
    playing: 'Oynuyor',
    joined: '{name} sana katıldı!',
    kicker: { stats: 'Kritik şansı +%{crit}, saniyede %{regen} can yenile' },
    fat: { stats: 'Can +%{hp}, hız −%{speed}' },
    novice: { stats: 'Hız +%{speed}, TP +%{xp}' },
    own: 'Kendi kartı: {name} — {desc}',
    cardOnly: 'Yalnız {monk}',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Dükkân',
    gear: 'Eşya',
    play: 'Oyna',
    codex: 'Kodeks',
    unlockLevel: 'Sv. {level} olunca açılır',
    unlockFirstRun: 'İlk turundan sonra açılır',
  },
  ...runTr,
  ...metaTr,
  ...optionsTr,
};
