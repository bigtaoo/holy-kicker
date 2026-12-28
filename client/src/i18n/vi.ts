import type { en } from './en';
import type { Table } from './index';
import { runVi } from './run/vi';
import { metaVi } from './meta/vi';
import { optionsVi } from './options/vi';

// Vietnamese.
export const vi: Table<typeof en> = {
  lang: { name: 'Tiếng Việt' },
  boot: {
    healthAdvice: 'Nói không với trò chơi độc hại và lậu.\nTự bảo vệ mình và cảnh giác lừa đảo.\nChơi điều độ; chơi quá nhiều hại sức khỏe.\nSắp xếp thời gian hợp lý và tận hưởng cuộc sống lành mạnh.',
  },
  gate: {
    stop: 'Phiên bản này của trò chơi đang gặp sự cố.\nHãy quay lại sau một lúc nhé.',
    reload: 'Đã có phiên bản mới của trò chơi.',
    reloadNow: 'Tải lại',
  },
  common: {
    continue: 'Tiếp tục',
    back: 'Quay lại',
    listSep: ', ',
    locked: 'Đã khóa',
    keyEnter: 'Enter',
    keyEsc: 'Esc',
    rotate: 'Hãy xoay dọc điện thoại',
  },
  lobby: {
    clearFor: 'Vượt qua để mở khóa: {list}',
    nextBlessing: '★ {have}/{need}: {stats} mỗi trận',
    level: 'Lv.{level}',
    play: 'CHƠI',
    best: 'Kỷ lục: đợt {wave}',
    notPlayed: 'Chưa chơi',
    cleared: 'Đã qua',
    grit: 'Kiên cường ×{n}: +{attack}% công, +{hp}% máu',
    normal: 'Thường',
    hard: 'Khó',
    hardTitle: 'Khó {n}: {name}',
    starRule: 'Thắng · Không gục · Máu {n}%+',
    stageLocked: 'Hãy vượt qua {stage} trước',
    trialStages: 'Số màn đã qua mùa này: {n}/{total}',
  },
  arena: {
    title: 'Đấu trường',
    about: 'Những đợt quái bất tận trong tường thành. Kẻ địch tràn vào qua các cổng, không có hồi sinh.',
    best: 'Kỷ lục: đợt {wave} · {time}',
    perMinute: '+{n} mỗi phút sống sót',
    wave: 'Đấu trường · đợt {wave}',
    survived: 'Sống sót {time}',
  },
  monk: {
    playing: 'Đang chọn',
    joined: '{name} đã gia nhập!',
    kicker: { stats: 'Tỉ lệ chí mạng +{crit}%, hồi {regen}% máu/s' },
    fat: { stats: 'Máu +{hp}%, tốc độ −{speed}%' },
    novice: { stats: 'Tốc độ +{speed}%, EXP +{xp}%' },
    own: 'Thẻ riêng: {name} — {desc}',
    cardOnly: 'Chỉ {monk}',
    codexOnly: '{name} ({monk})',
  },
  tab: {
    shop: 'Cửa hàng',
    gear: 'Trang bị',
    play: 'Chơi',
    codex: 'Đồ giám',
    unlockLevel: 'Mở ở Lv.{level}',
    unlockFirstRun: 'Mở sau trận đầu tiên',
  },
  ...runVi,
  ...metaVi,
  ...optionsVi,
};
