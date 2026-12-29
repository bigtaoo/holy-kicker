import type { en } from './en';
import type { Table } from './index';
import { runId } from './run/id';
import { metaId } from './meta/id';
import { optionsId } from './options/id';

// Indonesian.
export const id: Table<typeof en> = {
  lang: { name: 'Bahasa Indonesia' },
  boot: {
    healthAdvice: 'Tolak game yang merugikan dan bajakan.\nLindungi dirimu dan waspadai penipuan.\nBermainlah secukupnya; terlalu banyak bermain merusak kesehatan.\nAtur waktumu dan nikmati hidup sehat.',
  },
  gate: {
    stop: 'Versi game ini sedang bermasalah.\nSilakan kembali sebentar lagi.',
    reload: 'Versi baru game sudah tersedia.',
    reloadNow: 'Muat ulang',
  },
  common: {
    continue: 'Lanjut',
    back: 'Kembali',
    listSep: ', ',
    locked: 'Terkunci',
    keyEnter: 'Enter',
    keyEsc: 'Esc',
    rotate: 'Putar ponselmu ke posisi tegak',
  },
  lobby: {
    clearFor: 'Selesaikan untuk membuka: {list}',
    nextBlessing: '★ {have}/{need}: {stats} tiap permainan',
    level: 'Lv.{level}',
    play: 'MAIN',
    best: 'Terbaik: gelombang {wave}',
    notPlayed: 'Belum dimainkan',
    cleared: 'Tamat',
    grit: 'Tekad ×{n}: +{attack}% serangan, +{hp}% darah',
    normal: 'Normal',
    hard: 'Sulit',
    hardTitle: 'Sulit {n}: {name}',
    starRule: 'Tamat · Tak jatuh · Darah {n}%+',
    stageLocked: 'Tamatkan {stage} dulu',
    trialStages: 'Tahap tamat musim ini: {n} dari {total}',
  },
  arena: {
    title: 'Arena',
    about: 'Gelombang tanpa akhir di dalam tembok. Musuh menyerbu lewat gerbang, dan tidak ada hidup lagi.',
    best: 'Terbaik: gelombang {wave} · {time}',
    perMinute: '+{n} per menit bertahan',
    wave: 'Arena · gelombang {wave}',
    survived: 'Bertahan {time}',
  },
  monk: {
    playing: 'Dimainkan',
    joined: '{name} bergabung!',
    kicker: { stats: 'Peluang kritis +{crit}%, pulih {regen}% darah/d' },
    fat: { stats: 'Darah +{hp}%, kecepatan −{speed}%' },
    novice: { stats: 'Kecepatan +{speed}%, XP +{xp}%' },
    own: 'Kartu sendiri: {name} — {desc}',
    cardOnly: 'Hanya {monk}',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Toko',
    gear: 'Perlengkapan',
    play: 'Main',
    codex: 'Kodeks',
    unlockLevel: 'Terbuka di Lv.{level}',
    unlockFirstRun: 'Terbuka setelah main pertama',
  },
  ...runId,
  ...metaId,
  ...optionsId,
};
